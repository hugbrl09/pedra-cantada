import { describe, expect, it } from 'vitest';
import { matchWith, numbersOn, OTHER_CARD, PHOTO_CARD } from '../test/helpers';
import { cellsOf, EMPTY_CARD, placeNumber, type Card, type CardLine } from './card';
import type { Match, Pattern } from './types';
import { cardKey, checkLine, editWin, findTies, maybeSameCard, registerWin, removeWin, sameCardBlock, winnerName } from './wins';

const line = (pattern: Pattern, index = 0): CardLine => ({ pattern, index });
const ALL_LINES: CardLine[] = [
  ...[0, 1, 2, 3, 4].flatMap((index) => [line('horizontal', index), line('vertical', index)]),
  line('diagonal', 0), line('diagonal', 1), line('cheia'),
];
const register = (match: Match, cardId: string, card: Card, where: CardLine, otherCard = false) =>
  registerWin(match, { id: `${cardId}-${where.pattern}`, now: 1, cardId, playerName: '', card, line: where, otherCard });

function win(match: Match, cardId: string, card: Card, where: CardLine, otherCard = false): Match {
  const result = register(match, cardId, card, where, otherCard);
  if (!result.ok) throw new Error(result.reason);
  return result.match;
}

describe('conferir a linha certa', () => {
  // Erro relatado: B1 a B4 e I20 batiam como horizontal e como vertical.
  it.each([75, 90] as const)('B1 a B4 e I20 nunca batem, com %i bolas', (globeSize) => {
    const called = [1, 2, 3, 4, 20];
    const match = matchWith(called, { globeSize });
    // Tenta pôr os cinco números em toda linha possível.
    for (const where of ALL_LINES) {
      const cells = cellsOf(where);
      const card = called.reduce((current, number, index) => placeNumber(current, cells[index]!, number), EMPTY_CARD);
      expect(checkLine(match, card, where).status).not.toBe('bateu');
    }
    // E, forçando a posição, a cartela é recusada.
    const forced = EMPTY_CARD.map((_, cell) => called[cell] ?? null);
    expect(checkLine(match, forced, line('horizontal')).status).toBe('invalida');
    expect(register(match, '001', forced, line('horizontal')).ok).toBe(false);
  });

  it.each([75, 90] as const)('um número de cada letra, mas de linhas diferentes, não bate, com %i bolas', (globeSize) => {
    const match = matchWith([10, 17, 32, 46, 69], { globeSize });
    for (const where of ALL_LINES) {
      expect(checkLine(match, PHOTO_CARD, where).status).toBe('nao-saiu');
    }
  });

  it.each(ALL_LINES)('$pattern $index bate só com os números dela', (where) => {
    const numbers = numbersOn(PHOTO_CARD, cellsOf(where));
    expect(checkLine(matchWith(numbers), PHOTO_CARD, where)).toEqual({ status: 'bateu', closedAtBall: numbers.length });
    // Falta uma bola: não bate, e diz qual.
    const last = numbers.at(-1)!;
    expect(checkLine(matchWith(numbers.slice(0, -1)), PHOTO_CARD, where)).toEqual({ status: 'nao-saiu', notCalled: [last] });
    // As outras linhas não batem junto.
    if (where.pattern === 'cheia') return;
    const others = ALL_LINES.filter((item) => checkLine(matchWith(numbers), PHOTO_CARD, item).status === 'bateu');
    expect(others).toEqual([where]);
  });

  it('linha pela metade diz quantos faltam', () => {
    const match = matchWith([10, 24]);
    const card = placeNumber(placeNumber(EMPTY_CARD, 0, 10), 1, 24);
    expect(checkLine(match, card, line('horizontal'))).toEqual({ status: 'incompleta', missing: 3 });
    expect(checkLine(match, card, line('horizontal', 2))).toEqual({ status: 'vazia', expected: 4 });
    expect(checkLine(match, EMPTY_CARD, line('cheia'))).toEqual({ status: 'vazia', expected: 24 });
  });

  it('fecha na última bola da linha, não na última chamada', () => {
    const match = matchWith([32, 10, 24, 47, 72, 5, 8]);
    expect(checkLine(match, PHOTO_CARD, line('horizontal'))).toEqual({ status: 'bateu', closedAtBall: 5 });
  });
});

