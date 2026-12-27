import type { Card } from '../domain/card';
import { callNumber, createMatch } from '../domain/match';
import type { GlobeSize, Match } from '../domain/types';

export function matchWith(
  numbers: number[],
  options: { globeSize?: GlobeSize; allowDiagonal?: boolean; oneLinePerCard?: boolean } = {},
): Match {
  let match = createMatch({
    id: 'm1',
    now: 1_000,
    globeSize: options.globeSize ?? 75,
    allowDiagonal: options.allowDiagonal ?? true,
    oneLinePerCard: options.oneLinePerCard ?? false,
    cash: { cardPriceCents: 0, cardsSold: 0, reservedCents: 0 },
  });
  numbers.forEach((number, index) => {
    const result = callNumber(match, number, 2_000 + index);
    if (result.status !== 'marcada') throw new Error(`${number} não marcou`);
    match = result.match;
  });
  return match;
}

const _ = null;

/** A cartela 001 da foto que serviu de modelo. */
export const PHOTO_CARD: Card = [
  10, 24, 32, 47, 72,
  2, 17, 34, 46, 69,
  12, 21, _, 56, 73,
  6, 26, 44, 48, 70,
  1, 16, 41, 55, 71,
];

/** Outra cartela, sem nenhum número em comum na coluna B. */
export const OTHER_CARD: Card = [
  3, 18, 31, 49, 61,
  4, 19, 33, 50, 62,
  5, 20, _, 51, 63,
  7, 22, 35, 52, 64,
  8, 23, 36, 53, 65,
];

export const numbersOn = (card: Card, cells?: number[]): number[] =>
  (cells ? cells.map((cell) => card[cell]) : card).filter((number) => number != null);
