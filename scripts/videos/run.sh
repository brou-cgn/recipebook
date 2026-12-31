#!/usr/bin/env bash
# Videos der App gegen lokale Firebase-Emulatoren (docs/setup/videos.md).
# Lädt die echten Icons und Logos der App (scripts/ladeIcons.js), startet Auth-, Firestore- und Storage-Emulator, legt
# die Testdaten der Sichtprüfung an (scripts/screenshots/seed.js), macht daraus Demo-Daten mit Fotos und diesen Icons
# (demoDaten.js), dreht die Videos (dreh.js) und fährt alles wieder herunter.
#
# Aufruf aus dem Repo: scripts/videos/run.sh [name ...] [--ohne-probe]
#                      scripts/videos/run.sh [name ...] --nur-schnitt    letzte Aufnahme neu schneiden, ohne App
# Ohne Namen entstehen alle Drehbücher aus scripts/videos/filme/. Ausgabe: videos-out/ (steht in .gitignore).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
if [ ! -x "$ROOT/rules-tests/node_modules/.bin/firebase" ]; then
  echo "firebase-tools fehlt: einmal (cd rules-tests && npm ci) ausführen" >&2
  exit 1
fi
command -v ffmpeg >/dev/null || { echo "ffmpeg fehlt (docs/setup/videos.md, Voraussetzungen)" >&2; exit 1; }
# Nur neu schneiden: Das braucht weder Emulatoren noch App noch Netz
for a in "$@"; do
  if [ "$a" = "--nur-schnitt" ]; then cd "$ROOT" && exec node scripts/videos/dreh.js "$@"; fi
done
# Hinter einem Proxy (Claude-Cloud-Session) erreicht Node das Netz nur, wenn es ihn benutzt
PROXY=""
if [ -n "${HTTPS_PROXY:-${https_proxy:-}}" ]; then PROXY="NODE_USE_ENV_PROXY=1"; fi
NODE="${PROXY:+$PROXY }node"
# Die echten Icons und Logos (AGENTS.md: keine Platzhalter). Scheitert das Laden, gilt der zuletzt geladene Stand;
# gibt es keinen, wird nicht aufgenommen
if ! (cd "$ROOT" && env $PROXY node scripts/ladeIcons.js); then
  if [ -f "$ROOT/icons-out/bestand.json" ]; then
    echo "Icons nicht neu geladen. Es gilt der Stand vom $(date -r "$ROOT/icons-out/bestand.json" '+%d.%m.%Y, %H:%M Uhr')." >&2
  else
    echo "Ohne die echten Icons wird nicht aufgenommen (AGENTS.md). Das Laden braucht Zugang zu firestore.googleapis.com." >&2
    exit 1
  fi
fi
ARGS=""
for a in "$@"; do ARGS="$ARGS $(printf '%q' "$a")"; done
cd "$ROOT/rules-tests"
exec npx firebase emulators:exec --config ../firebase.json --only auth,firestore,storage --project demo-recipebook \
  "cd \"$ROOT\" && node scripts/screenshots/seed.js && $NODE scripts/videos/demoDaten.js && $NODE scripts/videos/dreh.js$ARGS"
