import { getDefaultButtonIconGroups, mergeButtonIconRowDefs, reconcileButtonIconGroups } from './buttonIconRows';

const NEU = ['menueAblauf', 'menueUhrzeiten'];
const keys = (group) => group.rowKeys.map((r) => r.key);
const gruppe = (groups, id) => groups.find((g) => g.id === id);
const alleKeys = (groups) => groups.flatMap(keys);

/** Gespeicherte Gruppen aus der Zeit, bevor es `fehlend` gab */
const gespeichert = (fehlend = NEU) => getDefaultButtonIconGroups().groups
  .map((g) => ({ ...g, rowKeys: g.rowKeys.filter((r) => !fehlend.includes(r.key)) }));

describe('reconcileButtonIconGroups: neue Icons in gespeicherten Gruppen', () => {
  test('neue Zeilen stehen in ihrer Gruppe, hinter ihrer Vorgängerin, nicht unter „Sonstiges“', () => {
    const groups = reconcileButtonIconGroups(gespeichert(), []);
    expect(keys(gruppe(groups, 'g-tagesmenu')).slice(0, 4)).toEqual(['menuFavoritesButton', 'menueAblauf', 'menueUhrzeiten', 'privateBadge']);
    expect(gruppe(groups, 'g-sonstiges')).toBeUndefined();
    expect(gruppe(groups, 'g-tagesmenu').rowKeys[1].label).toBe('Menü: Ablauf planen/ansehen');
  });

  test('Name und Reihenfolge, die der Admin gewählt hat, bleiben', () => {
    const vorher = gespeichert().map((g) => (g.id === 'g-tagesmenu' ? { ...g, name: 'Festtafel', rowKeys: [...g.rowKeys].reverse() } : g)).reverse();
    const nachher = reconcileButtonIconGroups(vorher, []);
    expect(nachher.map((g) => [g.id, g.name])).toEqual(vorher.map((g) => [g.id, g.name]));
    expect(alleKeys(nachher).filter((k) => !NEU.includes(k))).toEqual(alleKeys(vorher));
    expect(keys(gruppe(nachher, 'g-tagesmenu')).slice(-3)).toEqual(['menuFavoritesButton', ...NEU]);
  });

  test('ist die Gruppe aufgelöst, stehen sie dort, wo ihre Nachbarn jetzt stehen', () => {
    const alt = gespeichert();
    const vorher = alt.filter((g) => g.id !== 'g-tagesmenu')
      .map((g) => (g.id === 'g-allgemein' ? { ...g, rowKeys: [...g.rowKeys, ...gruppe(alt, 'g-tagesmenu').rowKeys] } : g));
    const allgemein = keys(gruppe(reconcileButtonIconGroups(vorher, []), 'g-allgemein'));
    expect(allgemein.slice(allgemein.indexOf('menuFavoritesButton'), allgemein.indexOf('privateBadge'))).toEqual(['menuFavoritesButton', ...NEU]);
  });

  test('fehlen Gruppe und Nachbarn, bleibt „Sonstiges“, auch ein schon vorhandenes', () => {
    const ohne = gespeichert().filter((g) => g.id !== 'g-timer');
    const neu = reconcileButtonIconGroups(ohne, []);
    expect(keys(gruppe(neu, 'g-sonstiges'))).toEqual(['timerStart', 'timerStop']);
    const vorhanden = [...ohne, { id: 'g-sonstiges', name: 'Rest', rowKeys: [{ key: 'eigene', label: 'Eigene' }] }];
    expect(gruppe(reconcileButtonIconGroups(vorhanden, []), 'g-sonstiges')).toMatchObject({ name: 'Rest', rowKeys: [{ key: 'eigene' }, { key: 'timerStart' }, { key: 'timerStop' }] });
  });

  test('ausgeblendete und verschobene Zeilen bleiben, wie sie sind; fehlt nichts, ändert sich nichts', () => {
    const mitAusgeblendeter = reconcileButtonIconGroups(gespeichert(), ['menueAblauf']);
    expect(alleKeys(mitAusgeblendeter)).not.toContain('menueAblauf');
    const verschoben = gespeichert().map((g) => (g.id === 'g-timer' ? { ...g, rowKeys: [...g.rowKeys, ...NEU.map((key) => ({ key, label: key }))] } : g));
    expect(reconcileButtonIconGroups(verschoben, [])).toBe(verschoben);
  });

  test('keine Zeile fehlt oder steht doppelt, auch wenn alle neu sind', () => {
    const alle = mergeButtonIconRowDefs().map((r) => r.key);
    const groups = reconcileButtonIconGroups(gespeichert(alle), []);
    expect(groups).toEqual(getDefaultButtonIconGroups().groups);
    expect([...alleKeys(groups)].sort()).toEqual([...alle].sort());
  });
});
