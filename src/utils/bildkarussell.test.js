import React from 'react';
import { render } from '@testing-library/react';
import RecipeImageCarousel from '../components/RecipeImageCarousel';
import { bildkarussellKannZurueck } from './bildkarussell';

// Mit dem echten Karussell: benennt es seine Spur um, merkt das dieser Test, nicht erst das iPhone
describe('bildkarussellKannZurueck', () => {
  const bilder = [{ url: 'https://example.com/a.jpg' }, { url: 'https://example.com/b.jpg' }];

  const rendern = () => {
    const { container } = render(<RecipeImageCarousel images={bilder} altText="Test" />);
    const spur = container.querySelector('.ric-track');
    const zweitesBild = container.querySelectorAll('.ric-slide')[1];
    const setzeScroll = (px) => Object.defineProperty(spur, 'scrollLeft', { configurable: true, value: px });
    return { container, spur, zweitesBild, setzeScroll };
  };

  test('auf dem ersten Bild kann das Karussell nicht zurück', () => {
    const { zweitesBild, setzeScroll } = rendern();
    setzeScroll(0);
    expect(bildkarussellKannZurueck(zweitesBild)).toBe(false);
  });

  test('ab dem zweiten Bild kann es zurück, auch von einem Element tief in der Spur aus', () => {
    const { zweitesBild, setzeScroll } = rendern();
    setzeScroll(300);
    expect(bildkarussellKannZurueck(zweitesBild)).toBe(true);
    expect(bildkarussellKannZurueck(zweitesBild.querySelector('.ric-placeholder'))).toBe(true);
  });

  test('Bruchteile eines Pixels nach dem Einrasten zählen noch als erstes Bild', () => {
    const { zweitesBild, setzeScroll } = rendern();
    setzeScroll(0.5);
    expect(bildkarussellKannZurueck(zweitesBild)).toBe(false);
  });

  test('außerhalb eines Karussells und ohne Ziel: nein', () => {
    const { container } = rendern();
    expect(bildkarussellKannZurueck(container)).toBe(false);
    expect(bildkarussellKannZurueck(null)).toBe(false);
    expect(bildkarussellKannZurueck(document.createTextNode('x'))).toBe(false);
  });
});
