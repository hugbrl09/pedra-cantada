import { letterOf, numbersOf } from './match';
import { LETTERS, type Letter, type Pattern } from './types';

/**
 * Cartela 5x5 por posição, linha por linha. A posição importa: sem ela não dá
 * para saber se cinco números estão mesmo na mesma linha.
 */
export type Card = readonly (number | null)[];

const SIZE = 5;
/** O FREE fica no meio e nunca recebe número. */
export const FREE_CELL = 12;
export const EMPTY_CARD: Card = Array<null>(SIZE * SIZE).fill(null);

export const rowOf = (cell: number): number => Math.floor(cell / SIZE);
export const columnOf = (cell: number): number => cell % SIZE;
export const letterOfCell = (cell: number): Letter => LETTERS[columnOf(cell)]!;

/** Uma linha específica da cartela, como "horizontal, linha 2". */
export interface CardLine {
  pattern: Pattern;
  /** Linha, coluna ou diagonal, a partir de 0. Na cheia é sempre 0. */
  index: number;
}

const range = (length: number) => Array.from({ length }, (_, index) => index);

/** Casas da linha na ordem de leitura, sem o FREE. */
export function cellsOf({ pattern, index }: CardLine): number[] {
  const cells = {
    horizontal: () => range(SIZE).map((column) => index * SIZE + column),
    vertical: () => range(SIZE).map((row) => row * SIZE + index),
    diagonal: () =>
      range(SIZE).map((row) => row * SIZE + (index === 0 ? row : SIZE - 1 - row)),
    // Por coluna: a letra só muda a cada cinco números.
    cheia: () =>
      range(SIZE).flatMap((column) => range(SIZE).map((row) => row * SIZE + column)),
  }[pattern]();
  return cells.filter((cell) => cell !== FREE_CELL);
}

/** A linha daquele tipo que passa pela casa, ou null (casa fora da diagonal). */
export function lineThrough(pattern: Pattern, cell: number): CardLine | null {
  const row = rowOf(cell);
  const column = columnOf(cell);
  switch (pattern) {
    case 'horizontal':
      return { pattern, index: row };
    case 'vertical':
      return { pattern, index: column };
    case 'cheia':
      return { pattern, index: 0 };
    case 'diagonal':
      if (row === column) return { pattern, index: 0 };
      return row + column === SIZE - 1 ? { pattern, index: 1 } : null;
  }
}

export function lineName({ pattern, index }: CardLine): string {
  switch (pattern) {
    case 'horizontal':
      return `linha ${index + 1}`;
    case 'vertical':
      return `coluna ${LETTERS[index]}`;
    case 'diagonal':
      return index === 0 ? 'diagonal que desce' : 'diagonal que sobe';
    case 'cheia':
      return 'cartela cheia';
  }
}

export const numbersForCell = (cell: number): number[] => numbersOf(letterOfCell(cell));

// Array.prototype.with não existe em iPhones mais antigos.
const withCell = (card: Card, cell: number, value: number | null): Card =>
  card.map((number, index) => (index === cell ? value : number));

/** Põe um número na casa. Recusa o FREE, letra errada e número repetido. */
export function placeNumber(card: Card, cell: number, number: number): Card {
  const fits =
    cell !== FREE_CELL &&
    cell in card &&
    letterOf(number) === letterOfCell(cell) &&
    card.every((other, index) => index === cell || other !== number);
  return fits ? withCell(card, cell, number) : card;
}

export const clearCell = (card: Card, cell: number): Card => withCell(card, cell, null);

/** Próxima casa vazia da linha, dando a volta. Null quando está completa. */
export function nextEmptyCell(card: Card, line: CardLine, after?: number): number | null {
  const cells = cellsOf(line);
  const start = after === undefined ? 0 : cells.indexOf(after) + 1;
  const ordered = [...cells.slice(start), ...cells.slice(0, start)];
  return ordered.find((cell) => card[cell] === null) ?? null;
}

/** Confere se cada número está na coluna da sua letra e não se repete. */
export function isValidCard(card: Card): boolean {
  const filled = card.filter((number) => number !== null);
  return (
    card.length === SIZE * SIZE &&
    card[FREE_CELL] === null &&
    new Set(filled).size === filled.length &&
    card.every((number, cell) => number === null || letterOf(number) === letterOfCell(cell))
  );
}
