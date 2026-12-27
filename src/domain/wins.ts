import { cellsOf, isValidCard, type Card, type CardLine } from './card';
import { callOrder } from './match';
import type { Match, Pattern, Win } from './types';

export const PATTERN_LABEL: Record<Pattern, string> = {
  horizontal: 'Horizontal',
  vertical: 'Vertical',
  diagonal: 'Diagonal',
  cheia: 'Cartela cheia',
};

export function allowedPatterns(match: Match): Pattern[] {
  return match.allowDiagonal
    ? ['horizontal', 'vertical', 'diagonal', 'cheia']
    : ['horizontal', 'vertical', 'cheia'];
}

export type CheckResult =
  | { status: 'vazia'; expected: number }
  | { status: 'nao-saiu'; notCalled: number[] }
  | { status: 'incompleta'; missing: number }
  | { status: 'bateu'; closedAtBall: number }
  /** Número fora da coluna da sua letra, ou repetido. */
  | { status: 'invalida' };

/** Números já copiados na linha. O FREE fica de fora. */
const numbersIn = (card: Card, line: CardLine): number[] =>
  cellsOf(line)
    .map((cell) => card[cell])
    .filter((number) => number != null);

/** Confere uma linha da cartela. O que estiver fora dela não conta. */
export function checkLine(match: Match, card: Card, line: CardLine): CheckResult {
  if (!isValidCard(card)) return { status: 'invalida' };
  const cells = cellsOf(line);
  const numbers = numbersIn(card, line);
  if (numbers.length === 0) return { status: 'vazia', expected: cells.length };

  const orders = numbers.map((number) => callOrder(match, number));
  const notCalled = numbers.filter((_, index) => orders[index] === null);
  if (notCalled.length > 0) return { status: 'nao-saiu', notCalled };
  if (numbers.length < cells.length) {
    return { status: 'incompleta', missing: cells.length - numbers.length };
  }
  return { status: 'bateu', closedAtBall: Math.max(...(orders as number[])) };
}

/** Bola que completou a vitória. Recalculada para acompanhar correções. */
export function closedAtBall(match: Match, win: Win): number {
  return Math.max(...win.numbers.map((number) => callOrder(match, number) ?? 0));
}

/** "001", "1" e " 01 " são a mesma cartela. */
export function cardKey(cardId: string): string {
  return cardId
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/(^|\D)0+(?=\d)/g, '$1');
}

const sameNumbers = (one: number[], other: number[]) =>
  one.length === other.length && one.every((number) => other.includes(number));

/**
 * Por que esta cartela não pode ganhar nesta linha, ou null se pode. Vale por
 * cartela, não por pessoa. A mesma vitória nunca entra duas vezes; o limite de
 * uma linha por cartela depende da regra da partida.
 */
export function cardBlock(match: Match, cardId: string, card: Card, line: CardLine): string | null {
  const key = cardKey(cardId);
  if (!key) return null;
  const name = `A cartela ${cardId.trim()}`;
  const wins = match.wins.filter((win) => cardKey(win.cardId) === key);
  const full = wins.some((win) => win.pattern === 'cheia');
  if (full && (line.pattern === 'cheia' || match.oneLinePerCard)) {
    return `${name} já ganhou com cartela cheia.`;
  }
  if (line.pattern === 'cheia') return null;

  const first = wins[0];
  if (first && match.oneLinePerCard) {
    const pattern = PATTERN_LABEL[first.pattern].toLowerCase();
    return `${name} já bateu na ${pattern}, na ${closedAtBall(match, first)}ª bola. Agora só vale cartela cheia.`;
  }
  const numbers = numbersIn(card, line);
  const repeated = wins.find((win) => win.pattern === line.pattern && sameNumbers(win.numbers, numbers));
  return repeated ? `${name} já ganhou com esta linha, na ${closedAtBall(match, repeated)}ª bola.` : null;
}

export type RegisterResult =
  | { ok: true; match: Match; win: Win }
  | { ok: false; reason: string };

export function registerWin(
  match: Match,
  input: {
    id: string;
    now: number;
    cardId: string;
    playerName: string;
    card: Card;
    line: CardLine;
  },
): RegisterResult {
  if (match.finishedAt !== null) {
    return { ok: false, reason: 'A partida já foi encerrada.' };
  }
  if (!cardKey(input.cardId)) {
    return { ok: false, reason: 'Digite o número da cartela.' };
  }
  if (!allowedPatterns(match).includes(input.line.pattern)) {
    return { ok: false, reason: 'A diagonal não vale nesta partida.' };
  }
  const blocked = cardBlock(match, input.cardId, input.card, input.line);
  if (blocked) return { ok: false, reason: blocked };
  if (checkLine(match, input.card, input.line).status !== 'bateu') {
    return { ok: false, reason: 'Esta cartela ainda não bateu.' };
  }
  const win: Win = {
    id: input.id,
    cardId: input.cardId.trim(),
    playerName: input.playerName.trim(),
    pattern: input.line.pattern,
    numbers: numbersIn(input.card, input.line),
    at: input.now,
  };
  return { ok: true, win, match: { ...match, wins: [...match.wins, win] } };
}

export function removeWin(match: Match, winId: string): Match {
  return { ...match, wins: match.wins.filter((win) => win.id !== winId) };
}

export interface Tie {
  ball: number;
  kind: 'linha' | 'cheia';
  wins: Win[];
}

/** Cartelas diferentes que fecharam o mesmo tipo de vitória na mesma bola. */
export function findTies(match: Match): Tie[] {
  const groups = new Map<string, Tie>();
  for (const win of match.wins) {
    const ball = closedAtBall(match, win);
    const kind = win.pattern === 'cheia' ? 'cheia' : 'linha';
    const key = `${kind}-${ball}`;
    const tie = groups.get(key) ?? { ball, kind, wins: [] };
    // Fechar duas linhas de uma vez não é empatar consigo mesma.
    if (!tie.wins.some((item) => cardKey(item.cardId) === cardKey(win.cardId))) tie.wins.push(win);
    groups.set(key, tie);
  }
  return [...groups.values()].filter((tie) => tie.wins.length > 1);
}
