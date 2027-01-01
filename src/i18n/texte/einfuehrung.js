/**
 * Texte der Einführung einer Seite (src/components/einfuehrung/SeitenEinfuehrung.js): der Rahmen aller Einführungen und je Seite ein Satz
 * je Schritt (kueche.js, kochbuch.js, festtafel.js, atelier.js, chefkoch.js, menue.js, rezeptansicht.js). Aufbau und Regeln:
 * src/i18n/texte.js.
 *
 * Ein Satz sagt, was zu tun ist und was dann geschieht, in höchstens zwei Zeilen. `{name}` ist die Beschriftung der hervorgehobenen Stelle,
 * wie die Seite sie gerade zeigt („Neue Rezepte“, „Italienische Küche“).
 *
 * Das sind die Vorgaben: In Einstellungen › Allgemein lässt sich jeder Satz je Sprache durch einen eigenen ersetzen
 * (components/einstellungen/EinfuehrungTexte.js).
 *
 * Ein Schritt mit Bildschirmfoto hat dazu einen Text für das Foto selbst (`…Bild`, für Vorlesehilfen). Die Fotos am Menü zeigen ein
 * deutsches iPhone: Auf Englisch und Französisch nennen die Sätze deshalb keinen Knopf beim Namen, sondern seine Farbe.
 *
 * Wo der Tipp nur zählt und auf der Seite nichts auslöst (.claude/skills/onboarding-videos/regeln.md, R12), sagt der Satz, was der
 * Knopf sonst tut, und endet mit dem, was jetzt geschieht: „Tippe darauf, und es geht weiter.“ oder „…, und die Einführung ist zu Ende.“
 */
// Geschütztes Leerzeichen: im Französischen vor : ? ! ; und innerhalb von « ».
const NBSP = '\u00a0';

