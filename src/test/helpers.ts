import { callNumber, createMatch } from '../domain/match';
import type { GlobeSize, Match } from '../domain/types';

export function matchWith(
  numbers: number[],
  options: { globeSize?: GlobeSize; allowDiagonal?: boolean } = {},
): Match {
  let match = createMatch({
    id: 'm1',
    now: 1_000,
    globeSize: options.globeSize ?? 75,
    allowDiagonal: options.allowDiagonal ?? true,
    cash: { cardPriceCents: 0, cardsSold: 0, reservedCents: 0 },
  });
  numbers.forEach((number, index) => {
    const result = callNumber(match, number, 2_000 + index);
    if (result.status !== 'marcada') throw new Error(`${number} não marcou`);
    match = result.match;
  });
  return match;
}