describe('regra por cartela', () => {
  const calls = [...numbersOn(PHOTO_CARD), ...numbersOn(OTHER_CARD)];
  const all = matchWith(calls, { oneLinePerCard: true });
  const each = matchWith(calls);

  // Relatado em 27/12: quem ganhava na linha 1 podia ganhar de novo na linha 2.
  it.each(['horizontal', 'vertical'] as const)('uma de cada: quem ganhou na %s não ganha nela de novo, em linha nenhuma', (pattern) => {
    for (const first of [0, 1, 2, 3, 4]) {
      const match = win(each, '001', PHOTO_CARD, line(pattern, first));
      for (const next of [0, 1, 2, 3, 4]) {
        expect(() => win(match, '1', PHOTO_CARD, line(pattern, next))).toThrow(`Cada cartela só ganha uma vez na ${pattern}`);
      }
    }
  });

  it('uma de cada: ganha uma vez na horizontal, uma na vertical e ainda na cheia', () => {
    const match = [line('horizontal', 0), line('vertical', 3), line('cheia')].reduce(
      (current, where) => win(current, '001', PHOTO_CARD, where), each);
    expect(match.wins.map((item) => item.pattern)).toEqual(['horizontal', 'vertical', 'cheia']);
    expect(() => win(match, '001', PHOTO_CARD, line('cheia'))).toThrow('já ganhou com cartela cheia');
    // A diagonal, quando vale, também conta uma vez só.
    const diagonal = win(match, '001', PHOTO_CARD, line('diagonal', 0));
    expect(() => win(diagonal, '001', PHOTO_CARD, line('diagonal', 1))).toThrow('uma vez na diagonal');
  });

  it('uma linha esquecida ainda entra depois da cartela cheia, menos com uma só', () => {
    const match = win(each, '001', PHOTO_CARD, line('cheia'));
    expect(win(match, '001', PHOTO_CARD, line('horizontal')).wins).toHaveLength(2);
    expect(() => win({ ...match, oneLinePerCard: true }, '001', PHOTO_CARD, line('horizontal'))).toThrow('já ganhou com cartela cheia');
  });

  it('mudar a regra no meio vale para as próximas e mantém as registradas', () => {
    const match = win(win(each, '001', PHOTO_CARD, line('vertical')), '001', PHOTO_CARD, line('horizontal'));
    const strict = { ...match, oneLinePerCard: true };
    expect(() => win(strict, '001', PHOTO_CARD, line('vertical', 2))).toThrow('só vale cartela cheia');
    expect(win(strict, '001', PHOTO_CARD, line('cheia')).wins).toHaveLength(3);
  });

  it('uma só: depois de uma linha a mesma cartela só ganha com cheia', () => {
    const match = win(all, '001', PHOTO_CARD, line('vertical'));
    for (const where of ALL_LINES.filter((item) => item.pattern !== 'cheia')) {
      const again = register(match, '1', PHOTO_CARD, where);
      expect(again.ok).toBe(false);
      if (!again.ok) expect(again.reason).toContain('só vale cartela cheia');
    }
    const full = win(match, '001', PHOTO_CARD, line('cheia'));
    expect(full.wins).toHaveLength(2);
    expect(full.wins[1]!.numbers).toHaveLength(24);
    expect(() => win(full, '001', PHOTO_CARD, line('cheia'))).toThrow('já ganhou com cartela cheia');
  });

  it('outra cartela da mesma pessoa pode bater', () => {
    const match = win(win(all, '001', PHOTO_CARD, line('vertical')), '002', OTHER_CARD, line('vertical'));
    expect(match.wins).toHaveLength(2);
  });

  it('recusa diagonal desligada e quem não bateu', () => {
    const noDiagonal = matchWith(numbersOn(PHOTO_CARD), { allowDiagonal: false });
    expect(() => win(noDiagonal, '1', PHOTO_CARD, line('diagonal'))).toThrow('diagonal não vale');
    expect(() => win(matchWith([10]), '9', PHOTO_CARD, line('vertical'))).toThrow('ainda não bateu');
  });

  it('remover a vitória libera a cartela', () => {
    const match = win(all, '001', PHOTO_CARD, line('vertical'));
    expect(win(removeWin(match, '001-vertical'), '001', PHOTO_CARD, line('vertical', 4)).wins).toHaveLength(1);
  });

  it('reconhece a mesma cartela escrita de outro jeito', () => {
    expect(cardKey(' 001 ')).toBe(cardKey('1'));
    expect(cardKey('Azul 010')).toBe(cardKey('azul  10'));
    expect(cardKey('10')).not.toBe(cardKey('1'));
    expect(cardKey('100')).not.toBe(cardKey('1'));
    expect(cardKey('0')).toBe('0');
  });
});

