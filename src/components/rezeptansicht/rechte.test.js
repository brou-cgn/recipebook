import rechteAm from './rechte';

jest.mock('../../firebase', () => ({ db: {} }));

const kann = { onEdit: () => {}, onCreateVersion: () => {}, onDelete: () => {}, onPublish: () => {}, publicGroupId: 'alle' };
const gemeinsam = { id: 'r1', authorId: 'anna', groupId: 'alle' };
const eigenes = { ...gemeinsam, groupId: 'annas-liste' };
const darf = (recipe, currentUser, ansicht = kann) => Object.entries(rechteAm(recipe, { currentUser, ...ansicht }))
  .filter(([, gilt]) => gilt).map(([recht]) => recht);

test('Autorin an einem Rezept in der gemeinsamen Liste und an einem nur in ihrer', () => {
  const anna = { id: 'anna', role: 'edit' };
  expect(darf(gemeinsam, anna)).toEqual(['oeffentlich', 'freigeben', 'bearbeiten', 'versionDurchHalten']);
  expect(darf(eigenes, anna)).toEqual(['freigeben', 'bearbeiten', 'versionDurchHalten', 'loeschen', 'veroeffentlichen']);
});

test('andere legen eine eigene Version und einen Freigabe-Link an, wer nur liest, nichts', () => {
  expect(darf(gemeinsam, { id: 'ben', role: 'edit' })).toEqual(['oeffentlich', 'freigeben', 'eigeneVersion']);
  expect(darf(gemeinsam, { id: 'cem', role: 'read' })).toEqual(['oeffentlich']);
  expect(darf(gemeinsam, undefined)).toEqual(['oeffentlich']);
});

test('Moderation sieht den Index, Admins dürfen alles', () => {
  expect(darf(gemeinsam, { id: 'mia', role: 'moderator' })).toEqual(['oeffentlich', 'freigeben', 'eigeneVersion', 'index']);
  expect(darf(eigenes, { id: 'ada', role: 'admin' }))
    .toEqual(['freigeben', 'bearbeiten', 'versionDurchHalten', 'loeschen', 'veroeffentlichen', 'vorschaubild', 'index']);
});

test('über einen Freigabe-Link geöffnet, gibt es nichts zu bearbeiten', () => {
  const geteilt = { isSharedView: true };
  expect(darf(eigenes, { id: 'anna', role: 'moderator' }, geteilt)).toEqual(['freigeben']);
  expect(darf(gemeinsam, { id: 'ben', role: 'edit' }, geteilt)).toEqual(['freigeben']);
  expect(darf(gemeinsam, undefined, geteilt)).toEqual([]);
});
