# Zugriff

Stand: 31.12.2026. Anmelden, App installieren und Hilfe, wenn etwas nicht geht. Wie man mit der App kocht und Rezepte
anlegt, steht in der App unter „Kochschule“.

Die App läuft unter **<https://broubook.web.app>**. Sie braucht iOS oder iPadOS 16.4, Chrome oder Edge 111 oder Firefox 121,
jeweils oder neuer.

## Anmelden

- **Mit Konto:** E-Mail-Adresse und Passwort eingeben, „Anmelden“.
- **Neu dabei:** „Jetzt registrieren“. Das Passwort braucht mindestens 12 Zeichen, darunter eine Zahl oder ein Sonderzeichen.
  Danach meldest du dich damit an, das macht die App nicht von selbst. Ein neues Konto hat die Rolle „Lesen“; soll es mehr
  dürfen, wende dich an einen Admin.
- **Nur schauen:** „Als Gast anmelden“ zeigt die öffentlichen Rezepte, ohne Konto.
- **Passwort vergessen:** „Passwort vergessen?“ unter dem Passwortfeld schickt dir einen Link. Sieh auch im Spam-Ordner nach.
- **Passwort ändern:** unter „Chefkoch“, in deinen persönlichen Daten.

## Rollen

| Rolle | Was sie darf |
|---|---|
| Gast | öffentliche Rezepte ansehen |
| Lesen | Rezepte ansehen, keine anlegen |
| Kommentieren | wie „Lesen“; Kommentare gibt es noch nicht |
| Bearbeiten | Rezepte anlegen, eigene ändern, von fremden eine eigene Version erstellen. Eigene löschen, solange sie nicht in der öffentlichen Liste stehen |
| Moderator | dazu Listen und Kategorien, Saisonmatrix, Nährwerte und Getränkegewichtung pflegen |
| Administrator | alles, auch fremde Rezepte ändern und löschen und Konten verwalten |

Einzelne Funktionen wie Fotoscan oder Webimport schalten Admins je Rolle frei.

## App installieren

Installiert startet sie mit eigenem Symbol und ohne Adressleiste. Die Namen der Menüpunkte wechseln je nach Version des
Browsers etwas.

- **iPhone und iPad:** in Safari öffnen, „Teilen“, „Zum Home-Bildschirm“. Mitteilungen gibt es auf iPhone und iPad nur so.
- **Android:** in Chrome öffnen, Menü mit den drei Punkten, „App installieren“ oder „Zum Startbildschirm hinzufügen“.
- **Computer:** in Chrome oder Edge das Installieren-Symbol in der Adressleiste.

Mitteilungen schaltest du danach unter „Chefkoch“ in deinen persönlichen Daten ein.

## Ohne Internet

Was die App schon geladen hat, bleibt auf dem Gerät: Rezepte und Listen, dazu die zuletzt gesehenen Rezeptbilder bis zu
30 Tage. Änderungen gehen raus, sobald wieder Internet da ist. Beim Abmelden löscht die App diese Kopie. Für den ersten
Start, das Registrieren, Importe und alles mit KI brauchst du Internet.

## Wenn etwas nicht geht

**Die Seite bleibt weiß.** Prüfe zuerst, ob du Internet hast und ob dein Browser neu genug ist (oben). Dann die App ganz
schließen und neu öffnen, im Browser jeden Tab mit ihr. Neu laden allein reicht nicht immer, weil das Gerät die alte Version
behält. Hilft das nicht, sag einem Admin Bescheid.

**Du kannst kein Rezept anlegen.** Fehlt „Rezept hinzufügen“, hast du die Rolle „Lesen“ oder „Kommentieren“ oder bist als Gast
da. Ein Admin kann die Rolle ändern.

**Rezepte fehlen.** Ist im Kochbuch ein Filter oder eine Suche aktiv? Rezepte aus privaten Listen zeigt die App nur deren
Mitgliedern und Admins, Entwürfe nur dem Autor und Admins, Gästen nur öffentliche Rezepte.

**Die App meldet beim Anmelden oder Registrieren einen Fehler:**

| Meldung | Was hilft |
|---|---|
| „Ungültige E-Mail oder Passwort.“ | Schreibweise prüfen, sonst „Passwort vergessen?“ |
| „Zu viele fehlgeschlagene Anmeldeversuche.“ | Etwas warten oder das Passwort zurücksetzen |
| „Benutzerprofil nicht gefunden.“ | Zu diesem Login fehlt das Profil. Sag einem Admin Bescheid |
| „Diese E-Mail-Adresse ist bereits registriert.“ | Es gibt schon ein Konto: anmelden oder „Passwort vergessen?“ |
| „Dieses Passwort wird zu häufig verwendet.“ | Ein anderes wählen, es steht auf einer Liste bekannter Passwörter |
| „Zu viele Registrierungsversuche.“ | In einer Stunde noch einmal versuchen |

## Für Admins

Konten verwaltest du im Menü unter Verwaltung, „Einstellungen“, „Benutzerverwaltung“. Je Konto gibt es vier Knöpfe:

- **Name** ändert Vor- und Nachname.
- **Rolle** ändert die Berechtigung.
- **Passwort** setzt ein vorläufiges Passwort. Beim nächsten Anmelden verlangt die App ein neues.
- **Löschen** entfernt den Login und alles Private endgültig. Öffentliche Rezepte und Menüs, Bewertungen und eigene Getränke
  bleiben, ohne den Namen. Was genau verschwindet, steht im Dialog.

Dich selbst kannst du nicht löschen, und ein Admin muss immer übrig bleiben. In der Tabelle „Funktionen nach Berechtigung“
legst du fest, welche Rolle welche Funktion hat.

Startet die App bei niemandem, liegt es meist am letzten Deploy: [Wenn ein Deploy rot wird oder
ausbleibt](../setup/deployment.md#wenn-ein-deploy-rot-wird-oder-ausbleibt) und
[Rollback](../setup/deployment.md#rollback). Wer was lesen und schreiben darf, steht in
[Zugriffsregeln](../architecture/security.md).
