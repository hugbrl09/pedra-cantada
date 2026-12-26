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

/** Confere uma linha da cartela. O que estiver fora dela não conta. */
export function checkLine(match: Match, card: Card, line: CardLine): CheckResult {
  if (!isValidCard(card)) return { status: 'invalida' };
  const cells = cellsOf(line);
  const numbers = cells.map((cell) => card[cell]).filter((number) => number != null);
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

/**
 * A regra vale por cartela, não por pessoa: quem já bateu na horizontal,
 * vertical ou diagonal só volta a ganhar com cartela cheia.
 */
export function cardBlock(
  match: Match,
  cardId: string,
  pattern: Pattern,
): string | null {
  const key = cardKey(cardId);
  if (!key) return null;
  const wins = match.wins.filter((win) => cardKey(win.cardId) === key);
  if (wins.some((win) => win.pattern === 'cheia')) {
    return `A cartela ${cardId.trim()} já ganhou com cartela cheia.`;
  }
  const line = wins[0];
  if (line && pattern !== 'cheia') {
    const name = PATTERN_LABEL[line.pattern].toLowerCase();
    return `A cartela ${cardId.trim()} já bateu na ${name}, na ${closedAtBall(match, line)}ª bola. Agora só vale cartela cheia.`;
  }
  return null;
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
  const blocked = cardBlock(match, input.cardId, input.line.pattern);
  if (blocked) return { ok: false, reason: blocked };
  if (checkLine(match, input.card, input.line).status !== 'bateu') {
    return { ok: false, reason: 'Esta cartela ainda não bateu.' };
  }
  const win: Win = {
    id: input.id,
    cardId: input.cardId.trim(),
    playerName: input.playerName.trim(),
    pattern: input.line.pattern,
    numbers: cellsOf(input.line).map((cell) => input.card[cell]!),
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

/** Vitórias do mesmo tipo fechadas na mesma bola. */
export function findTies(match: Match): Tie[] {
  const groups = new Map<string, Tie>();
  for (const win of match.wins) {
    const ball = closedAtBall(match, win);
    const kind = win.pattern === 'cheia' ? 'cheia' : 'linha';
    const key = `${kind}-${ball}`;
    const tie = groups.get(key) ?? { ball, kind, wins: [] };
    tie.wins.push(win);
    groups.set(key, tie);
  }
  return [...groups.values()].filter((tie) => tie.wins.length > 1);
}
