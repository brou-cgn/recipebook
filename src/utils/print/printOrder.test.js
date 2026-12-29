import {
  FLOW_ORDER_DEFAULT, BODY_IDS, canMove, isBodyId, isDefaultOrder, moveBefore, moveElement, normalizeFlowOrder,
  orderUnits, resolveFlowOrder, swapBody,
} from './printOrder';
import { FLOW_ELEMENTS } from './printTemplates';

describe('normalizeFlowOrder', () => {
  test('the default order names every flow element once', () => {
    expect([...FLOW_ORDER_DEFAULT].sort()).toEqual(FLOW_ELEMENTS.map((e) => e.id).sort());
    expect(BODY_IDS.every(isBodyId)).toBe(true);
    expect(isBodyId('title')).toBe(false);
  });

  test('garbage, undefined and partial lists give a complete order', () => {
    expect(normalizeFlowOrder(undefined)).toEqual(FLOW_ORDER_DEFAULT);
    expect(normalizeFlowOrder('title')).toEqual(FLOW_ORDER_DEFAULT);
    expect(normalizeFlowOrder(['metadata', 'bogus', 'title', 'title'])).toEqual(['metadata', 'title', 'photos', 'authorDate', 'ingredients', 'steps']);
  });

  test('ingredients and steps stay together, where the first of them stands', () => {
    expect(normalizeFlowOrder(['ingredients', 'title', 'steps', 'photos'])).toEqual(['ingredients', 'steps', 'title', 'photos', 'authorDate', 'metadata']);
    expect(normalizeFlowOrder(['title', 'steps', 'photos', 'ingredients'])).toEqual(['title', 'steps', 'ingredients', 'photos', 'authorDate', 'metadata']);
  });

  test('is idempotent; resolveFlowOrder reads the format; isDefaultOrder compares normalised', () => {
    const once = normalizeFlowOrder(['steps', 'title']);
    expect(normalizeFlowOrder(once)).toEqual(once);
    expect(resolveFlowOrder({ order: ['photos', 'title'] })).toEqual(['photos', 'title', 'authorDate', 'metadata', 'ingredients', 'steps']);
    expect(resolveFlowOrder(null)).toEqual(FLOW_ORDER_DEFAULT);
    expect(isDefaultOrder(undefined)).toBe(true);
    expect(isDefaultOrder([...FLOW_ORDER_DEFAULT])).toBe(true);
    expect(isDefaultOrder(['photos', 'title'])).toBe(false);
  });
});

describe('units, swapping and moving', () => {
  test('orderUnits: every element on its own, the pair as one unit', () => {
    expect(orderUnits(FLOW_ORDER_DEFAULT)).toEqual([['title'], ['photos'], ['authorDate'], ['metadata'], ['ingredients', 'steps']]);
    expect(orderUnits(['steps', 'ingredients', 'title'])).toEqual([['steps', 'ingredients'], ['title'], ['photos'], ['authorDate'], ['metadata']]);
  });

  test('swapBody swaps the two sides and nothing else', () => {
    expect(swapBody(FLOW_ORDER_DEFAULT)).toEqual(['title', 'photos', 'authorDate', 'metadata', 'steps', 'ingredients']);
    expect(swapBody(swapBody(FLOW_ORDER_DEFAULT))).toEqual(FLOW_ORDER_DEFAULT);
  });

  test('moveBefore puts a unit before another or at the end; the pair moves as one', () => {
    expect(moveBefore(FLOW_ORDER_DEFAULT, 'metadata', 'title')).toEqual(['metadata', 'title', 'photos', 'authorDate', 'ingredients', 'steps']);
    expect(moveBefore(FLOW_ORDER_DEFAULT, 'title', null)).toEqual(['photos', 'authorDate', 'metadata', 'ingredients', 'steps', 'title']);
    expect(moveBefore(FLOW_ORDER_DEFAULT, 'steps', 'photos')).toEqual(['title', 'ingredients', 'steps', 'photos', 'authorDate', 'metadata']);
    expect(moveBefore(FLOW_ORDER_DEFAULT, 'photos', 'steps')).toEqual(['title', 'authorDate', 'metadata', 'photos', 'ingredients', 'steps']);
    expect(moveBefore(FLOW_ORDER_DEFAULT, 'bogus', 'title')).toEqual(FLOW_ORDER_DEFAULT);
    expect(moveBefore(FLOW_ORDER_DEFAULT, 'title', 'bogus')).toEqual(['photos', 'authorDate', 'metadata', 'ingredients', 'steps', 'title']);
  });

  test('moveElement moves one place among the shown units and stops at the ends', () => {
    expect(moveElement(FLOW_ORDER_DEFAULT, 'photos', -1)).toEqual(['photos', 'title', 'authorDate', 'metadata', 'ingredients', 'steps']);
    expect(moveElement(FLOW_ORDER_DEFAULT, 'title', -1)).toEqual(FLOW_ORDER_DEFAULT);
    expect(moveElement(FLOW_ORDER_DEFAULT, 'steps', 1)).toEqual(FLOW_ORDER_DEFAULT);
    expect(moveElement(FLOW_ORDER_DEFAULT, 'title', 0)).toEqual(FLOW_ORDER_DEFAULT);
    const hidden = (id) => id !== 'photos';
    expect(moveElement(FLOW_ORDER_DEFAULT, 'title', 1, hidden)).toEqual(['photos', 'authorDate', 'title', 'metadata', 'ingredients', 'steps']);
    expect(moveElement(['photos', 'title', 'authorDate', 'metadata', 'ingredients', 'steps'], 'title', -1, hidden)).toEqual(['photos', 'title', 'authorDate', 'metadata', 'ingredients', 'steps']);
  });

  test('in the pair the first step swaps the sides, then the pair moves; a hidden partner is skipped', () => {
    expect(moveElement(FLOW_ORDER_DEFAULT, 'steps', -1)).toEqual(['title', 'photos', 'authorDate', 'metadata', 'steps', 'ingredients']);
    expect(moveElement(['title', 'photos', 'authorDate', 'metadata', 'steps', 'ingredients'], 'steps', -1)).toEqual(['title', 'photos', 'authorDate', 'steps', 'ingredients', 'metadata']);
    expect(moveElement(FLOW_ORDER_DEFAULT, 'ingredients', 1)).toEqual(['title', 'photos', 'authorDate', 'metadata', 'steps', 'ingredients']);
    expect(moveElement(FLOW_ORDER_DEFAULT, 'steps', -1, (id) => id !== 'ingredients')).toEqual(['title', 'photos', 'authorDate', 'ingredients', 'steps', 'metadata']);
  });

  test('canMove says whether a move changes anything', () => {
    expect(canMove(FLOW_ORDER_DEFAULT, 'title', -1)).toBe(false);
    expect(canMove(FLOW_ORDER_DEFAULT, 'title', 1)).toBe(true);
    expect(canMove(FLOW_ORDER_DEFAULT, 'steps', 1)).toBe(false);
    expect(canMove(FLOW_ORDER_DEFAULT, 'steps', -1)).toBe(true);
    expect(canMove(FLOW_ORDER_DEFAULT, 'title', 1, (id) => id === 'title')).toBe(false);
  });
});
