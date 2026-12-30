# Firebase Cloud Functions for RecipeBook

This directory contains Firebase Cloud Functions that provide secure server-side functionality for the RecipeBook app.

## Import Architecture

The web import flow uses a **hybrid architecture** to avoid browser CORS/auth issues:

| Path | Function | Auth |
|------|----------|------|
| Web app | `importRecipeCallable` (onCall) | Firebase Auth (httpsCallable) |
| Apple Shortcut | `importRecipeShortcut` (onRequest) | `X-Shortcut-Token` header (personal key) |

Both endpoints share the same internal `runImportFromUrl` pipeline:
1. **fetch_html** – server-side HTTP GET of the recipe URL
2. **jsonld** – Schema.org Recipe JSON-LD extraction → Gemini Text API
3. **text** – plain-text extraction → Gemini Text API
4. **screenshot** – Puppeteer screenshot → Gemini Vision API (fallback)

Structured log entries use the prefix `[importRecipe:<phase>:<status>]` for observability.

---

## Functions

### importRecipeCallable

Firebase callable function used by the **web app** to import a recipe from a URL.
No direct Cloud Function URL is invoked from the browser; `httpsCallable` handles
Firebase Auth tokens and CORS automatically.

**Input data (JSON):**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `url` | string | ✅ | Public recipe URL to import |
| `cuisineTypes` | string[] | – | Configured cuisine types for AI prompt |
| `mealCategories` | string[] | – | Configured meal categories for AI prompt |

**Returns:** Structured recipe data (`title`, `ingredients`, `steps`, `servings`, `cookTime`, `difficulty`, `cuisine`, `category`, `tags`).

---

### Shortcut authentication (all Shortcut endpoints)

`shared/shortcutAuth.js` (`authenticateShortcutRequest`) accepts exactly one way in, the member's
**personal key** (Tech-Check S7): header `X-Shortcut-Token: rbk.<uid>.<secret>`. Members create or
revoke it in the app (Chefkoch › Kurzbefehl-Schlüssel) via the callables `createShortcutToken` /
`revokeShortcutToken` (`shortcutToken.js`). Only the SHA-256 hash of the secret is stored, in
`users/{uid}/security/shortcutToken` (no client access, see `firestore.rules`). Both callables need an
existing profile and refuse anonymous guests; creating a key also needs role `edit`, `moderator`, `admin`
or `isShortcutUser: true`, revoking works with any role (Tech-Check S54). After the key, the
user's role is checked (`edit`, `admin`, `moderator`, or `isShortcutUser: true` where allowed).

The shared `SHORTCUT_API_KEY` (`X-Api-Key` + `X-User-Email`) and the Webimport-PIN were retired on
23.11.2026. Requests that still send `X-Api-Key` or `X-User-Email` instead of `X-Shortcut-Token` get a
401 explaining where to create the personal key; a leftover `pin` field is ignored.

### importRecipeShortcut

HTTP endpoint for **Apple Shortcut** deep-link imports.
Authenticates via the personal key (same mechanism as `addRecipeViaAPI`).

**Features:**
- ✅ Authentication: personal key in the `X-Shortcut-Token` header (see *Shortcut authentication* above)
- ✅ CORS enabled for allowed origins
- ✅ Requires user role `edit`, `admin`, `moderator`, or flag `isShortcutUser: true`
- ✅ Asynchronous: queues the job and responds in well under a second instead
  of waiting for the full import pipeline (HTML fetch → JSON-LD → text →
  screenshot fallback, ~10–20s) — a mobile Shortcut has no business holding
  an HTTP connection open that long. The queued job (a temp recipe document
  with `importOrigin: 'shortcut'`) is picked up within seconds by the
  `processShortcutImportJob` Firestore trigger, which runs the same pipeline
  server-side and finalizes the result — or, if that instant trigger is ever
  missed, by the `recoverStuckImportJobs` sweeper (every 10 min) as a
  fallback. Either way the imported recipe shows up in the app's normal
  "Neue Rezepte" review queue; there's nothing further to poll from the
  Shortcut.

**Setup:** create the personal key in the app (Chefkoch › Kurzbefehl-Schlüssel); no secret or email
address needed.

