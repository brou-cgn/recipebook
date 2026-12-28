# RecipeBook 🍳

A Progressive Web App (PWA) for managing your favorite recipes. Built with React and optimized for mobile devices.

## Features

- 📱 **Mobile-First Design**: Fully responsive interface optimized for mobile screens
- 💾 **Offline Support**: Works offline with service worker caching
- 📦 **Installable**: Can be installed as a standalone app on mobile and desktop
- 🍽️ **Recipe Management**: Add, edit, and delete recipes
- 🖼️ **Image Support**: Add images to your recipes
- 📝 **Ingredients & Steps**: Organize recipes with detailed ingredient lists and preparation steps
- 🌱 **Saisonal-Filter**: Optional filter pill for recipes with active Saisonmatrix ingredients (Score ≥ 60)
- 🔥 **Firebase Integration**: Cloud-based storage with Firestore and Authentication
- 💾 **Data Persistence**: All recipes are stored in Firebase Firestore with offline support
- 👥 **User Management**: Role-based access control with administrators and different permission levels
- 🔐 **Security**: Password-protected accounts with different access rights

## User Management and Permissions

RecipeBook includes a comprehensive user management system with role-based access control.

### User Roles and Permissions

The application implements a hierarchical permission system with the following roles:

1. **Administrator** 👑
   - Full access to all features
   - Can edit and delete any recipe
   - Can manage users and assign permissions
   - Can delete users
   - Includes all permissions from lower roles

2. **Bearbeiten (Edit)** ✏️
   - Can create and edit their own recipes
   - Can comment on recipes (future feature)
   - Can read all recipes
   - Includes Comment and Read permissions

3. **Kommentieren (Comment)** 💬
   - Can comment on recipes (future feature)
   - Can read all recipes
   - Includes Read permissions

4. **Lesen (Read)** 👁️
   - Can only view recipes
   - Cannot create, edit, or delete recipes

5. **Gast (Guest)** 🚶
   - Temporary access for unregistered users
   - Can only view recipes
   - No persistent account

### Permission Hierarchy

The permission system follows a hierarchical model where higher roles inherit all permissions from lower roles:

```
Administrator → Edit → Comment → Read → Guest
```

- **Edit** permission includes **Comment** and **Read**
- **Comment** permission includes **Read**
- Only **Administrators** can delete recipes
- Only **Administrators** can manage users and permissions

### Feature-Level Permissions

In addition to the role hierarchy, individual features can be enabled or disabled per role through the permissions table in User Management. Administrators can configure the following features per role:

| Feature            | Description                                                   |
|--------------------|---------------------------------------------------------------|
| **Fotoscan**       | Allows scanning recipes from photos using OCR/AI              |
| **Webimport**      | Allows importing recipes from external web pages              |
| **App-Aufrufe**    | Access to app-call data statistics                            |
| **Menüpunkt**      | Visibility of the app-calls menu entry                        |
| **Rezepteimport**  | Allows importing recipes from external sources                |
| **Bew. löschen**   | Allows deleting recipe ratings and "Gekocht am" (cook date) entries |
| **NW-Abbruch**     | Allows aborting nutritional value calculations                |
| **Sortier-Karussell** | Shows the sort carousel button in the recipe overview      |
| **Listen bearbeiten** | Allows editing interactive lists                           |
| **Testmodus Tagesmenü** | When enabled, shows the "Meine Auswahl" section in the Tagesmenü results view. When disabled, the section is completely hidden. |
| **Onboarding-Testmodus** | When enabled and the global test mode is activated in Settings, onboarding overlays are displayed for the user. |

By default, all features are enabled for the Administrator role and disabled for all other roles.

### Getting Started

#### First User Setup

The first user to register automatically becomes an administrator with full permissions. This ensures that there is always at least one administrator who can manage the system.

#### User Registration

New users can register through the login screen:
1. Click "Registrieren" on the login page
2. Fill in your details (first name, last name, email, password)
3. Submit the registration form
4. New users receive **Read** permissions by default

#### Guest Access

Users can also access the application as a guest:
1. Click "Als Gast anmelden" on the login page
2. Guest users can view recipes but cannot edit or create content
3. Guest sessions are temporary and not saved

### User Management (Admin Only)

Administrators can manage users through the Settings menu:

1. Navigate to Settings → Benutzerverwaltung
2. View all registered users with their current permissions
3. Assign or change user roles:
   - Click the 🔐 button next to a user
   - Select the desired permission level
   - Confirm the change
