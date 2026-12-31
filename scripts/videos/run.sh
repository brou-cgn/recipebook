#!/usr/bin/env bash
# Videos der App gegen lokale Firebase-Emulatoren (docs/setup/videos.md).
# Startet Auth-, Firestore- und Storage-Emulator, legt die Testdaten der Sichtprüfung an (scripts/screenshots/seed.js),
# macht daraus Demo-Daten mit Fotos (demoDaten.js), dreht die Videos (dreh.js) und fährt alles wieder herunter.
#
# Aufruf aus dem Repo: scripts/videos/run.sh [name ...] [--ohne-ton] [--ohne-probe]
#                      scripts/videos/run.sh [name ...] --nur-schnitt    letzte Aufnahme neu schneiden, ohne App
# Ohne Namen entstehen alle Drehbücher aus scripts/videos/filme/. Ausgabe: videos-out/ (steht in .gitignore).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
if [ ! -x "$ROOT/rules-tests/node_modules/.bin/firebase" ]; then
  echo "firebase-tools fehlt: einmal (cd rules-tests && npm ci) ausführen" >&2
  exit 1
fi
for programm in ffmpeg ffprobe; do
  command -v "$programm" >/dev/null || { echo "$programm fehlt (docs/setup/videos.md, Voraussetzungen)" >&2; exit 1; }
done
# Nur neu schneiden: Das braucht weder Emulatoren noch App noch Netz
for a in "$@"; do
  if [ "$a" = "--nur-schnitt" ]; then cd "$ROOT" && exec node scripts/videos/dreh.js "$@"; fi
done
# Hinter einem Proxy (Claude-Cloud-Session) erreicht Node die Gemini-Schnittstelle nur, wenn es ihn benutzt
NODE="node"
if [ -n "${HTTPS_PROXY:-${https_proxy:-}}" ]; then NODE="NODE_USE_ENV_PROXY=1 node"; fi
ARGS=""
for a in "$@"; do ARGS="$ARGS $(printf '%q' "$a")"; done
cd "$ROOT/rules-tests"
exec npx firebase emulators:exec --config ../firebase.json --only auth,firestore,storage --project demo-recipebook \
  "cd \"$ROOT\" && node scripts/screenshots/seed.js && $NODE scripts/videos/demoDaten.js && $NODE scripts/videos/dreh.js$ARGS"