**Request:**

```
POST https://<region>-<project-id>.cloudfunctions.net/importRecipeShortcut
Content-Type: application/json
X-Shortcut-Token: <personal key>
```

**Body (JSON):**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `url` | string | ✅ | Public recipe URL to import |

**Example request body:**

```json
{
  "url": "https://www.lecker.de/zucchini-kartoffel-puffer-127503.html"
}
```

**Example Apple Shortcut action (URL request):**

```
Method: POST
URL:    https://us-central1-broubook.cloudfunctions.net/importRecipeShortcut
Headers:
  Content-Type:  application/json
  X-Shortcut-Token: <your personal key>
Body:   {"url": "<the recipe URL>"}
```

**Success response (200) — job queued, not yet imported:**

```json
{
  "success": true,
  "jobId": "aBcD1234efGh",
  "status": "queued"
}
```

**Error responses:**

| Status | Reason |
|--------|--------|
| 400 | Missing or invalid `url` field |
| 401 | Missing or invalid `X-Shortcut-Token` (also when the retired `X-Api-Key` / `X-User-Email` are sent) |
| 403 | Account not found or insufficient permissions |
| 405 | Wrong HTTP method (only POST allowed) |
| 500 | Key could not be checked, or the job could not be written to Firestore |

A 200 response only means the import was queued successfully — it does not
guarantee the recipe was recognized correctly. Check the app's review queue
for the actual result; a failed job shows up there with `importStatus:
'error'` (visible/retryable from the "Neue Rezepte" queue) rather than as an
HTTP error.

---

### addRecipeViaAPI

An HTTP endpoint that lets external tools – such as an **Apple Shortcut** – create recipes directly in Firestore without going through the RecipeBook UI.

**Features:**
- ✅ Authentication: personal key in the `X-Shortcut-Token` header (see *Shortcut authentication* above)
- ✅ Accepts both German and English field names (compatible with AI/Shortcut output)
- ✅ Input validation with descriptive error messages
- ✅ CORS enabled
- ✅ Automatically sets `authorId`, `createdAt`, `updatedAt`
- ✅ Increments user's `recipe_count`
- ✅ Creates the recipe with `isTemp: true` (same pending-review status as an Instagram import) — it only appears in the "Neues Rezept hinzufügen" review queue until the user reviews and saves it

**Authentication:** personal key in the `X-Shortcut-Token` header

**Setup:** Schlüssel in der App unter Chefkoch › Kurzbefehl-Schlüssel erzeugen – kein Secret, keine E-Mail-Adresse.

**Request:**

```
POST https://<region>-<project-id>.cloudfunctions.net/addRecipeViaAPI
Content-Type: application/json
X-Shortcut-Token: <persönlicher Schlüssel>
```

**Body (JSON) – supported field names:**

| Field | Alias(es) | Type | Required | Description |
|-------|-----------|------|----------|-------------|
| `title` | `titel` | string | ✅ | Recipe title |
| `ingredients` | `zutaten` | string[] | ✅ | List of ingredients |
| `steps` | `zubereitung` | string[] | ✅ | Preparation steps |
| `portionen` | `servings`, `portions` | number | – | Number of servings |
| `kochdauer` | `cookTime`, `prepTime`, `zubereitungszeit` | number | – | Cooking time in minutes |
| `schwierigkeit` | `difficulty` | number (1–5) | – | Difficulty level; must be 1–5 if provided |
| `speisekategorie` | `category`, `kategorie` | string | – | Meal category |
| `kulinarik` | `cuisine`, `kulinarisch` | string \| string[] | – | Cuisine type(s) |
| `tags` | – | string \| string[] | – | Tags (comma-separated string or array) |
| `notizen` | `notes` | string | – | Additional notes |

**Example request body:**