export default {
  de: {
    name: 'Einführung',
    fortschritt: 'Schritt {schritt} von {gesamt}',
    ueberspringen: 'Überspringen',
    // Die Stelle in einem Bildschirmfoto, für Vorlesehilfen
    weiter: 'Weiter',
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
    // Kochatelier (atelier.js)
    atelierStapel: 'Wische die Karte: nach rechts parken, nach links archivieren, nach oben kochen.',
    atelierAuswahl: 'Tippe auf „{name}“: Dort steht, was du gewischt hast.',
    atelierZurueck: 'Tippe noch einmal auf „{name}“, und die Auswahl schließt sich wieder.',
    atelierFilter: 'Tippe auf den Filter: Dort wechselst du die Liste und wählst Speisekategorien.',
    // Chefkoch & mehr (chefkoch.js)
    chefkochZeitleiste: 'Tippe auf „{name}“: Die Zeitleiste zeigt deine Rezepte und Menüs.',
    chefkochZu: 'Das ist deine Zeitleiste. Tippe wieder auf „{name}“, und sie schließt sich.',
    chefkochProfil: 'Tippe auf dein Profil: Dort stehen deine persönlichen Daten und Einstellungen.',
    // Menü oben rechts (menue.js): „Kurzbefehl installieren“, mit Bildschirmfotos der Einrichtung
    menueKurzbefehl: 'Mit „{name}“ schickst du Rezepte aus anderen Apps ins Kochbuch. Tippe darauf und sieh dir erst an, was dann kommt.',
    menueSeite: 'Zuerst öffnet sich diese Seite. Tippe dort auf „Kurzbefehl erhalten“.',
    menueSeiteBild: 'Bildschirmfoto: die Seite des Kurzbefehls „Rezept hinzufügen“ mit dem Knopf „Kurzbefehl erhalten“',
    menueApp: 'Dann öffnet sich die Kurzbefehle-App. Tippe dort auf „Kurzbefehl konfigurieren“.',
    menueAppBild: 'Bildschirmfoto: die Kurzbefehle-App mit dem Kurzbefehl „Rezept hinzufügen“ und dem Knopf „Kurzbefehl konfigurieren“',
    menueSchluessel: 'Der Kurzbefehl fragt nach deinem Schlüssel. Er ist dann schon kopiert: Füge ihn ein und tippe auf „Kurzbefehl hinzufügen“.',
    menueSchluesselBild: 'Bildschirmfoto: Der Kurzbefehl fragt nach dem Schlüssel, darunter der Knopf „Kurzbefehl hinzufügen“',
    menueInstallieren: 'Jetzt in echt: Tippe auf „{name}“. Dein Schlüssel wird kopiert, und die Seite von eben öffnet sich.',
    // Rezeptansicht (rezeptansicht.js), vor dem Kochen; die Knöpfe tragen Symbole, die sich einrichten lassen: Die Sätze nennen sie nicht
    rezeptFavorit: 'Tippe hier, und das Rezept gehört zu deinen Favoriten.',
    rezeptPortionen: 'Tippe auf + oder −, und alle Mengen rechnen sich um.',
    rezeptEinkauf: 'Tippe hier, und aus den Zutaten wird deine Einkaufsliste.',
    rezeptEinkaufZu: 'Hier entsteht die Einkaufsliste für dieses Rezept. Tippe auf das Kreuz, und das Fenster schließt sich wieder.',
    rezeptKochmodus: 'Tippe hier, und der Kochmodus führt dich Schritt für Schritt durch das Rezept.',
    // Rezeptansicht, nach dem Kochen (Folge `rezeptansicht-danach`)
    rezeptKochtagebuch: 'Tippe hier, und du hältst fest, wann du das Rezept gekocht hast.',
    rezeptKochtagebuchZu: 'Das Kochtagebuch zeigt, wann das Rezept gekocht wurde. Tippe auf das Kreuz, und es schließt sich wieder.',
    rezeptBewerten: 'Tippe hier, und du bewertest das Rezept.',
    rezeptBewertenZu: 'Hier vergibst du deine Bewertung. Tippe auf das Kreuz, und das Fenster schließt sich wieder.',
    rezeptTeilen: 'Hier gibst du das Rezept als Link weiter, auch an Leute ohne Konto. Tippe darauf, und es geht weiter.',
    rezeptTeilenEnde: 'Hier gibst du das Rezept als Link weiter, auch an Leute ohne Konto. Tippe darauf, und die Einführung ist zu Ende.',
    rezeptBearbeiten: 'Hier änderst du das Rezept. Tippe darauf, und die Einführung ist zu Ende.',
    rezeptEigeneVersion: 'Hier machst du aus dem Rezept deine eigene Version, das Original bleibt, wie es ist. Tippe darauf, und die Einführung ist zu Ende.',
    // Rezeptansicht, am eigenen Rezept, das noch nicht alle sehen (Folge `rezeptansicht-veroeffentlichen`)
    rezeptVeroeffentlichen: 'Dieses Rezept sehen noch nicht alle. Hier veröffentlichst du es, die App fragt vorher nach. Tippe darauf, und die Einführung ist zu Ende.',
  },
  en: {
    name: 'Introduction',
    fortschritt: 'Step {schritt} of {gesamt}',
    ueberspringen: 'Skip',
    weiter: 'Next',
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
    menueKurzbefehl: 'With “{name}” you send recipes from other apps to the cookbook. Tap it and first see what comes next.',
    menueSeite: 'First this page opens. Tap the blue button there.',
    menueSeiteBild: 'Screenshot: the page of the shortcut “Rezept hinzufügen” with a blue button to get the shortcut',
    menueApp: 'Then the Shortcuts app opens. Tap the blue button there.',
    menueAppBild: 'Screenshot: the Shortcuts app with the shortcut “Rezept hinzufügen” and a blue button to set it up',
    menueSchluessel: 'The shortcut asks for your key. It is already copied by then: paste it and tap the blue button.',
    menueSchluesselBild: 'Screenshot: the shortcut asks for the key, with a blue button below to add the shortcut',
    menueInstallieren: 'Now for real: tap “{name}”. Your key is copied and the page from before opens.',
    rezeptFavorit: 'Tap here and the recipe is one of your favourites.',
    rezeptPortionen: 'Tap + or − and all quantities are converted.',
    rezeptEinkauf: 'Tap here and the ingredients become your shopping list.',
    rezeptEinkaufZu: 'This is where the shopping list for this recipe is made. Tap the cross and the window closes again.',
    rezeptKochmodus: 'Tap here and cooking mode takes you through the recipe step by step.',
    rezeptKochtagebuch: 'Tap here and you record when you cooked the recipe.',
    rezeptKochtagebuchZu: 'The cooking diary shows when the recipe was cooked. Tap the cross and it closes again.',
    rezeptBewerten: 'Tap here and you rate the recipe.',
    rezeptBewertenZu: 'This is where you give your rating. Tap the cross and the window closes again.',
    rezeptTeilen: 'Here you pass the recipe on as a link, even to people without an account. Tap it and we move on.',
    rezeptTeilenEnde: 'Here you pass the recipe on as a link, even to people without an account. Tap it and the introduction is over.',
    rezeptBearbeiten: 'Here you change the recipe. Tap it and the introduction is over.',
    rezeptEigeneVersion: 'Here you turn the recipe into your own version; the original stays as it is. Tap it and the introduction is over.',
    rezeptVeroeffentlichen: 'Not everyone can see this recipe yet. Here you publish it; the app asks first. Tap it and the introduction is over.',
  },
  fr: {
    name: 'Introduction',
    fortschritt: 'Étape {schritt} sur {gesamt}',
    ueberspringen: 'Passer',
    weiter: 'Suivant',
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
    menueKurzbefehl: `Avec «${NBSP}{name}${NBSP}», tu envoies des recettes d’autres apps dans tes recettes. Touche-le et regarde d’abord ce qui suit.`,
    menueSeite: 'D’abord, cette page s’ouvre. Touches-y le bouton bleu.',
    menueSeiteBild: `Capture d’écran${NBSP}: la page du raccourci «${NBSP}Rezept hinzufügen${NBSP}» avec un bouton bleu pour l’obtenir`,
    menueApp: 'Ensuite, l’app Raccourcis s’ouvre. Touches-y le bouton bleu.',
    menueAppBild: `Capture d’écran${NBSP}: l’app Raccourcis avec le raccourci «${NBSP}Rezept hinzufügen${NBSP}» et un bouton bleu pour le configurer`,
    menueSchluessel: `Le raccourci demande ta clé. Elle est alors déjà copiée${NBSP}: colle-la et touche le bouton bleu.`,
    menueSchluesselBild: `Capture d’écran${NBSP}: le raccourci demande la clé, avec en dessous un bouton bleu pour l’ajouter`,
    menueInstallieren: `Et maintenant pour de vrai${NBSP}: touche «${NBSP}{name}${NBSP}». Ta clé est copiée et la page de tout à l’heure s’ouvre.`,
    rezeptFavorit: 'Touche ici, et la recette rejoint tes favoris.',
    rezeptPortionen: 'Touche + ou −, et toutes les quantités se recalculent.',
    rezeptEinkauf: 'Touche ici, et les ingrédients deviennent ta liste de courses.',
    rezeptEinkaufZu: 'C’est ici que naît la liste de courses de cette recette. Touche la croix, et la fenêtre se referme.',
    rezeptKochmodus: 'Touche ici, et le mode cuisine te guide pas à pas à travers la recette.',
    rezeptKochtagebuch: 'Touche ici, et tu enregistres quand tu as cuisiné la recette.',
    rezeptKochtagebuchZu: 'Le journal de cuisine montre quand la recette a été cuisinée. Touche la croix, et il se referme.',
    rezeptBewerten: 'Touche ici, et tu donnes une note à la recette.',
    rezeptBewertenZu: 'C’est ici que tu donnes ta note. Touche la croix, et la fenêtre se referme.',
    rezeptTeilen: 'Ici, tu transmets la recette par un lien, même à des personnes sans compte. Touche-le, et on continue.',
    rezeptTeilenEnde: 'Ici, tu transmets la recette par un lien, même à des personnes sans compte. Touche-le, et l’introduction est terminée.',
    rezeptBearbeiten: 'Ici, tu modifies la recette. Touche-le, et l’introduction est terminée.',
    rezeptEigeneVersion: `Ici, tu fais de la recette ta propre version${NBSP}; l’original reste tel quel. Touche-le, et l’introduction est terminée.`,
    rezeptVeroeffentlichen: `Tout le monde ne voit pas encore cette recette. Ici, tu la publies${NBSP}; l’app te demande d’abord confirmation. Touche-le, et l’introduction est terminée.`,
  },
};
