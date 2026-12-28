jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  collection: (db, ...segmente) => ({ path: segmente.join('/') }),
  deleteDoc: jest.fn(),
  doc: (basis, ...segmente) => ({ path: segmente.length ? segmente.join('/') : `${basis.path}/neu` }),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  limit: (anzahl) => ({ limit: anzahl }),
  onSnapshot: jest.fn(),
  orderBy: (feld, richtung) => ({ orderBy: [feld, richtung] }),
  query: (sammlung, ...bedingungen) => ({ ...sammlung, bedingungen }),
  serverTimestamp: () => 'jetzt',
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
}));

import fs from 'fs';
import path from 'path';
import { getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import {
  DEFAULT_AI_RECIPE_PROMPT, getAIRecipePrompt, getAIRecipePromptHistory, resetAIRecipePrompt, saveAIRecipePrompt,
} from './aiRecipePromptFirestore';
import { clearSettingsCache } from './settingsFirestore';

let gespeichert;
beforeEach(() => {
  localStorage.clear();
  clearSettingsCache();
  gespeichert = {};
  getDoc.mockImplementation(async () => ({ exists: () => true, data: () => gespeichert }));
  updateDoc.mockImplementation(async (ref, daten) => { gespeichert = { ...gespeichert, ...daten }; });
  setDoc.mockResolvedValue();
});

describe('die Anweisung', () => {
  test('ohne gespeicherte gilt der Standard, eine gespeicherte bleibt unverändert (ersetzen darf sie nur der Server)', async () => {
    expect(await getAIRecipePrompt()).toBe(DEFAULT_AI_RECIPE_PROMPT);
    clearSettingsCache();
    gespeichert = { aiRecipePrompt: 'Eigene Fassung ohne Platzhalter' };
    expect(await getAIRecipePrompt()).toBe('Eigene Fassung ohne Platzhalter');
    expect(updateDoc).not.toHaveBeenCalled();
  });

  // Der Server importiert mit seiner Fassung, die Einstellungen zeigen und speichern diese hier
  test('der Standard ist derselbe wie in den Cloud Functions', () => {
    const lies = (datei) => {
      const quelle = fs.readFileSync(path.join(__dirname, datei), 'utf8');
      const [stil, schnitt, prompt] = ['RECIPE_STEP_STYLE_RULE', 'RECIPE_STEP_BOUNDARY_RULE', 'DEFAULT_AI_RECIPE_PROMPT']
        .map((name) => quelle.match(new RegExp(`const ${name} = \`([^\`]*)\``))[1]);
      return prompt.replace('${RECIPE_STEP_STYLE_RULE}', stil).replace('${RECIPE_STEP_BOUNDARY_RULE}', schnitt);
    };
    expect(lies('aiRecipePromptFirestore.js')).toBe(DEFAULT_AI_RECIPE_PROMPT);
    expect(lies('../../functions/shared/gemini.js')).toBe(DEFAULT_AI_RECIPE_PROMPT);
  });
});

describe('Verlauf', () => {
  test('beim Speichern wandert die bisherige Fassung hinein, mit Datum und wer sie ersetzt hat', async () => {
    gespeichert = { aiRecipePrompt: 'Alte Fassung' };
    await saveAIRecipePrompt('Neue Fassung', 'admin-1');
    expect(setDoc).toHaveBeenCalledWith(
      { path: 'settings/app/aiPromptHistory/neu' },
      { prompt: 'Alte Fassung', archivedAt: 'jetzt', archivedBy: 'admin-1' },
    );
    expect(updateDoc).toHaveBeenCalledWith({ path: 'settings/app' }, { aiRecipePrompt: 'Neue Fassung' });
  });

  test('ohne bisherige oder mit derselben Fassung entsteht kein Eintrag', async () => {
    await saveAIRecipePrompt('Erste Fassung', 'admin-1');
    await saveAIRecipePrompt('Erste Fassung', 'admin-1');
    expect(setDoc).not.toHaveBeenCalled();
    expect(gespeichert.aiRecipePrompt).toBe('Erste Fassung');
  });

  test('Zurücksetzen hebt die ersetzte Fassung ebenso auf', async () => {
    gespeichert = { aiRecipePrompt: 'Angepasst' };
    expect(await resetAIRecipePrompt('admin-2')).toBe(DEFAULT_AI_RECIPE_PROMPT);
    expect(setDoc.mock.calls[0][1]).toMatchObject({ prompt: 'Angepasst', archivedBy: 'admin-2' });
    expect(await getAIRecipePrompt()).toBe(DEFAULT_AI_RECIPE_PROMPT);
  });

  test('gelesen werden nur die jüngsten Fassungen', async () => {
    getDocs.mockResolvedValue({ docs: [{ id: 'b', data: () => ({ prompt: 'v2', archivedAt: 'gestern' }) }] });
    expect(await getAIRecipePromptHistory(2)).toEqual([{ id: 'b', prompt: 'v2', archivedAt: 'gestern', archivedBy: null }]);
    expect(getDocs.mock.calls[0][0]).toMatchObject({
      path: 'settings/app/aiPromptHistory', bedingungen: [{ orderBy: ['archivedAt', 'desc'] }, { limit: 2 }],
    });
  });

  test('lässt er sich nicht lesen, bleibt er leer', async () => {
    const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
    getDocs.mockRejectedValue(new Error('permission-denied'));
    expect(await getAIRecipePromptHistory()).toEqual([]);
    meldung.mockRestore();
  });
});