```json
{
  "title": "Spaghetti Carbonara",
  "portionen": 4,
  "kochdauer": 30,
  "schwierigkeit": 2,
  "kulinarik": ["Italienisch"],
  "speisekategorie": "Hauptgericht",
  "tags": ["klassisch", "pasta"],
  "ingredients": [
    "400 g Spaghetti",
    "200 g Guanciale",
    "4 Eigelb",
    "100 g Pecorino Romano",
    "Schwarzer Pfeffer",
    "Salz"
  ],
  "steps": [
    "Wasser in einem großen Topf zum Kochen bringen und salzen.",
    "Guanciale in Würfel schneiden und bei mittlerer Hitze knusprig braten.",
    "Eigelb mit geriebenem Pecorino und Pfeffer verrühren.",
    "Spaghetti bissfest kochen, etwas Kochwasser auffangen.",
    "Pasta zum Guanciale geben, von der Hitze nehmen.",
    "Ei-Käse-Mischung unterrühren, mit Nudelwasser cremig rühren und sofort servieren."
  ],
  "notizen": "Pfanne unbedingt von der Hitze nehmen, bevor die Eier hinzugefügt werden."
}
```

**Success response (200):**

```json
{
  "success": true,
  "recipeId": "abc123xyz"
}
```

**Error responses:**

| Status | Reason |
|--------|--------|
| 400 | Missing or invalid fields |
| 401 | Missing or invalid `X-Shortcut-Token` header |
| 403 | Account not found or insufficient permissions |
| 405 | Wrong HTTP method (only POST allowed) |
| 500 | Firestore write error |

---

#### Apple Shortcut – Example Setup

See [APPLE_SHORTCUT_SETUP.md](../docs/setup/apple-shortcut.md) for a full step-by-step guide.

1. **Create your personal key** once in the app: Chefkoch › Kurzbefehl-Schlüssel (shown only once).
2. **Send the recipe** with a "Get Contents of URL" action:
   - Method: `POST`
   - URL: `https://us-central1-<project-id>.cloudfunctions.net/addRecipeViaAPI`
   - Headers: `X-Shortcut-Token: <your personal key>`, `Content-Type: application/json`
   - Body: JSON with the recipe fields listed above.
3. **Check the result**: the response contains `recipeId` if successful.

> **Tip:** Use OpenAI / AI Actions in your Shortcut to extract and structure the recipe text before sending it to this endpoint. Replace the "Create Note" step with a "Get Contents of URL" POST action.

---

### createRecipeImportFromText

An HTTP endpoint that stores unstructured recipe text temporarily in Firestore and returns a public URL that renders the text as structured HTML. This enables Apple Shortcuts or other tools to hand off raw text to an AI/website-import workflow without having to build JSON arrays manually.

**Features:**
- ✅ Authentication: personal key in the `X-Shortcut-Token` header (see *Shortcut authentication* above)
- ✅ Role check: only users with role `edit`, `admin`, `moderator`, or flag `isShortcutUser: true` may create imports
- ✅ Configurable TTL (default 10 minutes)
- ✅ Returns a capability URL (`importUrl`) that is publicly accessible

**Request:**

```
POST https://<region>-<project-id>.cloudfunctions.net/createRecipeImportFromText
Content-Type: application/json
X-Shortcut-Token: <personal key of the user/service account>
```

**Body (JSON):**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `rawText` | string | ✅ | Unstructured recipe text |

**Example request body:**

```json
{
  "rawText": "Spaghetti Carbonara\n\nZutaten:\n400g Spaghetti\n200g Guanciale\n4 Eigelb\n\nZubereitung:\nWasser kochen und Pasta kochen.\nGuanciale anbraten.\nEigelb mit Käse verrühren."
}
```

**Success response (200):**

```json
{
  "success": true,
  "importUrl": "https://.../recipeImportPage?token=<importId>"
}
```

**Error responses:**

| Status | Reason |
|--------|--------|
| 400 | Missing or empty `rawText` |
| 401 | Missing or invalid `X-Shortcut-Token` header |
| 403 | Account not found or role insufficient (requires `edit`, `admin`, `moderator`, or `isShortcutUser: true`) |
| 405 | Wrong HTTP method (only POST allowed) |
| 500 | Firestore write error |

**Service user setup (shortcut user):**

To use a technical service account for authentication:

