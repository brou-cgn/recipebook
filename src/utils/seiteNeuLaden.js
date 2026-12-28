/** Lädt die Seite neu. Eigene Datei, weil jsdom location.reload weder ausführt noch ersetzen lässt (Tests). */
export const ladeSeiteNeu = () => window.location.reload();
