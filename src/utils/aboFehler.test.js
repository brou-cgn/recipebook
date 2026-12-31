import fs from 'fs';
import path from 'path';
import { parse } from '@babel/parser';
import { auth } from '../firebase';
import { aboFehler } from './aboFehler';
import { melde } from './fehlerMeldung';

jest.mock('../firebase', () => ({ auth: { currentUser: null } }));
jest.mock('./fehlerMeldung', () => ({ melde: jest.fn() }));

const abgelehnt = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });

test('meldet ein abgelehntes Abo mit Sammlung und Grund und ruft dann, was die Ansicht tut', () => {
  auth.currentUser = { uid: 'u1', isAnonymous: false };
  const beiFehler = jest.fn();
  aboFehler('recipes', beiFehler)(abgelehnt);
  expect(melde).toHaveBeenCalledWith('zugriff', abgelehnt, 'recipes: permission-denied');
  expect(beiFehler).toHaveBeenCalledWith(abgelehnt);
  aboFehler('vorrat')(abgelehnt);
  expect(melde).toHaveBeenCalledTimes(2);
});

test.each([['beim Abmelden', null], ['bei einem Gast', { uid: 'g1', isAnonymous: true }]])('%s ist eine Ablehnung kein Fehler: keine Meldung', (_, wer) => {
  auth.currentUser = wer;
  const beiFehler = jest.fn();
  aboFehler('recipes', beiFehler)(abgelehnt);
  expect(melde).not.toHaveBeenCalled();
  expect(beiFehler).toHaveBeenCalledWith(abgelehnt);
});

// Ein Abo, das scheitert, hinterlässt meist eine leere Liste. Ohne aboFehler erfährt davon niemand (AGENTS.md, „Fehler auf den Geräten“).
describe('jedes Live-Abo der App meldet, wenn es scheitert', () => {
  // Diese versuchen es selbst wieder und melden erst, wenn auch das nicht hilft (subscribeWithRetry)
  const EIGENE_BEHANDLUNG = ['utils/eventsFirestore.js'];
  const SRC = path.join(__dirname, '..');

  const dateien = (ordner) => fs.readdirSync(ordner, { withFileTypes: true }).flatMap((eintrag) => {
    const voll = path.join(ordner, eintrag.name);
    if (eintrag.isDirectory()) return dateien(voll);
    return /(?<!\.test)\.js$/.test(eintrag.name) ? [voll] : [];
  });

  const ruft = (knoten, name) => knoten?.type === 'CallExpression' && knoten.callee.name === name;
  function sammle(knoten, treffer) {
    if (!knoten || typeof knoten !== 'object') return treffer;
    if (ruft(knoten, 'onSnapshot')) treffer.push(knoten);
    Object.values(knoten).forEach((wert) => (Array.isArray(wert) ? wert : [wert]).forEach((teil) => teil?.type && sammle(teil, treffer)));
    return treffer;
  }

  const abos = dateien(SRC).flatMap((datei) => {
    const code = fs.readFileSync(datei, 'utf8');
    if (!code.includes('onSnapshot(')) return [];
    return sammle(parse(code, { sourceType: 'module', plugins: ['jsx'] }).program, [])
      .map((abo) => ({ datei: path.relative(SRC, datei), zeile: abo.loc.start.line, letztes: abo.arguments.at(-1) }));
  });

  test('onSnapshot endet mit aboFehler(…)', () => {
    expect(abos.length).toBeGreaterThan(20);
    const ohne = abos.filter(({ datei, letztes }) => !EIGENE_BEHANDLUNG.includes(datei) && !ruft(letztes, 'aboFehler'));
    expect(ohne.map(({ datei, zeile }) => `${datei}:${zeile}`)).toEqual([]);
  });
});
