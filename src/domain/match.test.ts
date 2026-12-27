import { describe, expect, it } from 'vitest';
import { matchWith, PHOTO_CARD } from '../test/helpers';
import {
  ballLabel,
  callNumber,
  callOrder,
  expandGlobe,
  finishMatch,
  letterOf,
  numbersOf,
  remainingNumbers,
  uncallNumber,
} from './match';
import { registerWin } from './wins';

describe('letras', () => {
  it.each([
    [1, 'B'], [15, 'B'], [16, 'I'], [30, 'I'], [31, 'N'], [45, 'N'],
    [46, 'G'], [60, 'G'], [61, 'O'], [75, 'O'], [76, null], [90, null], [0, null],
  ])('%i é %s', (number, letter) => expect(letterOf(number)).toBe(letter));

  it('nomeia as bolas', () => {
    expect(ballLabel(7)).toBe('B 7');
    expect(ballLabel(82)).toBe('82');
    expect(numbersOf('N')).toEqual([31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45]);
  });
});

describe('chamar bolas', () => {
  it('avisa quando a bola repete, com a posição original', () => {
    const match = matchWith([12, 42, 70]);
    expect(callNumber(match, 42, 9_999)).toEqual({ status: 'repetida', order: 2, at: 2_001 });
    expect(match.calls).toHaveLength(3);
  });

  it('recusa bola fora do globo e partida encerrada', () => {
    const match = matchWith([1]);
    for (const number of [0, 76, 82, 1.5, NaN]) {
      expect(callNumber(match, number, 1).status).toBe('recusada');
    }
    expect(callNumber(finishMatch(match, 5), 2, 6).status).toBe('recusada');
  });

  it('aceita acima de 75 depois de mudar para 90, sem perder nada', () => {
    const match = expandGlobe(matchWith([1, 2]));
    const result = callNumber(match, 82, 1);
    expect(result.status).toBe('marcada');
    if (result.status === 'marcada') expect(callOrder(result.match, 82)).toBe(3);
  });

  it('sabe o que ficou no globo', () => {
    const remaining = remainingNumbers(matchWith([1, 75]));
    expect(remaining).toHaveLength(73);
    expect(remaining).not.toContain(75);
    expect(remainingNumbers(matchWith([], { globeSize: 90 }))).toHaveLength(90);
  });
});

describe('desmarcar', () => {
  it('tira do meio e reordena', () => {
    const result = uncallNumber(matchWith([5, 6, 7]), 6);
    expect(result.status).toBe('desmarcada');
    if (result.status === 'desmarcada') expect(callOrder(result.match, 7)).toBe(2);
  });

  it('protege números usados numa vitória', () => {
    const won = registerWin(matchWith([10, 2, 12, 6, 1, 60]), {
      id: 'w', now: 1, cardId: '001', playerName: '',
      card: PHOTO_CARD, line: { pattern: 'vertical', index: 0 },
    });
    if (!won.ok) throw new Error(won.reason);
    expect(uncallNumber(won.match, 12)).toMatchObject({ status: 'em-uso', win: { cardId: '001' } });
    expect(uncallNumber(won.match, 60).status).toBe('desmarcada');
    expect(uncallNumber(won.match, 61).status).toBe('recusada');
  });
});
