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

Six roles, each including the ones before it: guest, read, comment, edit, moderator, administrator. The first account to
register becomes administrator, every later one starts with **read**. Administrators assign roles and switch single features
on or off per role in the app, under Settings → Benutzerverwaltung.

What each role may do, signing in and installing the app: **[Zugriff (German)](docs/user/zugriff.md)**.
What the server enforces: **[Zugriffsregeln (German)](docs/architecture/security.md)**.

## 🌐 Live Demo

The app is live and available at: **[https://broubook.web.app](https://broubook.web.app)**

## 📦 Deployment

This application is deployed to **Firebase Hosting**. A merge into `main` triggers the version bump, and a successful bump triggers the deploy — no manual step involved.

👉 **[Deployment](docs/setup/deployment.md)** — the deploy chain, required secrets, rollback

### ❓ FAQ:
- **[public/FAQ.md](public/FAQ.md)** - 🇩🇪 Häufig gestellte Fragen zur App-Nutzung (Rezepte, Menüs, Küchenseite, Profil, Listen, Kochmodus)
- **[Saisonmatrix-Konzept](docs/features/saisonmatrix.md)** - 🇩🇪 Fachliches & technisches Konzept für die saisonale Rezeptbewertung

### 📚 Zugriffsanleitungen:
- **[Zugriff](docs/user/zugriff.md)** - Anmelden, Rollen, App installieren, Hilfe bei Problemen (für Mitglieder)
- **[Zugriffsregeln](docs/architecture/security.md)** - Rollen und wer was lesen und schreiben darf (für Entwickler/Admins)

### 📋 Deployment & Setup:
- **[Deployment](docs/setup/deployment.md)** - 🇩🇪 Die Deploy-Kette, benötigte Secrets, Rollback (Deutsch)
- **[GitHub Secrets](docs/setup/deployment.md#benötigte-secrets)** - Welche der Deploy braucht und woher die Werte kommen
- **[Firebase Setup](docs/setup/firebase.md)** - 🔥 Firebase-Projekt von Grund auf einrichten

## Getting Started

### Prerequisites

- Node.js 24 (as in the CI)
- npm or yarn
- A Firebase account (for database and authentication)

### Firebase Setup

Before running the application, you need to set up Firebase. Follow the detailed guide:

📘 **[Firebase Setup Guide (German)](docs/setup/firebase.md)**

Quick setup:
1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
2. Register a web app and get your configuration
3. Copy `.env.example` to `.env.local` and fill in your Firebase credentials
4. Enable Firestore Database and Authentication (Email/Password and Anonymous) in Firebase Console
5. Deploy the Cloud Functions and rules; registration does not work without them

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/brou-cgn/recipebook.git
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
Aufbau, Datenmodell und Migration: siehe [Drucklayout](docs/features/druck.md); Entscheidungen, Verlauf
und offene Punkte des Umbaus (25.11. bis 29.12.2026): [Vorhaben Drucklayout](docs/vorhaben/drucklayout.md).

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
│   ├── app/            # Shell after login: data, navigation, actions, views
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
   - Passwords are handled by Firebase Authentication; the app never stores them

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

Damit Bilder überall laden, braucht der Storage-Bucket einmalig eine CORS-Konfiguration (`storage-cors.json`, gesetzt mit
`scripts/deploy-cors.sh`). Anleitung: [CORS für Storage](docs/setup/firebase.md#cors-für-storage).

## Testing Node.js Updates

| Component | Node version | Where it is set |
| --- | --- | --- |
| React app (build and tests) | 24 | `node-version` in `.github/workflows/` |
| Firebase Functions | 22 (exact) | `engines` in `functions/package.json`, tested with 22 in the CI |

The CI workflow covers tests and build on these versions. Before raising one of them, run the local check below.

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