1. Register a dedicated user for the shortcut/service account in the app (an account created only in Firebase Authentication has no profile and cannot create a key)
2. In Firestore `users` collection, set `isShortcutUser: true` on that user's document
3. Sign in to the app once as the service user, create its personal key (Chefkoch › Kurzbefehl-Schlüssel) and put it in `X-Shortcut-Token` in the iOS Shortcut

---

### recipeImportPage

A public HTTP endpoint that renders a temporary recipe import as structured HTML. The URL is only accessible via the random `token` returned by `createRecipeImportFromText`.

**Features:**
- ✅ No authentication required – random token acts as a capability URL
- ✅ TTL enforced (returns 410 Gone after expiry)
- ✅ Returns HTML with `<h1>` title, `<pre>` raw text, and JSON-LD `@type: Recipe`
- ✅ Compatible with the existing website-import / AI OCR workflow

**Request:**

```
GET https://<region>-<project-id>.cloudfunctions.net/recipeImportPage?token=<importId>
```

**Success response (200):** HTML page with structured content.

**Error responses:**

| Status | Reason |
|--------|--------|
| 400 | Missing `token` parameter |
| 404 | Import not found |
| 405 | Wrong HTTP method (only GET allowed) |
| 410 | Import expired |
| 500 | Firestore read error |

---

### scanRecipeWithAI

A secure proxy for Google Gemini Vision API that provides AI-powered recipe recognition.

**Features:**
- ✅ Authentication: Only logged-in users can access
- ✅ Rate limiting: 1000 scans/day for admins, 20/day for users, 5/day for guests
- ✅ Input validation: Max 5MB images, only image MIME types
- ✅ Error handling: User-friendly error messages
- ✅ Secure: API key stored as Firebase secret

### calculateNutritionFromOpenFoodFacts

