import { describe, expect, it } from 'vitest';
import { matchWith } from '../test/helpers';
import { collectedCents, formatBRL, parseBRL, prizeCents, splitPrize } from './cash';
import { ballsAfterTieBreak, saveTieBreak, tieBreakResult } from './tieBreak';

describe('pedra maior', () => {
  it('maior número vence, e empate pede nova bola', () => {
    const ana = { name: 'Ana', number: 82 };
    const beto = { name: 'Beto', number: 14 };
    expect(tieBreakResult([ana])).toBeNull();
    expect(tieBreakResult([beto, ana])).toEqual({ status: 'venceu', winner: ana });
    expect(tieBreakResult([ana, beto, { name: 'Caio', number: 82 }])).toMatchObject({ status: 'empate', number: 82 });
  });

  it('não conta como chamada e separa as bolas depois', () => {
    const match = matchWith([42, 7]);
    const saved = saveTieBreak(match, {
      id: 't', at: 1, afterBall: 2,
      entries: [{ name: 'Ana', number: 42 }, { name: 'Beto', number: 60 }],
    });
    expect(saved.calls).toEqual(match.calls);
    expect(ballsAfterTieBreak(saved, [60, 42, 60])).toEqual({ returnToGlobe: [60], keepOut: [42] });
  });
});

describe('caixa', () => {
  it('soma e reserva', () => {
    const cash = { cardPriceCents: 500, cardsSold: 37, reservedCents: 3_500 };
    expect(collectedCents(cash)).toBe(18_500);
    expect(prizeCents(cash)).toBe(15_000);
    expect(prizeCents({ ...cash, reservedCents: 99_999 })).toBe(0);
  });

  it('divide sem criar nem perder dinheiro', () => {
    expect(splitPrize(10_000, 3)).toEqual({ eachCents: 3_333, leftoverCents: 1 });
    expect(splitPrize(10_000, 3, 100)).toEqual({ eachCents: 3_300, leftoverCents: 100 });
    expect(splitPrize(10_000, 0)).toEqual({ eachCents: 0, leftoverCents: 10_000 });
    for (let winners = 1; winners <= 12; winners += 1) {
      const { eachCents, leftoverCents } = splitPrize(12_345, winners);
      expect(eachCents * winners + leftoverCents).toBe(12_345);
    }
  });

  it.each([
    ['5', 500], ['5,5', 550], ['5,50', 550], ['5.50', 550], ['R$ 1.250,00', 125_000],
    ['1.250', 125_000], ['', 0], ['abc', null], ['5,555', null], ['-5', null], ['1,2,3', null],
  ])('lê "%s"', (text, cents) => expect(parseBRL(text)).toBe(cents));

  it('escreve em reais', () => {
    expect(formatBRL(18_550).replace(/\s/g, ' ')).toBe('R$ 185,50');
  });
});
