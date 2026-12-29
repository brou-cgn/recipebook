// Lint für das Frontend (src/) – Tech-Check B2. Functions haben eine eigene
// Konfiguration (functions/eslint.config.js). Die CI bricht nur bei Fehlern ab;
// Warnungen (exhaustive-deps) sind der sichtbare Altbestand.
// eslint-plugin-react entfällt: eslint 10 erkennt JSX-Verwendungen selbst
// (früher react/jsx-uses-vars), und das Plugin unterstützt eslint 10 nicht.
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  { ignores: ['build/**', 'dist/**', 'functions/**', 'node_modules/**', 'public/**', 'scripts/**'] },
  js.configs.recommended,
  {
    files: ['src/**/*.{js,jsx}'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.serviceworker, process: 'readonly' }, // process.env.REACT_APP_* ersetzt Vite per define
    },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-irregular-whitespace': ['error', { skipStrings: true, skipTemplates: true, skipRegExps: true }],
      // Löschaktionen: ausschließlich DeleteRowButton (AGENTS.md), keine eigenen ×-Knöpfe.
      'no-restricted-syntax': ['error', {
        selector: "JSXAttribute[name.name='className'][value.value=/(^|\\s)(remove-btn|remove-child-btn)(\\s|$)/]",
        message: 'Eigener Löschknopf: DeleteRowButton + useUndoableDelete verwenden (AGENTS.md, Löschaktionen).',
      }, {
        selector: "CallExpression[callee.object.name='window'][callee.property.name='scrollTo'][arguments.0.value=0][arguments.1.value=0]",
        message: 'Beginnt hier eine andere Ansicht, macht das useSeitenstelle (AGENTS.md, Stelle auf der Seite).',
      }],
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // Ungenutztes innerhalb einer Datei (Tech-Check A4), dateiübergreifend prüft es knip. Der Import von React war bis
      // zur neuen JSX-Umwandlung in jeder Datei nötig und stört nicht.
      'no-unused-vars': ['error', { args: 'none', ignoreRestSiblings: true, varsIgnorePattern: '^(_|React$)' }],
      // Keine Debug-Ausgaben im Produktivcode (Tech-Check T7): sie laufen in jedem Browser
      // und füllten den Testlauf. Bewusste Meldungen über console.info/warn/error.
      'no-console': ['error', { allow: ['info', 'warn', 'error'] }],
      // Kein alert/confirm/prompt (Tech-Check M15): zeigeHinweis, usePflichtfelder oder useRueckfrage (AGENTS.md, Hinweise).
      'no-alert': 'error',
    },
  },
  {
    files: ['src/**/*.test.{js,jsx}', 'src/setupTests.js', 'src/test-utils.js', 'src/**/__mocks__/**'],
    languageOptions: { globals: { ...globals.jest, ...globals.node, erwarteMeldung: 'readonly' } }, // config/jest/meldungen.js
    rules: { 'no-console': 'off' },
  },
];