A server-side proxy for the [OpenFoodFacts](https://world.openfoodfacts.org/) API that
calculates per-portion nutritional values for all ingredients in a recipe.

**Features:**
- ✅ Authentication: Only logged-in users can access
- ✅ No API key required – OpenFoodFacts is an open database
- ✅ Parses ingredient strings (e.g. "500 g Mehl", "2 EL Olivenöl", "4 Eier")
- ✅ Returns kalorien, protein, fett, kohlenhydrate, zucker (davon Zucker), ballaststoffe, salz per portion
- ✅ Partial results + per-ingredient feedback when some items are not found
- ✅ Fallback: user can always edit values manually

**Input:**
```json
{
  "ingredients": ["500 g Spaghetti", "200 g Guanciale", "4 Eigelb"],
  "portionen": 4
}
```

**Output:**
```json
{
  "naehrwerte": {
    "kalorien": 520,
    "protein": 22.5,
    "fett": 18.3,
    "kohlenhydrate": 68.1,
    "zucker": 2.4,
    "ballaststoffe": 3.1,
    "salz": 1.2
  },
  "details": [
    { "ingredient": "500 g Spaghetti", "name": "Spaghetti", "found": true, "product": "Spaghetti n°5", "amountG": 500 },
    { "ingredient": "4 Eigelb", "name": "Eigelb", "found": false, "error": "Nicht gefunden" }
  ],
  "foundCount": 2,
  "totalCount": 3
}
```

**Data source:** [OpenFoodFacts](https://world.openfoodfacts.org/) – Open Database License (ODbL)

## Setup

### 1. Install Dependencies

```bash
cd functions
npm install
```

### 2. Set API Key Secret

```bash
firebase functions:secrets:set GEMINI_API_KEY
```

When prompted, enter your Gemini API key from https://aistudio.google.com/

### 3. Deploy

```bash
# Deploy all functions
firebase deploy --only functions

# Or deploy specific function
firebase deploy --only functions:scanRecipeWithAI
```

## Local Development

Use the Firebase Functions Emulator for local testing:

```bash
# Start emulator
firebase emulators:start --only functions

# The function will be available at:
# http://localhost:5001/YOUR_PROJECT_ID/us-central1/scanRecipeWithAI
```

## Environment Variables

The function uses Firebase Secrets for secure API key storage:

- `GEMINI_API_KEY` - Google Gemini Vision API key (required for `scanRecipeWithAI`)
- `SHORTCUT_API_KEY` - retired on 23.11.2026 (Shortcuts now use each member's personal key); no function reads it any more, the secret can be deleted in Secret Manager
- `WEB_API_KEY` - the project's public Web API key (same value as the
  app's `REACT_APP_FIREBASE_API_KEY`), required by the nightly
  `dailyAiImporterTest` to mint a test-user ID token and call the real
  `fetchRecipeHtml` / `processHtmlWithAI` / `scanRecipeWithAI` callables over
  HTTPS. Set it with `firebase functions:secrets:set WEB_API_KEY`
  **before** deploying `dailyAiImporterTest` — the deploy fails if a
  function declares a secret that doesn't exist yet in Secret Manager.

## Rate Limiting

Rate limits are enforced using Firestore:

- Collection: `aiScanLimits`
- Document format: `{userId}_{date}`
- Fields:
  - `userId`: User ID
  - `date`: Date (YYYY-MM-DD)
  - `count`: Number of scans
  - `isAuthenticated`: Boolean
  - `isAdmin`: Boolean

**Rate limit tiers:**
- Admin users: 1000 scans per day
- Authenticated users: 20 scans per day
- Guest/anonymous users: 5 scans per day

The Gemini-backed Shortcut endpoints (`importRecipeShortcut`, `scanRecipePhotoShortcut`,
`scrapeInstagramReelShortcut`) share this counter with the in-app callables (see
`enforceShortcutAiLimit` in `shared/shortcutAuth.js`) and answer `429` once the daily limit is reached
(`503` if the counter cannot be checked). Shortcut users count as authenticated; the tier
follows their `users/{uid}.role`.

### Admin Privileges

Admin privileges and the higher rate limits depend only on `users/{uid}.role === 'admin'`, the same
check the functions (`shared/auth.js`) and `firestore.rules` use. Custom claims are not read anywhere,
so `setCustomUserClaims` has no effect. An admin changes roles in the app under Benutzerverwaltung;
the very first registered user becomes admin automatically (`createUserProfile` in `handlers/admin.js`).

## Error Codes

The function returns these error codes:

- `unauthenticated` - User must be logged in
- `resource-exhausted` - Rate limit exceeded
- `invalid-argument` - Invalid image data
- `failed-precondition` - API key not configured
- `internal` - Gemini API error

## Placeholder System

The AI prompt stored in Firestore supports two placeholders that are replaced at runtime before the prompt is sent to Gemini:

- `{{CUISINE_TYPES}}` – replaced with the configured cuisine types (one per line, prefixed with `- `)
- `{{MEAL_CATEGORIES}}` – replaced with the configured meal categories (one per line, prefixed with `- `)

This ensures the dynamic lists appear **inline** in the prompt where Gemini can clearly see them, rather than being appended at the end.

If no lists are passed by the client (e.g. when `getCustomLists` fails), sensible default lists are used as a fallback so the function always produces valid output.

The Cloud Function logs the number of items used for each placeholder:

```
Using AI prompt with replaced placeholders
Cuisine types: 10 items
Meal categories: 8 items
```

## Testing

The function is automatically tested by the frontend tests in `src/utils/aiOcrService.test.js`.

For manual testing with the emulator:

```bash
# Start emulator
firebase emulators:start --only functions

# In another terminal, test with curl
curl -X POST http://localhost:5001/YOUR_PROJECT_ID/us-central1/scanRecipeWithAI \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ID_TOKEN" \
  -d '{"data":{"imageBase64":"data:image/jpeg;base64,...","language":"de"}}'
```

## Security

- ✅ API key never exposed to frontend
- ✅ Authentication required
- ✅ Rate limiting prevents abuse
- ✅ Input validation prevents attacks
- ✅ Firestore rules protect rate limit data

## Monitoring

View function logs:

```bash
firebase functions:log
```

Or in Firebase Console:
- Functions → Dashboard → View logs

## Cost Estimation

- Firebase Functions: Free tier includes 2M invocations/month
- Gemini API: Free tier includes generous quota
- Firestore: Minimal reads/writes for rate limiting

Typical costs for moderate usage (<1000 scans/month): **$0/month**
