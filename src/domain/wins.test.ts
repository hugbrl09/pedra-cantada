import { describe, expect, it } from 'vitest';
import { matchWith } from '../test/helpers';
import type { Match, Pattern } from './types';
import { cardKey, checkCard, findTies, registerWin, removeWin } from './wins';

// A cartela 001 da foto.
const CARD = {
  B: [10, 2, 12, 6, 1],
  I: [24, 17, 21, 26, 16],
  N: [32, 34, 44, 41],
  G: [47, 46, 56, 48, 55],
  O: [72, 69, 73, 70, 71],
};
const FULL = Object.values(CARD).flat();

const check = (match: Match, pattern: Pattern, numbers: number[], withFree = false) =>
  checkCard(match, { pattern, numbers, withFree });

function win(match: Match, cardId: string, pattern: Pattern, numbers: number[], withFree = false): Match {
  const result = registerWin(match, {
    id: `${cardId}-${pattern}`, now: 1, cardId, playerName: '', pattern, numbers, withFree,
  });
  if (!result.ok) throw new Error(result.reason);
  return result.match;
}

describe('conferir cartela', () => {
  it('horizontal comum precisa de cinco números', () => {
    const match = matchWith([10, 24, 47, 72]);
    expect(check(match, 'horizontal', [10, 24, 47, 72])).toEqual({ status: 'incompleta', missing: 1 });
    expect(check(match, 'horizontal', [10, 24, 32, 47, 72])).toEqual({ status: 'nao-saiu', notCalled: [32] });
    expect(check(matchWith([32, 10, 24, 47, 72, 5]), 'horizontal', [10, 24, 32, 47, 72])).toEqual({ status: 'bateu', closedAtBall: 5 });
  });

  it('horizontal do meio usa o FREE', () => {
    const match = matchWith([12, 21, 56, 73]);
    expect(check(match, 'horizontal', [12, 21, 56, 73], true)).toEqual({ status: 'bateu', closedAtBall: 4 });
    expect(check(match, 'horizontal', [12, 21, 44], true).status).toBe('desenho-errado');
  });

  it('vertical: cinco da mesma letra, ou quatro no N', () => {
    expect(check(matchWith(CARD.B), 'vertical', CARD.B).status).toBe('bateu');
    expect(check(matchWith(CARD.N), 'vertical', CARD.N).status).toBe('bateu');
    expect(check(matchWith(CARD.B), 'vertical', CARD.B.slice(0, 4))).toEqual({ status: 'incompleta', missing: 1 });
    expect(check(matchWith([1, 16]), 'vertical', [1, 16]).status).toBe('desenho-errado');
  });

  it('diagonal passa sempre pelo FREE', () => {
    expect(check(matchWith([10, 17, 48, 71]), 'diagonal', [10, 17, 48, 71]).status).toBe('bateu');
    expect(check(matchWith([10, 2]), 'diagonal', [10, 2]).status).toBe('desenho-errado');
  });

  it('cartela cheia precisa dos 24', () => {
    expect(check(matchWith(FULL), 'cheia', FULL)).toEqual({ status: 'bateu', closedAtBall: 24 });
    expect(check(matchWith(FULL), 'cheia', FULL.slice(1))).toEqual({ status: 'incompleta', missing: 1 });
    expect(check(matchWith(FULL.slice(1)), 'cheia', FULL)).toEqual({ status: 'nao-saiu', notCalled: [10] });
    expect(check(matchWith([1, 2, 3, 4, 5, 6]), 'cheia', [1, 2, 3, 4, 5, 6]).status).toBe('desenho-errado');
  });

  it('com 90 bolas confere só a quantidade', () => {
    const match = matchWith([17, 35, 50, 70, 82], { globeSize: 90 });
    expect(check(match, 'horizontal', [17, 35, 50, 70, 82]).status).toBe('bateu');
    expect(check(match, 'vertical', [17, 35, 50, 70], true).status).toBe('bateu');
    expect(check(match, 'vertical', [17, 35, 50, 70])).toEqual({ status: 'incompleta', missing: 1 });
  });

  it('sem números, diz quantos espera', () => {
    expect(check(matchWith([]), 'cheia', [])).toEqual({ status: 'vazia', expected: 24 });
  });
});

describe('regra por cartela', () => {
  const all = matchWith([...FULL, 3, 4, 5, 7, 8]);

  it('depois da linha, a mesma cartela só ganha com cheia', () => {
    const match = win(all, '001', 'vertical', CARD.B);
    for (const [pattern, numbers] of [
      ['horizontal', [10, 24, 32, 47, 72]],
      ['vertical', CARD.O],
      ['diagonal', [10, 17, 48, 71]],
    ] as const) {
      const again = registerWin(match, { id: 'x', now: 1, cardId: '1', playerName: '', pattern, numbers: [...numbers], withFree: false });
      expect(again.ok).toBe(false);
      if (!again.ok) expect(again.reason).toContain('só vale cartela cheia');
    }
    const full = win(match, '001', 'cheia', FULL);
    expect(full.wins).toHaveLength(2);
    expect(() => win(full, '001', 'cheia', FULL)).toThrow('já ganhou com cartela cheia');
  });

  it('outra cartela da mesma pessoa pode bater', () => {
    const match = win(win(all, '001', 'vertical', CARD.B), '002', 'vertical', [3, 4, 5, 7, 8]);
    expect(match.wins).toHaveLength(2);
  });

  it('recusa diagonal desligada, cartela sem número e quem não bateu', () => {
    const noDiagonal = matchWith(FULL, { allowDiagonal: false });
    expect(() => win(noDiagonal, '1', 'diagonal', [10, 17, 48, 71])).toThrow('diagonal não vale');
    expect(() => win(all, '  ', 'vertical', CARD.B)).toThrow('Digite o número');
    expect(() => win(all, '9', 'vertical', [10, 2, 12, 6, 9])).toThrow('ainda não bateu');
  });

  it('remover a vitória libera a cartela', () => {
    const match = win(all, '001', 'vertical', CARD.B);
    expect(win(removeWin(match, '001-vertical'), '001', 'vertical', CARD.O).wins).toHaveLength(1);
  });

  it('reconhece a mesma cartela escrita de outro jeito', () => {
    expect(cardKey(' 001 ')).toBe(cardKey('1'));
    expect(cardKey('Azul 010')).toBe(cardKey('azul  10'));
    expect(cardKey('10')).not.toBe(cardKey('1'));
    expect(cardKey('100')).not.toBe(cardKey('1'));
    expect(cardKey('0')).toBe('0');
  });
});

describe('empates', () => {
  it('junta só vitórias do mesmo tipo na mesma bola', () => {
    // As duas linhas fecham na 9ª bola, o 1.
    let match = matchWith([10, 2, 12, 6, 16, 31, 46, 61, 1, 3, 4, 5, 7, 8]);
    match = win(match, '001', 'vertical', CARD.B);
    match = win(match, '002', 'horizontal', [1, 16, 31, 46, 61]);
    match = win(match, '003', 'vertical', [3, 4, 5, 7, 8]);
    const ties = findTies(match);
    expect(ties).toHaveLength(1);
    expect(ties[0]).toMatchObject({ ball: 9, kind: 'linha' });
    expect(ties[0]!.wins.map((item) => item.cardId)).toEqual(['001', '002']);
  });
});
