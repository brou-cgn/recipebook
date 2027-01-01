import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { useNachbau, verbergeNachbau, zeigeNachbau } from './nachbau';

function Seite({ name = 'atelier-tagesmenue' }) {
  const gefragt = useNachbau(name);
  return <main>{gefragt ? <button type="button">Zum Tagesmenü</button> : null}</main>;
}

const knopf = () => screen.queryByRole('button', { name: 'Zum Tagesmenü' });

afterEach(() => {
  act(() => {
    verbergeNachbau('atelier-tagesmenue');
    verbergeNachbau('andere-stelle');
  });
});

test('ohne Einführung ist keine Stelle gefragt: Die Seite zeigt nur, was sie wirklich hat', () => {
  render(<Seite />);
  expect(knopf()).toBeNull();
});

test('fragt eine Einführung nach der Stelle, zeichnet die Seite sie, und danach nicht mehr', () => {
  render(<Seite />);
  act(() => zeigeNachbau('atelier-tagesmenue'));
  expect(knopf()).toBeInTheDocument();
  act(() => verbergeNachbau('atelier-tagesmenue'));
  expect(knopf()).toBeNull();
});

test('gefragt ist nur die genannte Stelle', () => {
  render(<Seite />);
  act(() => zeigeNachbau('andere-stelle'));
  expect(knopf()).toBeNull();
});

test('eine Seite, die erst später aufgeht, sieht, was schon gefragt ist', () => {
  act(() => zeigeNachbau('atelier-tagesmenue'));
  render(<Seite />);
  expect(knopf()).toBeInTheDocument();
});

test('eine Seite, die zugeht, hört nicht mehr zu', () => {
  const { unmount } = render(<Seite />);
  unmount();
  expect(() => act(() => zeigeNachbau('atelier-tagesmenue'))).not.toThrow();
});
