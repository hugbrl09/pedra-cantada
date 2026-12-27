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

/** O que identifica uma vitória: a cartela, se foi dita, e os números da linha. */
type Claim = Pick<Win, 'cardId' | 'pattern' | 'numbers'>;

/**
 * Por que esta vitória não pode entrar, ou null se pode. Vale por cartela, não
 * por pessoa. A mesma linha nunca entra duas vezes; o limite de uma linha por
 * cartela depende da regra da partida.
 */
function winBlock(match: Match, { cardId, pattern, numbers }: Claim): string | null {
  const key = cardKey(cardId);
  const name = `A cartela ${cardId.trim()}`;
  const own = key ? match.wins.filter((win) => cardKey(win.cardId) === key) : [];
  if (own.some((win) => win.pattern === 'cheia') && (pattern === 'cheia' || match.oneLinePerCard)) {
    return `${name} já ganhou com cartela cheia.`;
  }
  const first = own[0];
  if (first && match.oneLinePerCard && pattern !== 'cheia') {
    const label = PATTERN_LABEL[first.pattern].toLowerCase();
    return `${name} já bateu na ${label}, na ${closedAtBall(match, first)}ª bola. Agora só vale cartela cheia.`;
  }
  // Sem o número da cartela, os números da linha dizem se é a mesma.
  const repeated = match.wins.find(
    (win) =>
      win.pattern === pattern &&
      sameNumbers(win.numbers, numbers) &&
      (!key || !cardKey(win.cardId) || cardKey(win.cardId) === key),
  );
  if (!repeated) return null;
  const ball = closedAtBall(match, repeated);
  if (key && cardKey(repeated.cardId) === key) return `${name} já ganhou com esta linha, na ${ball}ª bola.`;
  return `Esta ${pattern === 'cheia' ? 'cartela' : 'linha'} já foi registrada, na ${ball}ª bola.`;
}

export const cardBlock = (match: Match, cardId: string, card: Card, line: CardLine): string | null =>
  winBlock(match, { cardId, pattern: line.pattern, numbers: numbersIn(card, line) });

/** Com o limite de uma linha por cartela, só o número diz se ela já ganhou. */
export const needsCardId = (match: Match, cardId: string): boolean =>
  match.oneLinePerCard && !cardKey(cardId);

export function winnerName({ playerName, cardId }: Win): string {
  if (playerName) return cardId ? `${playerName} (${cardId})` : playerName;
  return cardId ? `Cartela ${cardId}` : 'Cartela sem número';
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
  if (needsCardId(match, input.cardId)) {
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

/** Completa ou corrige de quem foi a vitória. */
export function editWin(
  match: Match,
  winId: string,
  input: { cardId: string; playerName: string },
): RegisterResult {
  const current = match.wins.find((win) => win.id === winId);
  if (!current) return { ok: false, reason: 'Esta vitória foi removida.' };
  if (needsCardId(match, input.cardId)) return { ok: false, reason: 'Digite o número da cartela.' };
  const win = { ...current, cardId: input.cardId.trim(), playerName: input.playerName.trim() };
  if (cardKey(win.cardId) !== cardKey(current.cardId)) {
    const blocked = winBlock(removeWin(match, winId), win);
    if (blocked) return { ok: false, reason: blocked };
  }
  return { ok: true, win, match: { ...match, wins: match.wins.map((item) => (item === current ? win : item)) } };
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
    // Fechar duas linhas de uma vez não é empatar consigo mesma. Sem o número,
    // não dá para saber, então conta como outra cartela.
    const card = cardKey(win.cardId);
    if (!card || !tie.wins.some((item) => cardKey(item.cardId) === card)) tie.wins.push(win);
    groups.set(key, tie);
  }
  return [...groups.values()].filter((tie) => tie.wins.length > 1);
}
