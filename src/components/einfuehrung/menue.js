/**
 * Einführung am Menü oben rechts (drei Striche). Der Eigentümer hat genannt, was sie erklärt: nur „Kurzbefehl installieren“, und seine
 * Bildschirmfotos der Einrichtung am iPhone gehören hinein (docs/vorhaben/onboarding-videos.md, „Ablaufplan 2“, freigegeben am
 * 01.01.2027). Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Der echte Tipp auf den Eintrag verlässt die App (er öffnet den Kurzbefehl in iCloud). Was danach kommt, zeigt die Einführung
 * deshalb vorher: Der erste Tipp auf den Eintrag zählt nur und löst nichts aus, dann folgen die drei Fotos, und erst der letzte
 * Schritt lässt den Tipp durch. Der erzeugt den Schlüssel, kopiert ihn und öffnet den Kurzbefehl (Header.js).
 *
 * Die Fotos liegen in public/einfuehrung/ und nicht im Paket der App: So lädt sie nur, wer die Einführung sieht. Sie zeigen ein
 * deutsches iPhone, in jeder Sprache der App; die Sätze auf Englisch und Französisch nennen deshalb keinen Knopf beim Namen.
 * Aufgenommen hat sie der Eigentümer am 01.01.2027 mit dem Kurzbefehl, den Header.js verlinkt. Ändert sich der Kurzbefehl oder
 * das Aussehen von iOS, altern sie: dann neu aufnehmen.
 *
 * `stelle` ist der Knopf im Foto, in den Pixeln der Aufnahme (1179 × 2556). Die Dateien sind im selben Verhältnis verkleinert
 * (786 × 1704), die Einführung rechnet ohnehin in Anteilen. Bei neuen Fotos neu messen.
 *
 * Die Stelle setzt das Menü (Header.js): `data-einfuehrung="menue-kurzbefehl"` am Eintrag. Es gibt ihn nur auf Apple-Geräten und nur
 * mit dem Recht auf Kurzbefehle. Das aufgeklappte Menü selbst trägt `data-einfuehrung="menue"`: Es liegt über der Seite und scrollt,
 * wenn es lang ist. Die Einführung holt den Eintrag darin ins Bild und zieht den Rahmen nicht über seine Kanten.
 */

const eintrag = () => document.querySelector('[data-einfuehrung="menue-kurzbefehl"]');
const imMenue = (ziel) => ziel.closest('[data-einfuehrung="menue"]');

/**
 * Nur wer den Eintrag im offenen Menü hat und noch keinen Schlüssel: Wer schon einen hat, hat den Kurzbefehl eingerichtet, und sein
 * Tipp führte erst zu einer Rückfrage. Gilt für jeden Schritt, sonst blieben die Fotos ohne ihren Anfang und ihr Ende stehen.
 */
const ohneSchluessel = ({ currentUser }) => !currentUser.shortcutTokenEnabled && Boolean(eintrag());

const foto = (nr, alt, stelle) => ({ src: `/einfuehrung/kurzbefehl-${nr}.webp`, breite: 1179, hoehe: 2556, alt, stelle });

const SCHRITTE = [
  { text: 'menueKurzbefehl', ziel: eintrag, innerhalb: imMenue, ereignis: 'click', ohneWirkung: true },
  // Die iCloud-Seite des Kurzbefehls, Knopf „Kurzbefehl erhalten“
  { text: 'menueSeite', bild: foto(1, 'menueSeiteBild', { x: 261, y: 2034, w: 658, h: 120 }) },
  // Die Kurzbefehle-App, Knopf „Kurzbefehl konfigurieren“
  { text: 'menueApp', bild: foto(2, 'menueAppBild', { x: 72, y: 2303, w: 1035, h: 151 }), rund: true },
  // Der Kurzbefehl will den Schlüssel („Füge den kopierten Schlüssel ein.“), Knopf „Kurzbefehl hinzufügen“
  { text: 'menueSchluessel', bild: foto(3, 'menueSchluesselBild', { x: 66, y: 2092, w: 1047, h: 151 }), rund: true },
  // Der Tipp öffnet den Kurzbefehl in iCloud: Danach steht die App nicht mehr da, an der die Einführung es ablesen könnte
  { text: 'menueInstallieren', ziel: eintrag, innerhalb: imMenue, ereignis: 'click', verlaesst: true },
].map((schritt) => ({ ...schritt, wenn: ohneSchluessel }));

export default { bereich: 'menue', schritte: SCHRITTE };