describe('vitória sem número de cartela', () => {
  const calls = [...numbersOn(PHOTO_CARD), ...numbersOn(OTHER_CARD)];

  it('a primeira entra direto, não repete a mesma linha e aceita o número depois', () => {
    let match = win(matchWith(calls), '', PHOTO_CARD, line('vertical'));
    expect(winnerName(match.wins[0]!)).toBe('Cartela sem número');
    expect(() => win(match, '001', PHOTO_CARD, line('vertical'), true)).toThrow('Esta linha já foi registrada');
    // Direção diferente não gera dúvida.
    match = win(match, '001', PHOTO_CARD, line('horizontal'));
    const edited = editWin(match, match.wins[0]!.id, { cardId: ' 001 ', playerName: ' Ana ' });
    if (!edited.ok) throw new Error(edited.reason);
    expect(winnerName(edited.win)).toBe('Ana (001)');
    expect(edited.match.wins).toHaveLength(2);
  });

  it('na mesma direção, só entra se disserem que é outra cartela', () => {
    const match = win(matchWith(calls), '', PHOTO_CARD, line('horizontal'));
    for (const cardId of ['', '002']) {
      expect(maybeSameCard(match, cardId, 'horizontal')).toEqual(match.wins);
      expect(() => win(match, cardId, OTHER_CARD, line('horizontal'))).toThrow('Diga se é outra cartela');
      expect(win(match, cardId, OTHER_CARD, line('horizontal'), true).wins).toHaveLength(2);
    }
    expect(sameCardBlock(match, match.wins)).toMatch(/^Esta cartela já bateu na horizontal, na \d+ª bola\. Cada cartela só ganha uma vez na horizontal\.$/);
    expect(maybeSameCard(match, '', 'vertical')).toEqual([]);
    expect(maybeSameCard(match, '', 'cheia')).toEqual([]);
    // Com os dois números não há o que perguntar.
    const named = win(matchWith(calls), '001', PHOTO_CARD, line('horizontal'));
    expect(maybeSameCard(named, '002', 'horizontal')).toEqual([]);
    expect(maybeSameCard(named, '', 'horizontal')).toEqual(named.wins);
  });

  it('uma só: a dúvida vale para qualquer direção', () => {
    const match = win(matchWith(calls, { oneLinePerCard: true }), '', PHOTO_CARD, line('horizontal'));
    expect(maybeSameCard(match, '', 'vertical')).toEqual(match.wins);
    expect(sameCardBlock(match, match.wins)).toContain('Agora só vale cartela cheia');
    expect(maybeSameCard(match, '', 'cheia')).toEqual([]);
  });

  it('a correção do número respeita a regra', () => {
    const first = win(matchWith(calls), '001', PHOTO_CARD, line('vertical'));
    const both = win(first, '002', OTHER_CARD, line('vertical'));
    expect(editWin(both, '002-vertical', { cardId: '1', playerName: '' })).toMatchObject({
      ok: false, reason: expect.stringContaining('uma vez na vertical') as string,
    });
    expect(editWin(both, '002-vertical', { cardId: '2', playerName: 'Zé' })).toMatchObject({ ok: true });
    expect(editWin(both, '002-vertical', { cardId: '', playerName: '' })).toMatchObject({ ok: true });
  });

  it('duas sem número na mesma bola contam como empate', () => {
    // O B 1 fecha a coluna da 001 e a linha 1 da outra.
    const second = OTHER_CARD.map((number, cell) => (cell === 0 ? 1 : number));
    let match = matchWith([10, 2, 12, 6, 18, 31, 49, 61, 1]);
    match = win(match, '', PHOTO_CARD, line('vertical'));
    match = win(match, '', second, line('horizontal'));
    expect(findTies(match)).toHaveLength(1);
  });
});

describe('empates', () => {
  it('fechar duas linhas na mesma bola não é empate da cartela com ela mesma', () => {
    // O B 10 fecha a coluna B e a linha 1 da 001.
    const numbers = [2, 12, 6, 1, 24, 32, 47, 72, 10];
    let match = matchWith([...numbers, 5]);
    match = win(match, '001', PHOTO_CARD, line('vertical'));
    match = win(match, '1', PHOTO_CARD, line('horizontal'));
    expect(findTies(match)).toEqual([]);
    match = win(match, '003', PHOTO_CARD, line('vertical'));
    expect(findTies(match).map((tie) => tie.wins.map((item) => item.cardId))).toEqual([['001', '003']]);
  });

  it('junta só vitórias do mesmo tipo na mesma bola', () => {
    // 001 fecha a coluna B e 002 fecha a linha 1, as duas com o B 1, na 9ª bola.
    const second = OTHER_CARD.map((number, cell) => (cell === 0 ? 1 : number));
    let match = matchWith([10, 2, 12, 6, 18, 31, 49, 61, 1, 24, 32, 47, 72]);
    match = win(match, '001', PHOTO_CARD, line('vertical'));
    match = win(match, '002', second, line('horizontal'));
    match = win(match, '003', PHOTO_CARD, line('horizontal'));
    const ties = findTies(match);
    expect(ties).toHaveLength(1);
    expect(ties[0]).toMatchObject({ ball: 9, kind: 'linha' });
    expect(ties[0]!.wins.map((item) => item.cardId)).toEqual(['001', '002']);
  });
});
