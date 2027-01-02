import React from 'react';
import { render, screen } from '@testing-library/react';
import { useGemeldet, useMelde, useMeldeEinkaufsliste } from './gemeldet';

/** Was app/Hauptapp.js erfährt */
function Stand({ seite }) {
  return <output data-testid={seite}>{String(useGemeldet(seite))}</output>;
}
function Seite({ name, stehtDa }) {
  useMelde(name, stehtDa);
  return null;
}
function Einkaufsliste({ stehtDa }) {
  useMeldeEinkaufsliste(stehtDa);
  return null;
}
const gemeldet = (seite) => screen.getByTestId(seite).textContent === 'true';
const STAENDE = <><Stand seite="tagesmenue" /><Stand seite="einkaufsliste" /></>;

afterEach(() => { document.body.innerHTML = ''; });

test('eine Seite ist gemeldet, solange sie dasteht; jede für sich', () => {
  const { rerender } = render(<>{STAENDE}<Seite name="tagesmenue" stehtDa={false} /></>);
  expect(gemeldet('tagesmenue')).toBe(false);

  rerender(<>{STAENDE}<Seite name="tagesmenue" stehtDa /></>);
  expect(gemeldet('tagesmenue')).toBe(true);
  expect(gemeldet('einkaufsliste')).toBe(false);

  rerender(<>{STAENDE}<Seite name="tagesmenue" stehtDa={false} /></>);
  expect(gemeldet('tagesmenue')).toBe(false);
});

test('verschwindet die Seite, ist sie nicht mehr gemeldet', () => {
  const { rerender } = render(<>{STAENDE}<Seite name="tagesmenue" stehtDa /></>);
  expect(gemeldet('tagesmenue')).toBe(true);
  rerender(STAENDE);
  expect(gemeldet('tagesmenue')).toBe(false);
});

test('die Einkaufsliste meldet sich nicht, wenn eine andere Einführung sie geöffnet hat', () => {
  const laufende = document.body.appendChild(document.createElement('div'));
  laufende.className = 'seiten-einfuehrung';
  render(<>{STAENDE}<Einkaufsliste stehtDa /></>);
  expect(gemeldet('einkaufsliste')).toBe(false);
});

test('ohne laufende Einführung meldet sie sich', () => {
  render(<>{STAENDE}<Einkaufsliste stehtDa /></>);
  expect(gemeldet('einkaufsliste')).toBe(true);
});
