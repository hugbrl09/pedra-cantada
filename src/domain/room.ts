import { CARD_MAX } from './match';
import type { GlobeSize, Match, Pattern } from './types';
import { closedAtBall } from './wins';

/**
 * O que o celular de quem marca, o servidor e quem assiste combinam entre si.
 * Usado pelos dois lados, então nada aqui depende de navegador nem de servidor.
 */

export interface RoomWin {
  id: string;
  pattern: Pattern;
  /** Em qual bola fechou (1 = primeira). */
  ball: number;
}

/** Tudo o que sai do celular de quem marca. Nomes, cartelas e dinheiro ficam. */
export interface RoomState {
  matchId: string;
  globeSize: GlobeSize;
  finished: boolean;
  /** Em ordem de saída. */
  calls: number[];
  wins: RoomWin[];
}

export type HostMessage =
  | { type: 'host'; token: string }
  /** Vai sempre a partida inteira: quem perdeu um aviso se acerta no próximo. */
  | { type: 'state'; state: RoomState | null }
  | { type: 'end' };

export type RoomMessage =
  | { type: 'state'; state: RoomState | null }
  /** Só para quem marca. */
  | { type: 'people'; count: number }
  /** Vem antes de fechar: o corte da conexão sozinho pode demorar a chegar. */
  | { type: 'ended' };

/** Motivos que encerram de vez. Qualquer outro é queda, e vale tentar de novo. */
export const ROOM_CLOSE = { denied: 4403, missing: 4404, ended: 4410, full: 4429 } as const;
export const isFinalClose = (code: number): boolean =>
  Object.values<number>(ROOM_CLOSE).includes(code);

const CODE_LENGTH = 6;
const MAX_WINS = 50;
const PATTERNS: Pattern[] = ['horizontal', 'vertical', 'diagonal', 'cheia'];

/** Seis números, sem começar com zero. `random` devolve de 0 até menos de 1. */
export const createRoomCode = (random: () => number): string =>
  String(100_000 + Math.floor(random() * 900_000));

/** Aceita "482 915", "482-915" e o que mais vier junto. */
export function parseRoomCode(text: string): string | null {
  const digits = text.replace(/\D/g, '');
  return digits.length === CODE_LENGTH && !digits.startsWith('0') ? digits : null;
}

export const formatRoomCode = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`;

export function toRoomState(match: Match): RoomState {
  return {
    matchId: match.id,
    globeSize: match.globeSize,
    finished: match.finishedAt !== null,
    calls: match.calls.map((call) => call.number),
    wins: match.wins
      .slice(-MAX_WINS)
      .map((win) => ({ id: win.id, pattern: win.pattern, ball: closedAtBall(match, win) })),
  };
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 60;
const isBetween = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max;

/** Confere e copia só os campos conhecidos. */
export function parseRoomState(value: unknown): RoomState | null {
  if (!isObject(value)) return null;
  const { matchId, globeSize, finished, calls, wins } = value;
  if (!isId(matchId) || typeof finished !== 'boolean') return null;
  if (globeSize !== CARD_MAX && globeSize !== 90) return null;
  if (!Array.isArray(calls) || !calls.every((number) => isBetween(number, globeSize))) return null;
  if (new Set(calls).size !== calls.length) return null;
  if (!Array.isArray(wins) || wins.length > MAX_WINS) return null;
  const known: RoomWin[] = [];
  for (const win of wins) {
    if (!isObject(win) || !isId(win.id) || !isBetween(win.ball, calls.length)) return null;
    const pattern = PATTERNS.find((item) => item === win.pattern);
    if (!pattern) return null;
    known.push({ id: win.id, pattern, ball: win.ball });
  }
  return { matchId, globeSize, finished, calls, wins: known };
}

function parseJson(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
}

function parseStateMessage(value: Record<string, unknown>): { type: 'state'; state: RoomState | null } | null {
  if (value.state === null) return { type: 'state', state: null };
  const state = parseRoomState(value.state);
  return state && { type: 'state', state };
}

export function parseHostMessage(text: string): HostMessage | null {
  const value = parseJson(text);
  if (value?.type === 'host' && typeof value.token === 'string') return { type: 'host', token: value.token };
  if (value?.type === 'state') return parseStateMessage(value);
  return value?.type === 'end' ? { type: 'end' } : null;
}

export function parseRoomMessage(text: string): RoomMessage | null {
  const value = parseJson(text);
  if (value?.type === 'state') return parseStateMessage(value);
  if (value?.type === 'people' && typeof value.count === 'number') {
    return { type: 'people', count: value.count };
  }
  return value?.type === 'ended' ? { type: 'ended' } : null;
}

/** Vitórias que apareceram agora. Quem acabou de entrar não vê as antigas. */
export function newWins(before: RoomState | null, after: RoomState | null): RoomWin[] {
  if (!before || !after || before.matchId !== after.matchId) return [];
  return after.wins.filter((win) => !before.wins.some((item) => item.id === win.id));
}

/** A bola que acabou de sair. Não há quando alguém chega, volta ou desfaz. */
export function newBall(before: RoomState | null, after: RoomState | null): number | null {
  if (!before || !after || after.finished) return null;
  const known = before.matchId === after.matchId ? before.calls.length : 0;
  return after.calls.length > known ? after.calls.at(-1)! : null;
}
