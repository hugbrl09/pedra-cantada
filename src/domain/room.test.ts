import { describe, expect, it } from 'vitest';
import { matchWith, PHOTO_CARD } from '../test/helpers';
import { createRoomCode, formatRoomCode, newBall, newWins, parseHostMessage, parseRoomCode, parseRoomState, toRoomState } from './room';
import { registerWin } from './wins';

function wonMatch() {
  const match = matchWith([10, 2, 12, 6, 1, 60]);
  const result = registerWin(match, {
    id: 'w1', now: 1, cardId: '001', playerName: 'Tia Ana', card: PHOTO_CARD, line: { pattern: 'vertical', index: 0 },
  });
  if (!result.ok) throw new Error(result.reason);
  return { ...result.match, cash: { cardPriceCents: 500, cardsSold: 20, reservedCents: 0 } };
}

describe('sala', () => {
  it('o código tem sempre seis números e nunca começa com zero', () => {
    expect(createRoomCode(() => 0)).toBe('100000');
    expect(createRoomCode(() => 0.9999999)).toBe('999999');
    expect(formatRoomCode('482915')).toBe('482 915');
    expect(parseRoomCode(' 482 915 ')).toBe('482915');
    for (const wrong of ['', '48291', '4829155', '082915', 'abcdef']) expect(parseRoomCode(wrong)).toBeNull();
  });

  it('leva as bolas e a vitória, mas não nome, cartela nem dinheiro', () => {
    const state = toRoomState(wonMatch());
    expect(state).toEqual({
      matchId: 'm1', globeSize: 75, finished: false,
      calls: [10, 2, 12, 6, 1, 60], wins: [{ id: 'w1', pattern: 'vertical', ball: 5 }],
    });
    expect(parseRoomState(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('recusa situação impossível', () => {
    const state = toRoomState(wonMatch());
    for (const wrong of [
      null, 'x', { ...state, calls: [7, 7] }, { ...state, calls: [76], wins: [] }, { ...state, globeSize: 80 },
      { ...state, matchId: '' }, { ...state, wins: [{ id: 'w', pattern: 'quina', ball: 1 }] },
      { ...state, wins: [{ id: 'w', pattern: 'cheia', ball: 9 }] },
    ]) {
      expect(parseRoomState(wrong)).toBeNull();
    }
    expect(parseHostMessage('{quebrado')).toBeNull();
    expect(parseHostMessage('{"type":"state","state":{}}')).toBeNull();
    expect(parseHostMessage('{"type":"state","state":null}')).toEqual({ type: 'state', state: null });
  });

  it('só anuncia vitória nova, da mesma partida, para quem já estava na sala', () => {
    const after = toRoomState(wonMatch());
    const before = { ...after, wins: [] };
    expect(newWins(before, after)).toEqual(after.wins);
    expect(newWins(after, after)).toEqual([]);
    expect(newWins(null, after)).toEqual([]);
    expect(newWins({ ...before, matchId: 'outra' }, after)).toEqual([]);
  });

  it('só mostra em tela cheia a bola que acabou de sair', () => {
    const now = { ...toRoomState(wonMatch()), wins: [] };
    const start = { ...now, calls: [] };
    expect(newBall({ ...now, calls: [10] }, now)).toBe(60);
    expect(newBall(null, now)).toBeNull();
    expect(newBall(now, now)).toBeNull();
    expect(newBall(now, { ...now, calls: [10, 2] })).toBeNull();
    expect(newBall(start, { ...start, calls: [7] })).toBe(7);
    expect(newBall(now, { ...start, matchId: 'outra' })).toBeNull();
    expect(newBall(now, { ...start, matchId: 'outra', calls: [7] })).toBe(7);
    expect(newBall({ ...now, calls: [10] }, { ...now, finished: true })).toBeNull();
  });
});
