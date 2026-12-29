import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { parse } from 'yaml';

const workflow = parse(fs.readFileSync(
  path.resolve(__dirname, '../.github/workflows/deploy-firebase.yml'), 'utf8'
));
const deployScript = workflow.jobs.deploy.steps.find(
  (step) => step.name === 'Deploy (Hosting, Functions, Firestore & Storage Rules, Indexes)'
).run;
const iamReadFailure = 'Failed to get the IAM Policy on the Service projects/example/locations/us-central1/services/sharerecipe';
const readinessFailure = 'Could not create or update Cloud Run service recipeimportpage. Provisioning revision instances to receive traffic. Resource readiness deadline exceeded.';
const quotaFailure = "Error: Request to https://cloudbilling.googleapis.com/v1/projects/example/billingInfo had HTTP Error: 429, Quota exceeded for quota metric 'All requests' and limit 'All requests per minute'";
// Deploy-Lauf vom 04.12.2026 (Tech-Check B7): HTTP 500 bei einer einzigen Function, die CLI endet mit 2,
// bevor Hosting freigegeben ist – die übrigen Functions waren aber schon neu.
const cloudRunUpdateFailure = '⚠  functions: Request to https://cloudfunctions.googleapis.com/v2/projects/example/locations/us-central1/functions/sendGroupInvitationEmail?updateMask=name had HTTP Error: 500, Could not update Cloud Run service projects/example/locations/us-central1/services/sendgroupinvitationemail.';
// Antworten mit „exit0:“ geben den Rest aus (ein \n darin wird zum Zeilenumbruch) und enden mit Exit-Code 0.
// Deploy-Lauf 2130 (Tech-Check B7): Kontingent-Fehler, eine Function bleibt alt, Hosting ohne
// Freigabe, kein „Deploy complete!“ – und trotzdem Exit-Code 0.
const incompleteRun2130 = 'exit0:' + [
  '⚠  functions: Got "Quota Exceeded" error while trying to update projects/example/locations/us-central1/functions/scrapeInstagramReel. Waiting to retry...',
  '⚠  functions:  failed to update function projects/example/locations/us-central1/functions/scrapeInstagramReel',
  '✔  functions[importRecipeShortcut(us-central1)] Successful update operation.',
].join('\\n');

function runDeploy(responses) {
  return spawnSync('bash', ['-e', '-o', 'pipefail', '-c', `
    firebase() {
      echo "firebase invoked" >&2
      IFS= read -r response
      case "$response" in
        exit0:*)
          printf '%b\\n' "\${response#exit0:}"
          return 0
          ;;
      esac
      printf '%s\\n' "$response"
      if [ "$response" = "Deploy complete!" ]; then
        return 0
      fi
      echo "Unable to set the invoker for the IAM policy on the following functions:"
      echo "Error: There was an error deploying functions"
      return 2
    }
    sleep() { echo "sleep $1" >&2; }
    ${deployScript}
  `], { input: responses.join('\n') + '\n', encoding: 'utf8', timeout: 5000 });
}

describe('Firebase deploy workflow retries', () => {
  test('retries a Cloud Run IAM policy read failure and completes the deploy', () => {
    const result = runDeploy([iamReadFailure, 'Deploy complete!']);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Firebase deploy attempt 2/3');
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(2);
    expect(result.stderr).toContain('sleep 15');
  });

  test('retries a Cloud Run resource readiness deadline and completes the deploy', () => {
    const result = runDeploy([readinessFailure, 'Deploy complete!']);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Firebase deploy attempt 2/3');
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(2);
    expect(result.stderr).toContain('sleep 15');
  });

  test('retries a Cloud Billing API quota error and completes the deploy', () => {
    const result = runDeploy([quotaFailure, 'Deploy complete!']);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Firebase deploy attempt 2/3');
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(2);
    expect(result.stderr).toContain('sleep 10');
  });

  test('fails after three persistent IAM policy read failures', () => {
    const result = runDeploy(Array(3).fill(iamReadFailure));

    expect(result.status).toBe(2);
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(3);
    expect(result.stderr.match(/sleep 15/g)).toHaveLength(2);
  });

  test('does not retry an IAM policy write permission error', () => {
    const result = runDeploy(['Failed to set the IAM Policy on the Service: HTTP Error: 403, Permission denied']);

    expect(result.status).toBe(2);
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(1);
    expect(result.stderr).not.toContain('sleep');
  });

  test('completes a successful deploy without retrying', () => {
    const result = runDeploy(['Deploy complete!']);

    expect(result.status).toBe(0);
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(1);
    expect(result.stderr).not.toContain('sleep');
  });
});

