import { describe, expect, it } from 'vitest';
import { PHOTO_CARD } from '../test/helpers';
import {
  cellsOf,
  clearCell,
  EMPTY_CARD,
  FREE_CELL,
  isValidCard,
  lineThrough,
  nextEmptyCell,
  numbersForCell,
  placeNumber,
} from './card';

describe('casas de cada linha', () => {
  it('horizontal, vertical, diagonais e cheia', () => {
    expect(cellsOf({ pattern: 'horizontal', index: 1 })).toEqual([5, 6, 7, 8, 9]);
    expect(cellsOf({ pattern: 'horizontal', index: 2 })).toEqual([10, 11, 13, 14]);
    expect(cellsOf({ pattern: 'vertical', index: 0 })).toEqual([0, 5, 10, 15, 20]);
    expect(cellsOf({ pattern: 'vertical', index: 2 })).toEqual([2, 7, 17, 22]);
    expect(cellsOf({ pattern: 'diagonal', index: 0 })).toEqual([0, 6, 18, 24]);
    expect(cellsOf({ pattern: 'diagonal', index: 1 })).toEqual([4, 8, 16, 20]);
    const full = cellsOf({ pattern: 'cheia', index: 0 });
    expect(full).toHaveLength(24);
    expect(new Set(full).size).toBe(24);
    expect(full).not.toContain(FREE_CELL);
  });

  it('acha a linha que passa pela casa', () => {
    expect(lineThrough('horizontal', 13)).toEqual({ pattern: 'horizontal', index: 2 });
    expect(lineThrough('vertical', 13)).toEqual({ pattern: 'vertical', index: 3 });
    expect(lineThrough('diagonal', 24)).toEqual({ pattern: 'diagonal', index: 0 });
    expect(lineThrough('diagonal', 4)).toEqual({ pattern: 'diagonal', index: 1 });
    expect(lineThrough('diagonal', 1)).toBeNull();
  });
});

describe('preencher', () => {
  it('cada casa só aceita números da letra dela', () => {
    expect(numbersForCell(1)).toEqual([16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
    expect(placeNumber(EMPTY_CARD, 0, 7)[0]).toBe(7);
    for (const [cell, number] of [[0, 20], [1, 2], [4, 82], [FREE_CELL, 35], [25, 7], [0, 0]] as const) {
      expect(placeNumber(EMPTY_CARD, cell, number)).toBe(EMPTY_CARD);
    }
  });

  it('não repete número, mas deixa trocar e apagar', () => {
    const card = placeNumber(EMPTY_CARD, 0, 7);
    expect(placeNumber(card, 5, 7)).toBe(card);
    expect(placeNumber(card, 0, 8)[0]).toBe(8);
    expect(clearCell(card, 0)).toEqual(EMPTY_CARD);
  });

  it('avança pela linha e volta para o que faltou', () => {
    const line = { pattern: 'horizontal', index: 2 } as const;
    expect(nextEmptyCell(EMPTY_CARD, line)).toBe(10);
    expect(nextEmptyCell(EMPTY_CARD, line, 11)).toBe(13);
    expect(nextEmptyCell(EMPTY_CARD, line, 14)).toBe(10);
    expect(nextEmptyCell(PHOTO_CARD, line)).toBeNull();
  });

  it('reconhece cartela impossível', () => {
    expect(isValidCard(PHOTO_CARD)).toBe(true);
    expect(isValidCard(EMPTY_CARD)).toBe(true);
    const change = (cell: number, number: number) =>
      PHOTO_CARD.map((old, index) => (index === cell ? number : old));
    expect(isValidCard(change(1, 3))).toBe(false);
    expect(isValidCard(change(0, 2))).toBe(false);
    expect(isValidCard(change(FREE_CELL, 40))).toBe(false);
    expect(isValidCard(PHOTO_CARD.slice(1))).toBe(false);
  });
});
