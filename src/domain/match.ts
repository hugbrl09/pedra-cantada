import {
  LETTERS,
  type CashBox,
  type GlobeSize,
  type Letter,
  type Match,
  type Rules,
} from './types';

/** Maior número impresso nas cartelas 5x5 com FREE. */
export const CARD_MAX = 75;
const PER_LETTER = 15;

export function letterOf(number: number): Letter | null {
  if (number < 1 || number > CARD_MAX) return null;
  return LETTERS[Math.floor((number - 1) / PER_LETTER)] ?? null;
}

/** "B 7", ou só "82" para bolas que não existem nas cartelas. */
export function ballLabel(number: number): string {
  const letter = letterOf(number);
  return letter ? `${letter} ${number}` : String(number);
}

export function numbersOf(letter: Letter): number[] {
  const first = LETTERS.indexOf(letter) * PER_LETTER + 1;
  return Array.from({ length: PER_LETTER }, (_, index) => first + index);
}

export function globeNumbers(size: GlobeSize): number[] {
  return Array.from({ length: size }, (_, index) => index + 1);
}

export function isInGlobe(match: Match, number: number): boolean {
  return Number.isInteger(number) && number >= 1 && number <= match.globeSize;
}

export interface NewMatchInput extends Rules {
  id: string;
  now: number;
  globeSize: GlobeSize;
  cash: CashBox;
}

export function createMatch(input: NewMatchInput): Match {
  return {
    id: input.id,
    createdAt: input.now,
    finishedAt: null,
    globeSize: input.globeSize,
    allowDiagonal: input.allowDiagonal,
    oneLinePerCard: input.oneLinePerCard,
    calls: [],
    wins: [],
    tieBreaks: [],
    cash: input.cash,
  };
}

/** Posição de saída (1 = primeira bola), ou null se ainda não saiu. */
export function callOrder(match: Match, number: number): number | null {
  const index = match.calls.findIndex((call) => call.number === number);
  return index === -1 ? null : index + 1;
}

export type CallResult =
  | { status: 'marcada'; match: Match }
  | { status: 'repetida'; order: number; at: number }
  | { status: 'recusada' };

export function callNumber(
  match: Match,
  number: number,
  now: number,
): CallResult {
  if (match.finishedAt !== null || !isInGlobe(match, number)) {
    return { status: 'recusada' };
  }
  const order = callOrder(match, number);
  if (order !== null) {
    return { status: 'repetida', order, at: match.calls[order - 1]!.at };
  }
  return {
    status: 'marcada',
    match: { ...match, calls: [...match.calls, { number, at: now }] },
  };
}

export type UncallResult =
  | { status: 'desmarcada'; match: Match }
  /** Alguma vitória registrada depende deste número. */
  | { status: 'em-uso'; cardId: string }
  | { status: 'recusada' };

export function uncallNumber(match: Match, number: number): UncallResult {
  if (match.finishedAt !== null || callOrder(match, number) === null) {
    return { status: 'recusada' };
  }
  const win = match.wins.find((item) => item.numbers.includes(number));
  if (win) return { status: 'em-uso', cardId: win.cardId };
  return {
    status: 'desmarcada',
    match: {
      ...match,
      calls: match.calls.filter((call) => call.number !== number),
    },
  };
}

export function remainingNumbers(match: Match): number[] {
  const called = new Set(match.calls.map((call) => call.number));
  return globeNumbers(match.globeSize).filter((number) => !called.has(number));
}

/** Para quando aparece uma bola acima de 75 com a partida já andando. */
export function expandGlobe(match: Match): Match {
  return match.finishedAt === null ? { ...match, globeSize: 90 } : match;
}

export function finishMatch(match: Match, now: number): Match {
  return match.finishedAt === null ? { ...match, finishedAt: now } : match;
}

export function reopenMatch(match: Match): Match {
  return { ...match, finishedAt: null };
}