4. Reset user passwords:
   - Click the 🔑 button
   - Set a temporary password
   - User will be prompted to change it on next login
5. Delete users:
   - Click the 🗑️ button
   - Confirm deletion
   - Note: Cannot delete yourself or the last administrator

### Security Notes

- Passwords are hashed before storage (client-side for demo purposes)
- At least one administrator must always exist in the system
- Users cannot delete their own accounts
- Administrators cannot remove admin rights if they are the last admin

## 🌐 Live Demo

The app is live and available at: **[https://broubook.web.app](https://broubook.web.app)**

## 📦 Deployment

This application is deployed to **Firebase Hosting**. A merge into `main` triggers the version bump, and a successful bump triggers the deploy — no manual step involved.

👉 **[Deployment](docs/setup/deployment.md)** — the deploy chain, required secrets, rollback

**⚠️ WICHTIG:** Für das Deployment müssen Firebase Secrets als GitHub Actions Secrets konfiguriert werden.  
👉 **[GitHub Secrets Setup Anleitung](docs/setup/deployment.md)** - Schritt-für-Schritt Anleitung zur Behebung der leeren Seite

### ❓ FAQ:
- **[public/FAQ.md](public/FAQ.md)** - 🇩🇪 Häufig gestellte Fragen zur App-Nutzung (Rezepte, Menüs, Küchenseite, Profil, Listen, Kochmodus)
- **[Saisonmatrix-Konzept](docs/features/saisonmatrix.md)** - 🇩🇪 Fachliches & technisches Konzept für die saisonale Rezeptbewertung

### 📚 Zugriffsanleitungen:
- **[Zugriff: Schnellhilfe](docs/user/zugriff.md)** - 🚨 **Schnellhilfe**: Top 5 Probleme & Sofortlösungen (START HIER!)
- **[Zugriff: Anleitung](docs/user/zugriff.md)** - 📖 **Benutzer-Anleitung**: Wie Sie auf das System zugreifen (für Nicht-Techniker)
- **[Zugriff: Analyse](docs/architecture/security.md)** - 🔍 **Technische Analyse**: Fehlerbehebung und Diagnostik (für Entwickler/Admins)

### 📋 Deployment & Setup:
- **[Deployment](docs/setup/deployment.md)** - 🇩🇪 Die Deploy-Kette, benötigte Secrets, Rollback (Deutsch)
- **[GitHub Secrets](docs/setup/deployment.md)** - 🔒 Anleitung zum Einrichten der GitHub Secrets (ERFORDERLICH)
- **[Firebase Setup](docs/setup/firebase.md)** - 🔥 Firebase-Projekt von Grund auf einrichten

## Getting Started

### Prerequisites

- Node.js (version 14 or higher)
- npm or yarn
- A Firebase account (for database and authentication)

### Firebase Setup

Before running the application, you need to set up Firebase. Follow the detailed guide:

📘 **[Firebase Setup Guide (German)](docs/setup/firebase.md)**

Quick setup:
1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
2. Register a web app and get your configuration
3. Copy `.env.example` to `.env.local` and fill in your Firebase credentials
4. Enable Firestore Database and Email/Password Authentication in Firebase Console

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/brou-fob/recipebook.git
   cd recipebook
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm start
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser

### Building for Production

To create a production build:

```bash
npm run build
```

The optimized files will be in the `build` folder. You can deploy these to any static hosting service.

To serve the production build locally:

```bash
npm install -g serve
serve -s build
```

## Usage

### Viewing Recipes

- The home screen displays all your recipes in a card layout
- Tap any recipe card to view full details including ingredients and preparation steps

### Adding a Recipe

1. Click the "+ Add Recipe" button on the home screen
2. Fill in the recipe details:
   - Recipe title (required)
   - Image URL (optional)
   - Ingredients (add as many as needed)
   - Preparation steps (add as many as needed)
3. Click "Save Recipe" to add it to your collection

### Editing a Recipe

1. Open a recipe by tapping on its card
2. Click the "✏️ Edit" button
3. Modify the recipe details
4. Click "Update Recipe" to save changes

### Deleting a Recipe

1. Open a recipe by tapping on its card
2. Click the "🗑️ Delete" button
3. Confirm the deletion

## Photo Import

RecipeBook reads recipes from photos: cookbook pages, magazine clippings, handwritten cards or screenshots. Google Gemini
extracts title, ingredients, steps and times through Cloud Functions; the photos are sent to Google for that. It needs an
internet connection and the role permission "Fotoscan".

1. Open the recipe form or the add button and choose the photo import.
2. Take one or more photos, or upload existing images (JPG, PNG, WebP). Several images become one recipe.
3. Optionally choose the language of the recipe (Deutsch or English). It only helps with recognition: the recipe is always
   saved in German, the app's primary language (English and French are translations of it).
4. Start the analysis. It runs in the background; the finished recipe waits under "Neue Rezepte" for your review.

Daily limits per account: 20 scans, 50 for moderators, 1,000 for admins, 5 for guests.

For good results, take sharp photos with even light and without shadows, hold the camera parallel to the page, and include
the headings ("Zutaten", "Zubereitung").

If the camera does not start, check the browser's camera permission (HTTPS is required) or upload a file instead.

More: [Import und OCR](docs/features/import-ocr.md). The former text recognition in the browser (Tesseract) was removed in
December 2026.

## Nährwerte & OpenFoodFacts

RecipeBook can automatically calculate nutritional values for recipes using the
[OpenFoodFacts](https://world.openfoodfacts.org/) open food database.

### Supported Nutrients (per portion)

| Field | Description |
|---|---|
| Kalorien (kcal) | Energy |
| Protein (g) | Protein |
| Fett (g) | Total fat |
| Kohlenhydrate (g) | Total carbohydrates |
| davon Zucker (g) | of which sugars |
| Ballaststoffe (g) | Dietary fibre |
| Salz (g) | Salt |

### How to Use

1. Open any recipe and click the **Nährwerte** button in the metadata bar.
2. Click **🔍 Automatisch berechnen (OpenFoodFacts)** to look up each ingredient.
3. The fields are filled automatically. Review and correct any values manually.
4. Click **Speichern** to save the nutritional data to the recipe.
5. Admins and moderators can edit the saved per-100g ingredient reference values in **Einstellungen → Nährwerte**.

### Notes

- No API key is required – OpenFoodFacts is a free, open database.
- Calculations are approximate and depend on whether each ingredient is found in the database.
- Values are computed server-side via a Firebase Cloud Function to avoid CORS issues.
- Data source: **OpenFoodFacts** (https://world.openfoodfacts.org), licensed under
  [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/).
- CSV import/export in **Einstellungen → Nährwerte** uses the columns
  `ingredientID;nutritionFamily;seasonalFamily;category;Quelle;Suchbegriff;seasonRelevant;nutritionRelevant;isFresh;isSpice;isProcessed;synonyms;defaultAmountG;kalorien;protein;fett;kohlenhydrate;zucker;ballaststoffe;salz`.

## PWA Features

### Installation

The app can be installed on:

- **Mobile devices** (iOS/Android): Tap the "Add to Home Screen" option in your browser
- **Desktop** (Chrome/Edge): Click the install icon in the address bar

### Offline Functionality

Once installed, RecipeBook works completely offline thanks to:

- Service Worker caching of app shell and assets
- Firestore offline persistence (IndexedDB)
- PWA architecture with Workbox

## Druck-Layouts

Rezepte werden über Druckformate gedruckt, die auf Vorlagen beruhen (Einstellungen → Drucklayout).
Aufbau, Datenmodell und Migration: siehe [Drucklayout](docs/features/druck.md); Stand und Plan des
laufenden Umbaus: [Vorhaben Drucklayout](docs/vorhaben/drucklayout.md).

## Technology Stack

- **React 19**: Modern UI library
- **Vite**: Build tooling (`vite.config.mjs`), with `vite-plugin-pwa` for the service worker
- **Jest**: Test runner (`jest.config.js`)
- **Firebase**: Backend infrastructure
  - **Firestore**: NoSQL cloud database with offline support
  - **Firebase Authentication**: User management and authentication
- **Workbox**: Service worker and offline caching
- **CSS3**: Responsive styling with Flexbox and Grid

## Browser Support

RecipeBook supports browsers from 2023 onwards. The build target in `vite.config.mjs` and
`src/browserBasisPolicy.test.js` use the same versions:

- Safari and all browsers on iPhone and iPad: iOS/iPadOS 16.4 or newer
- Chrome and Edge 111 or newer (recommended for PWA features)
- Firefox 121 or newer

## Sample Recipes

The app comes with 3 sample recipes to help you get started:

1. Spaghetti Carbonara
2. Classic Margherita Pizza
3. Chocolate Chip Cookies

You can edit or delete these and add your own recipes.

## Development

### Available Scripts

- `npm start` - Run development server (Vite, http://localhost:3000)
- `npm run build` - Create production build in `build/`
- `npm run preview` - Serve the production build locally (service worker active)
- `npm test` - Run all tests, including quarantined suites
- `npm run test:ci` - Run the tests the way CI does

### Project Structure

```
recipebook/
├── public/
│   ├── index.html
│   ├── manifest.json
│   └── ...
├── src/
│   ├── components/
│   │   ├── Header.js
│   │   ├── RecipeList.js
│   │   ├── RecipeDetail.js
│   │   └── RecipeForm.js
│   ├── App.js
│   ├── index.js
│   └── serviceWorkerRegistration.js
└── package.json
```

## Firebase Configuration

RecipeBook uses Firebase for cloud storage, authentication, and offline functionality. 

### Setting Up Your Own Firebase Project

For detailed instructions on setting up Firebase, see **[Firebase Setup](docs/setup/firebase.md)** (German).

### Key Firebase Features Used

1. **Firestore Database**
   - Real-time recipe synchronization
   - User data management
   - Menu and favorites storage
   - Offline persistence with IndexedDB

2. **Firebase Authentication**
   - Email/Password authentication
   - Role-based access control
   - User session management

3. **Security**
   - Environment variables for sensitive configuration
   - Firestore security rules
   - Client-side password hashing

### Environment Variables

The application uses environment variables to keep Firebase credentials secure:

```env
REACT_APP_FIREBASE_API_KEY=your_api_key
REACT_APP_FIREBASE_AUTH_DOMAIN=your_auth_domain
REACT_APP_FIREBASE_PROJECT_ID=your_project_id
# ... see .env.example for all variables
```

**Important**: Never commit `.env.local` to version control. Use `.env.example` as a template.

## Firebase Storage CORS Setup

Nach dem initialen Setup muss die CORS-Konfiguration auf den Firebase Storage Bucket angewendet werden, damit Bilder korrekt geladen und Menüs gespeichert werden können.

**Siehe:** [CORS-Fix](docs/setup/firebase.md) für detaillierte Anweisungen.

**Kurzversion:**
```bash
# Google Cloud SDK authentifizieren
gcloud auth login
gcloud config set project [DEIN-PROJEKT-ID]

# CORS-Konfiguration anwenden
gcloud storage buckets update gs://[DEIN-PROJEKT-ID].appspot.com --cors-file=storage-cors.json

# Storage Rules deployen
firebase deploy --only storage
```

### Verify Configuration

```bash
gcloud storage buckets describe gs://broubook.firebasestorage.app --format="default(cors_config)"
```

### Troubleshooting
If images fail to load with CORS errors:
1. Check browser console for the specific origin in the error message
2. Add the missing origin to `storage-cors.json`
3. Reapply the configuration with `gcloud storage buckets update ... --cors-file=storage-cors.json` (or `scripts/deploy-cors.sh`)
4. Clear browser cache

For development, you can temporarily use `"origin": ["*"]` in `storage-cors.json`.
For production, restrict to the specific domains listed in the file.

## Testing Node.js Updates

The project uses a GitHub Actions workflow to verify compatibility with multiple Node.js versions before upgrading.

### Node.js Version Requirements

| Component | Required Version |
| --- | --- |
| React App | any (currently tested with Node 18, 20, 22) |
| Firebase Functions | Node 20 (exact) |

### Running the Compatibility Check

The former *Test Node.js Compatibility* workflow was removed in September 2026: it had been disabled since March and failed on `npm outdated` / `npm audit` findings — a permanent state in a create-react-app project and not something a pull request should be blocked on. Tests and build are covered by the CI workflow; the compatibility check runs locally when a Node upgrade is actually on the table.

### Local Compatibility Check

Run the compatibility script locally before opening a PR:

```bash
node scripts/test-node-compatibility.js
```

The script checks:
- Whether the running Node.js version satisfies the `engines` field in each `package.json`
- Outdated/deprecated packages (`npm outdated`)
- High-severity vulnerabilities (`npm audit`)

Exit code `0` means everything is fine; exit code `1` means there are problems.

## Contributing

Contributions are welcome! Feel free to open issues or submit pull requests.

## License

This project is open source and available under the MIT License.

## Author

brou-cgn

---

Enjoy cooking! 👨‍🍳👩‍🍳