describe('Firebase deploy workflow: Exit-Code 0 allein ist kein Erfolg (Tech-Check B7)', () => {
  test('wiederholt einen Lauf, der mit 0 endet, aber nicht fertig wird (Deploy-Lauf 2130)', () => {
    const result = runDeploy([incompleteRun2130, 'Deploy complete!']);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('did not complete');
    expect(result.stdout).toContain('Firebase deploy attempt 2/3');
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(2);
    expect(result.stderr).toContain('sleep 30');
  });

  test('wird rot, wenn der Deploy dreimal mit 0 endet, ohne fertig zu werden', () => {
    const result = runDeploy(Array(3).fill(incompleteRun2130));

    expect(result.status).toBe(1);
    expect(result.stdout).toContain('::error::Firebase deploy did not complete after 3 attempts');
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(3);
    expect(result.stderr.match(/sleep 30/g)).toHaveLength(2);
  });

  test('wiederholt auch, wenn trotz „Deploy complete!“ eine Function gescheitert ist', () => {
    const failedButComplete = 'exit0:⚠  functions:  failed to update function projects/example/locations/us-central1/functions/scrapeInstagramReel\\nDeploy complete!';
    const result = runDeploy([failedButComplete, 'Deploy complete!']);

    expect(result.status).toBe(0);
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(2);
  });

  test('wiederholt, wenn eine Function mit HTTP 500 scheitert und die CLI vor der Hosting-Freigabe abbricht', () => {
    const result = runDeploy([cloudRunUpdateFailure, 'Deploy complete!']);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Firebase deploy attempt 2/3');
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(2);
    expect(result.stderr).toContain('sleep 10');
  });

  test('wird nach drei HTTP-500-Fehlern rot', () => {
    const result = runDeploy(Array(3).fill(cloudRunUpdateFailure));

    expect(result.status).toBe(2);
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(3);
  });

  test('erkennt „Deploy complete!“ auch zwischen den Farbcodes der CLI', () => {
    const result = runDeploy(['exit0:\u001b[32m✔\u001b[39m \u001b[1m\u001b[4mDeploy complete!\u001b[24m\u001b[22m']);

    expect(result.status).toBe(0);
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(1);
    expect(result.stderr).not.toContain('sleep');
  });
});

describe('Firebase deploy workflow: Gescheitert ist nur, was gescheitert bleibt (Tech-Check B7)', () => {
  const gescheitert = (name) => [
    `⚠  functions: Got "Quota Exceeded" error while trying to update projects/example/locations/us-central1/functions/${name}. Waiting to retry...`,
    `\u001b[33m\u001b[1m⚠  functions:\u001b[22m\u001b[39m  failed to update function projects/example/locations/us-central1/functions/${name}`,
  ];
  const geschafft = (name) => `\u001b[32m\u001b[1m✔ \u001b[22m\u001b[39m \u001b[1m\u001b[32mfunctions[${name}(us-central1)]\u001b[39m\u001b[22m Successful update operation.`;
  const lauf = (...zeilen) => 'exit0:' + zeilen.flat().join('\\n');

  test('kein zweiter Durchlauf, wenn die CLI es selbst noch schafft (Deploy-Lauf 2349)', () => {
    const result = runDeploy([lauf(
      gescheitert('wichtelVerwalten'), gescheitert('importRecipeShortcut'), gescheitert('importRecipeShortcut'),
      geschafft('wichtelVerwalten'), geschafft('importRecipeShortcut'), 'Deploy complete!',
    )]);

    expect(result.status).toBe(0);
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(1);
    expect(result.stderr).not.toContain('sleep');
  });

  test('der Erfolg einer Function mit ähnlichem Namen zählt nicht, gemeldet wird die gescheiterte', () => {
    const result = runDeploy([
      lauf(gescheitert('scrapeInstagramReel'), geschafft('scrapeInstagramReelShortcut'), 'Deploy complete!'),
      'Deploy complete!',
    ]);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('a function failed: scrapeInstagramReel )');
    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(2);
  });

  test('es zählt, was zuletzt geschah', () => {
    const result = runDeploy([lauf(geschafft('a'), gescheitert('a'), 'Deploy complete!'), 'Deploy complete!']);

    expect(result.stdout.match(/firebase invoked/g)).toHaveLength(2);
  });
});

