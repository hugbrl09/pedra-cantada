import { callOrder, isInGlobe, letterOf } from './match';
import {
  LETTERS,
  type Letter,
  type Match,
  type Pattern,
  type Win,
} from './types';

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

export interface CardCheck {
  pattern: Pattern;
  /** Números lidos da cartela, sem o FREE. */
  numbers: number[];
  /** Se a linha passa pelo FREE do meio. */
  withFree: boolean;
}

export type CheckResult =
  | { status: 'vazia'; expected: number }
  /** Os números não formam o desenho escolhido: provável erro de toque. */
  | { status: 'desenho-errado'; reason: string }
  | { status: 'nao-saiu'; notCalled: number[] }
  | { status: 'incompleta'; missing: number }
  | { status: 'bateu'; closedAtBall: number };

/**
 * Com globo de 75 dá para conferir as letras. Com 90 não se sabe como a
 * cartela divide as colunas, então só a quantidade é conferida.
 */
function checksLetters(match: Match): boolean {
  return match.globeSize === 75;
}

/** A pessoa precisa dizer se a linha passa pelo FREE, ou dá para saber? */
export function asksAboutFree(match: Match, pattern: Pattern): boolean {
  if (pattern === 'horizontal') return true;
  return pattern === 'vertical' && !checksLetters(match);
}

export function expectedNumbers(match: Match, check: CardCheck): number {
  switch (check.pattern) {
    case 'cheia':
      return 24;
    case 'diagonal':
      return 4;
    case 'horizontal':
      return check.withFree ? 4 : 5;
    case 'vertical': {
      if (!checksLetters(match)) return check.withFree ? 4 : 5;
      const [first] = check.numbers;
      return first !== undefined && letterOf(first) === 'N' ? 4 : 5;
    }
  }
}

function countByLetter(numbers: number[]): Record<Letter, number> {
  const counts: Record<Letter, number> = { B: 0, I: 0, N: 0, G: 0, O: 0 };
  for (const number of numbers) {
    const letter = letterOf(number);
    if (letter) counts[letter] += 1;
  }
  return counts;
}

function shapeProblem(match: Match, check: CardCheck): string | null {
  if (!checksLetters(match)) return null;
  const counts = countByLetter(check.numbers);
  const used = LETTERS.filter((letter) => counts[letter] > 0);

  switch (check.pattern) {
    case 'horizontal':
    case 'diagonal': {
      const name = check.pattern === 'horizontal' ? 'horizontal' : 'diagonal';
      const repeated = used.find((letter) => counts[letter] > 1);
      if (repeated) {
        return `Na ${name} só cabe um número de cada letra. Há ${counts[repeated]} na letra ${repeated}.`;
      }
      const passesFree = check.pattern === 'diagonal' || check.withFree;
      if (passesFree && counts.N > 0) {
        return 'Passando pelo FREE, essa linha não tem número na letra N.';
      }
      return null;
    }
    case 'vertical':
      return used.length > 1
        ? `Na vertical todos são da mesma letra. Há números em ${used.join(', ')}.`
        : null;
    case 'cheia': {
      const over = used.find(
        (letter) => counts[letter] > (letter === 'N' ? 4 : 5),
      );
      return over
        ? `A coluna ${over} tem ${over === 'N' ? 4 : 5} números, e há ${counts[over]} marcados.`
        : null;
    }
  }
}

export function checkCard(match: Match, check: CardCheck): CheckResult {
  const numbers = [...new Set(check.numbers)].filter((number) =>
    isInGlobe(match, number),
  );
  const clean = { ...check, numbers };
  const expected = expectedNumbers(match, clean);
  if (numbers.length === 0) return { status: 'vazia', expected };

  const reason = shapeProblem(match, clean);
  if (reason) return { status: 'desenho-errado', reason };
  if (numbers.length > expected) {
    return {
      status: 'desenho-errado',
      reason: `São ${expected} números, e há ${numbers.length} marcados.`,
    };
  }

  const orders = numbers.map((number) => callOrder(match, number));
  const notCalled = numbers.filter((_, index) => orders[index] === null);
  if (notCalled.length > 0) return { status: 'nao-saiu', notCalled };
  if (numbers.length < expected) {
    return { status: 'incompleta', missing: expected - numbers.length };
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
  input: CardCheck & {
    id: string;
    now: number;
    cardId: string;
    playerName: string;
  },
): RegisterResult {
  if (match.finishedAt !== null) {
    return { ok: false, reason: 'A partida já foi encerrada.' };
  }
  if (!cardKey(input.cardId)) {
    return { ok: false, reason: 'Digite o número da cartela.' };
  }
  if (!allowedPatterns(match).includes(input.pattern)) {
    return { ok: false, reason: 'A diagonal não vale nesta partida.' };
  }
  const blocked = cardBlock(match, input.cardId, input.pattern);
  if (blocked) return { ok: false, reason: blocked };
  if (checkCard(match, input).status !== 'bateu') {
    return { ok: false, reason: 'Esta cartela ainda não bateu.' };
  }
  const win: Win = {
    id: input.id,
    cardId: input.cardId.trim(),
    playerName: input.playerName.trim(),
    pattern: input.pattern,
    numbers: [...new Set(input.numbers)],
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
