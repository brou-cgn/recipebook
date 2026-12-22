import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react';
import AuswahlGruppe from './AuswahlGruppe';

const OPTIONEN = [{ wert: 'a', label: 'Hell' }, { wert: 'b', label: 'Dunkel' }, { wert: 'c', label: 'Automatisch' }];

const gruppe = (props) => (
  <AuswahlGruppe aria-label="Test" optionen={OPTIONEN} wert="a" onWaehlen={() => {}} gleitend {...props} />
);
const knopf = () => document.querySelector('.auswahl-gruppe__knopf');

describe('AuswahlGruppe – gleitender Knopf', () => {
  const originalMatchMedia = window.matchMedia;
  let laeufe;

  beforeEach(() => {
    window.matchMedia = jest.fn(() => ({ matches: false }));
    laeufe = [];
    Element.prototype.animate = jest.fn(function animate(stuetzstellen, optionen) {
      const lauf = { element: this, stuetzstellen, optionen, playState: 'running', cancel: jest.fn() };
      laeufe.push(lauf);
      return lauf;
    });
    // Segmente zu 100 px, Spur mit 2 px Rand und Abstand
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
      const index = OPTIONEN.findIndex(({ label }) => this.getAttribute('role') === 'radio' && this.textContent === label);
      return index < 0 ? { left: 10, width: 308 } : { left: 12 + index * 102, width: 100 };
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete Element.prototype.animate;
    window.matchMedia = originalMatchMedia;
  });

  test('die Ruhelage steht im CSS: der Knopf kennt nur Anzahl und gewähltes Segment', () => {
    render(gruppe({ wert: 'b' }));
    const spur = screen.getByRole('radiogroup');
    expect(spur.style.getPropertyValue('--segmente')).toBe('3');
    expect(spur.style.getPropertyValue('--gewaehlt')).toBe('1');
    expect(knopf()).toHaveAttribute('aria-hidden', 'true');
    expect(laeufe).toHaveLength(0);
  });

  test('beim Wechsel gleitet er vom alten zum neuen Segment, der Zustand gilt sofort', () => {
    const { rerender } = render(gruppe());
    rerender(gruppe({ wert: 'c' }));
    expect(screen.getByRole('radio', { name: 'Automatisch' })).toHaveAttribute('aria-checked', 'true');
    expect(laeufe).toHaveLength(1);
    const { element, stuetzstellen } = laeufe[0];
    expect(element).toBe(knopf());
    expect(stuetzstellen[0]).toMatchObject({ left: '2px', width: '100px' });
    expect(stuetzstellen[stuetzstellen.length - 1]).toMatchObject({ left: '206px', width: '100px' });
  });

  test('ein Wechsel unterwegs beginnt an der gerade sichtbaren Lage', () => {
    const { rerender } = render(gruppe());
    rerender(gruppe({ wert: 'b' }));
    knopf().style.left = '40px';
    knopf().style.width = '135px';
    rerender(gruppe({ wert: 'a' }));
    expect(laeufe[0].cancel).toHaveBeenCalled();
    expect(laeufe[1].stuetzstellen[0]).toMatchObject({ left: '40px', width: '135px' });
  });

  test('gleicher Wert mit neuen Beschriftungen bewegt nichts', () => {
    const { rerender } = render(gruppe());
    rerender(gruppe({ optionen: OPTIONEN.map((o) => ({ ...o, label: `${o.label}!` })) }));
    expect(laeufe).toHaveLength(0);
  });

  test('bei „Bewegung reduzieren“ und ohne Web Animations steht er sofort am Ziel', () => {
    window.matchMedia = jest.fn(() => ({ matches: true }));
    const { rerender } = render(gruppe());
    rerender(gruppe({ wert: 'b' }));
    expect(laeufe).toHaveLength(0);
    window.matchMedia = jest.fn(() => ({ matches: false }));
    delete Element.prototype.animate;
    rerender(gruppe({ wert: 'c' }));
    expect(screen.getByRole('radiogroup').style.getPropertyValue('--gewaehlt')).toBe('2');
  });

  test('ohne `gleitend`, als Liste oder ohne Auswahl gibt es keinen Knopf', () => {
    const { rerender } = render(gruppe({ gleitend: false }));
    expect(knopf()).toBeNull();
    rerender(gruppe({ darstellung: 'liste' }));
    expect(knopf()).toBeNull();
    rerender(gruppe({ wert: 'unbekannt' }));
    expect(knopf()).toBeNull();
  });

  test('CSS: mit Knopf hat das gewählte Segment keine eigene Fläche, sonst wären zwei zu sehen', () => {
    const css = fs.readFileSync(path.join(__dirname, 'AuswahlGruppe.css'), 'utf8');
    const regel = css.match(/\.auswahl-gruppe--gleitend \.auswahl-gruppe__option--gewaehlt \{([^}]*)\}/)[1];
    expect(regel).toMatch(/background: transparent/);
    expect(regel).toMatch(/box-shadow: none/);
  });
});
