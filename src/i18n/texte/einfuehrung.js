/**
 * Texte der Einführung einer Seite (src/components/einfuehrung/SeitenEinfuehrung.js): der Rahmen aller Einführungen und je Seite ein Satz
 * je Schritt (kueche.js, kochbuch.js, festtafel.js, atelier.js, chefkoch.js). Aufbau und Regeln: src/i18n/texte.js.
 *
 * Ein Satz sagt, was zu tun ist und was dann geschieht, in höchstens zwei Zeilen. `{name}` ist die Beschriftung der hervorgehobenen Stelle,
 * wie die Seite sie gerade zeigt („Neue Rezepte“, „Italienische Küche“).
 *
 * Das sind die Vorgaben: In Einstellungen › Allgemein lässt sich jeder Satz je Sprache durch einen eigenen ersetzen
 * (components/einstellungen/EinfuehrungTexte.js).
 */
// Geschütztes Leerzeichen: im Französischen vor : ? ! ; und innerhalb von « ».
const NBSP = '\u00a0';

export default {
  de: {
    name: 'Einführung',
    fortschritt: 'Schritt {schritt} von {gesamt}',
    ueberspringen: 'Überspringen',
    // Küche, die Startseite (kueche.js)
    kuecheKarussell: 'Wische nach links, um mehr Rezepte zu sehen.',
    kuecheLeiste: 'Unten wechselst du zwischen den Bereichen. Tippe auf einen davon.',
    // Kochbuch (kochbuch.js)
    kochbuchSortieren: 'Tippe auf „{name}“, um das Kochbuch neu zu sortieren.',
    kochbuchWischen: 'Wische die Kachel nach rechts.',
    kochbuchListe: 'Tippe auf das Symbol und wähle eine deiner Listen für das Rezept.',
    kochbuchSuche: 'Tippe auf das Such-Symbol, um zu suchen und zu filtern.',
    kochbuchFilter: 'Tippe auf „{name}“, um nur diese Rezepte zu sehen.',
    // Festtafel (festtafel.js); die Knöpfe tragen Symbole, die sich einrichten lassen: Die Sätze nennen sie deshalb nicht
    festtafelFavoriten: 'Tippe hier, und du siehst nur deine Favoriten.',
    festtafelAlle: 'Tippe noch einmal, und alle Menüs sind wieder da.',
    festtafelMenue: 'Tippe auf ein Menü, um es zu öffnen.',
    festtafelNeu: 'Noch ist die Festtafel leer. Tippe hier und lege dein erstes Menü an.',
    // Kochatelier (atelier.js); die drei Richtungen heißen wie im Swipe-Training (atelier.js der Texte)
    atelierStapel: 'Wische die Karte: nach rechts parken, nach links archivieren, nach oben kochen.',
    atelierAuswahl: 'Tippe auf „{name}“: Dort steht, was du gewischt hast.',
    atelierZurueck: 'Tippe noch einmal auf „{name}“, und die Auswahl schließt sich wieder.',
    atelierFilter: 'Tippe auf den Filter: Dort wechselst du die Liste und wählst Speisekategorien.',
    // Chefkoch & mehr (chefkoch.js)
    chefkochZeitleiste: 'Tippe auf „{name}“: Die Zeitleiste zeigt deine Rezepte und Menüs.',
    chefkochZu: 'Das ist deine Zeitleiste. Tippe noch einmal auf „{name}“, und sie schließt sich wieder.',
    chefkochProfil: 'Tippe auf dein Profil: Dort stehen deine persönlichen Daten und Einstellungen.',
  },
  en: {
    name: 'Introduction',
    fortschritt: 'Step {schritt} of {gesamt}',
    ueberspringen: 'Skip',
    kuecheKarussell: 'Swipe left to see more recipes.',
    kuecheLeiste: 'Down here you switch between the areas. Tap one of them.',
    kochbuchSortieren: 'Tap “{name}” to sort the cookbook differently.',
    kochbuchWischen: 'Swipe the tile to the right.',
    kochbuchListe: 'Tap the icon and choose one of your lists for the recipe.',
    kochbuchSuche: 'Tap the search icon to search and filter.',
    kochbuchFilter: 'Tap “{name}” to see only these recipes.',
    festtafelFavoriten: 'Tap here to see only your favourites.',
    festtafelAlle: 'Tap again to bring back all menus.',
    festtafelMenue: 'Tap a menu to open it.',
    festtafelNeu: 'Your feast is still empty. Tap here to create your first menu.',
    atelierStapel: 'Swipe the card: right to save it for later, left to archive it, up to cook it.',
    atelierAuswahl: 'Tap “{name}” to see what you have swiped.',
    atelierZurueck: 'Tap “{name}” again to close your selection.',
    atelierFilter: 'Tap the filter: there you switch lists and pick dish categories.',
    chefkochZeitleiste: 'Tap “{name}”: the timeline shows your recipes and menus.',
    chefkochZu: 'This is your timeline. Tap “{name}” again to close it.',
    chefkochProfil: 'Tap your profile: that is where your personal details and settings are.',
  },
  fr: {
    name: 'Introduction',
    fortschritt: 'Étape {schritt} sur {gesamt}',
    ueberspringen: 'Passer',
    kuecheKarussell: 'Balaie vers la gauche pour voir plus de recettes.',
    kuecheLeiste: 'En bas, tu passes d’un espace à l’autre. Touche l’un d’eux.',
    kochbuchSortieren: `Touche «${NBSP}{name}${NBSP}» pour trier les recettes autrement.`,
    kochbuchWischen: 'Balaie la vignette vers la droite.',
    kochbuchListe: 'Touche le symbole et choisis une de tes listes pour la recette.',
    kochbuchSuche: 'Touche le symbole de recherche pour chercher et filtrer.',
    kochbuchFilter: `Touche «${NBSP}{name}${NBSP}» pour ne voir que ces recettes.`,
    festtafelFavoriten: 'Touche ici pour ne voir que tes favoris.',
    festtafelAlle: 'Touche encore une fois pour revoir tous les menus.',
    festtafelMenue: 'Touche un menu pour l’ouvrir.',
    festtafelNeu: 'Ton festin est encore vide. Touche ici pour créer ton premier menu.',
    atelierStapel: `Balaie la carte${NBSP}: à droite pour la garder, à gauche pour l’archiver, vers le haut pour la cuisiner.`,
    atelierAuswahl: `Touche «${NBSP}{name}${NBSP}» pour voir ce que tu as balayé.`,
    atelierZurueck: `Touche encore «${NBSP}{name}${NBSP}» pour refermer ta sélection.`,
    atelierFilter: `Touche le filtre${NBSP}: tu y changes de liste et choisis des catégories de plats.`,
    chefkochZeitleiste: `Touche «${NBSP}{name}${NBSP}»${NBSP}: la chronologie montre tes recettes et tes menus.`,
    chefkochZu: `Voici ta chronologie. Touche encore «${NBSP}{name}${NBSP}» pour la refermer.`,
    chefkochProfil: `Touche ton profil${NBSP}: tu y trouves tes données personnelles et tes réglages.`,
  },
};