describe('Hinweis, wenn der Deploy ausbleibt (Tech-Check B7, B9)', () => {
  const { hinweis } = workflow.jobs;
  const [schritt] = hinweis.steps;

  // gh nachgestellt: schreibt jeden Aufruf in eine Zeile und nennt bei der Suche die Nummer des offenen Issues
  function runHinweis(ergebnis, offenesIssue = '', live = '') {
    const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', `
      gh() {
        echo "gh $*" | tr '\\n' ' ' >&2; echo >&2
        case "$*" in *state=open*) echo "${offenesIssue}" ;; esac
      }
      ${schritt.run}
    `], {
      encoding: 'utf8',
      timeout: 5000,
      env: {
        PATH: process.env.PATH, ERGEBNIS: ergebnis, LIVE: live, GITHUB_REPOSITORY: 'koch/buch', GITHUB_REPOSITORY_OWNER: 'koch',
        GITHUB_SERVER_URL: 'https://github.com', GITHUB_RUN_ID: '4711', VERSIONSLAUF: 'https://github.com/koch/buch/actions/runs/4710',
      },
    });
    expect(result.status).toBe(0);
    return result.stderr.trim().split('\n').slice(1); // ohne die Suche
  }

  test('läuft auch, wenn der Deploy gar nicht beginnt, und entscheidet nie über ihn', () => {
    expect(hinweis.needs).toBe('deploy');
    expect(hinweis.if).toBe('always()');
    expect(schritt['continue-on-error']).toBe(true);
    expect(schritt.env.ERGEBNIS).toBe('${{ needs.deploy.result }}');
  });

  test('nur er darf Issues schreiben, nicht der Deploy', () => {
    expect(workflow.permissions).toEqual({ contents: 'read' });
    expect(workflow.jobs.deploy.permissions).toBeUndefined();
    expect(hinweis.permissions).toEqual({ issues: 'write' });
  });

  // „cancelled“ ist auch ein Deploy, den die Zeitgrenze beendet hat
  test.each(['failure', 'cancelled'])('%s: öffnet ein Issue und weist es dem Eigentümer zu', (ergebnis) => {
    const aufrufe = runHinweis(ergebnis);

    expect(aufrufe).toHaveLength(1);
    expect(aufrufe[0]).toMatch(/^gh api repos\/koch\/buch\/issues -f title=Deploy fehlgeschlagen /);
    expect(aufrufe[0]).toContain('https://github.com/koch/buch/actions/runs/4711');
    expect(aufrufe[0]).toContain('assignees[]=koch');
  });

  test('ohne Version Bump kein Deploy: nennt den Lauf, der hängen blieb', () => {
    const aufrufe = runHinweis('skipped');

    expect(aufrufe).toHaveLength(1);
    expect(aufrufe[0]).toMatch(/^gh api repos\/koch\/buch\/issues -f title=Deploy fehlgeschlagen /);
    expect(aufrufe[0]).toContain('https://github.com/koch/buch/actions/runs/4710');
  });

  test('live, aber die App startet nicht: nennt den Weg zurück (Tech-Check B10)', () => {
    expect(schritt.env.LIVE).toBe('${{ needs.deploy.outputs.live }}');
    expect(workflow.jobs.deploy.outputs).toEqual({ live: '${{ steps.live.outcome }}' });
    const [aufruf] = runHinweis('failure', '', 'failure');

    expect(aufruf).toMatch(/startet auf https:\/\/broubook\.web\.app nicht: https:\/\/github\.com\/koch\/buch\/actions\/runs\/4711/);
    expect(aufruf).toContain('Rollback');
    expect(aufruf).toContain('ganz schließen');
    expect(runHinweis('failure', '', 'success')[0]).not.toContain('Rollback');
  });

  test('weiter rot: kommentiert das offene Issue, statt ein zweites zu öffnen', () => {
    const aufrufe = runHinweis('failure', '12');

    expect(aufrufe).toHaveLength(1);
    expect(aufrufe[0]).toMatch(/^gh api repos\/koch\/buch\/issues\/12\/comments /);
  });

  test('wieder grün: schließt das offene Issue; ohne eines geschieht nichts', () => {
    const aufrufe = runHinweis('success', '12');

    expect(aufrufe[0]).toMatch(/issues\/12\/comments -f body=Wieder grün/);
    expect(aufrufe[1]).toMatch(/^gh api -X PATCH repos\/koch\/buch\/issues\/12 -f state=closed/);
    expect(runHinweis('success')).toEqual([]);
  });
});

describe('Startprobe (Tech-Check B10)', () => {
  const befehle = (job) => job.steps.map(({ name, run = '' }) => (run.startsWith('node scripts/startProbe.js') ? run : name));

  test('im Deploy zweimal: bevor etwas live geht, und danach auf der echten Adresse', () => {
    const schritte = befehle(workflow.jobs.deploy);
    const stelle = (name) => schritte.indexOf(name);
    const deploy = stelle('Deploy (Hosting, Functions, Firestore & Storage Rules, Indexes)');

    // Sie nimmt puppeteer-core aus functions/
    expect(stelle('Install Functions dependencies')).toBeGreaterThan(stelle('Build'));
    expect(stelle('node scripts/startProbe.js')).toBeGreaterThan(stelle('Install Functions dependencies'));
    expect(stelle('node scripts/startProbe.js')).toBeLessThan(deploy);
    expect(stelle('node scripts/startProbe.js https://broubook.web.app/')).toBeGreaterThan(deploy);
    expect(workflow.jobs.deploy.steps.find(({ id }) => id === 'live').run).toBe('node scripts/startProbe.js https://broubook.web.app/');
  });

  test('in der CI mit jedem Pull Request, mit Platzhaltern statt der echten Konfiguration', () => {
    const { test: job } = parse(fs.readFileSync(path.resolve(__dirname, '../.github/workflows/ci.yml'), 'utf8')).jobs;
    const schritte = befehle(job);

    expect(schritte.indexOf('node scripts/startProbe.js')).toBeGreaterThan(schritte.indexOf('Install functions dependencies'));
    expect(schritte.indexOf('Install functions dependencies')).toBeGreaterThan(schritte.indexOf('Build'));
    expect(job.steps.find(({ name }) => name === 'Build').env).toHaveProperty('REACT_APP_FIREBASE_API_KEY', 'platzhalter');
  });
});

describe('Version Bump (Tech-Check B9)', () => {
  test('hängt das Auschecken, gibt es einen zweiten Versuch, und die Zeit reicht für beide', () => {
    const job = parse(fs.readFileSync(path.resolve(__dirname, '../.github/workflows/version-bump.yml'), 'utf8')).jobs['bump-version'];
    const [erster, zweiter] = job.steps;

    expect(erster).toMatchObject({ id: 'checkout', 'timeout-minutes': 2, 'continue-on-error': true });
    expect(zweiter).toMatchObject({ uses: erster.uses, with: erster.with, if: "steps.checkout.outcome != 'success'" });
    expect(job['timeout-minutes']).toBeGreaterThanOrEqual(10);
  });
});

describe('Firebase deploy workflow targets', () => {
  // Regeländerungen in storage.rules müssen mit dem Client live gehen (Tech-Check S25).
  it('deployt Hosting, Functions, Firestore- und Storage-Regeln gemeinsam', () => {
    const only = deployScript.match(/firebase deploy --only (\S+)/)[1].split(',');
    expect(only).toEqual(expect.arrayContaining(['hosting', 'functions', 'firestore:rules', 'storage']));
  });
});
