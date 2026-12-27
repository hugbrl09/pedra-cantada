import type { Match, Pattern } from '../domain/types';

export interface AppState {
  matches: Match[];
}

export interface Repository {
  load(): AppState;
  /** Devolve false quando o aparelho recusou a gravação. */
  save(state: AppState): boolean;
}

export const STORAGE_KEY = 'pedra-cantada:v1';
export const BACKUP_KEY = 'pedra-cantada:recuperar';

const PATTERNS: Pattern[] = ['horizontal', 'vertical', 'diagonal', 'cheia'];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;
const isBall = (value: unknown): value is number =>
  isCount(value) && value >= 1 && value <= 90;

/** Partidas salvas antes de a regra virar opção não têm o campo. */
type StoredMatch = Omit<Match, 'oneLinePerCard'> & { oneLinePerCard?: boolean };

function isMatch(value: unknown): value is StoredMatch {
  if (!isObject(value) || !isObject(value.cash)) return false;
  const { calls, wins, tieBreaks, cash } = value;
  return (
    typeof value.id === 'string' &&
    isCount(value.createdAt) &&
    (value.finishedAt === null || isCount(value.finishedAt)) &&
    (value.globeSize === 75 || value.globeSize === 90) &&
    typeof value.allowDiagonal === 'boolean' &&
    (value.oneLinePerCard === undefined || typeof value.oneLinePerCard === 'boolean') &&
    Array.isArray(calls) &&
    calls.every((call) => isObject(call) && isBall(call.number) && isCount(call.at)) &&
    Array.isArray(wins) &&
    wins.every(
      (win) =>
        isObject(win) &&
        typeof win.id === 'string' &&
        typeof win.cardId === 'string' &&
        typeof win.playerName === 'string' &&
        PATTERNS.includes(win.pattern as Pattern) &&
        Array.isArray(win.numbers) &&
        win.numbers.every(isBall),
    ) &&
    Array.isArray(tieBreaks) &&
    tieBreaks.every(
      (item) =>
        isObject(item) &&
        typeof item.id === 'string' &&
        isCount(item.afterBall) &&
        Array.isArray(item.entries) &&
        item.entries.every(
          (entry) =>
            isObject(entry) &&
            typeof entry.name === 'string' &&
            isBall(entry.number),
        ),
    ) &&
    isCount(cash.cardPriceCents) &&
    isCount(cash.cardsSold) &&
    isCount(cash.reservedCents)
  );
}

export function createLocalRepository(storage: Storage): Repository {
  return {
    load() {
      let raw: string | null = null;
      try {
        raw = storage.getItem(STORAGE_KEY);
        if (raw === null) return { matches: [] };
        const data: unknown = JSON.parse(raw);
        if (!isObject(data) || !Array.isArray(data.matches)) {
          throw new Error('formato desconhecido');
        }
        const matches = data.matches.filter(isMatch);
        // Nunca descarta em silêncio: guarda o original antes de seguir.
        if (matches.length !== data.matches.length) {
          storage.setItem(BACKUP_KEY, raw);
        }
        return {
          matches: matches.map((match) => ({ ...match, oneLinePerCard: match.oneLinePerCard ?? false })),
        };
      } catch {
        try {
          if (raw !== null) storage.setItem(BACKUP_KEY, raw);
        } catch {
          // Sem espaço para a cópia: o app ainda precisa abrir.
        }
        return { matches: [] };
      }
    },
    save(state) {
      try {
        storage.setItem(
          STORAGE_KEY,
          JSON.stringify({ version: 1, matches: state.matches }),
        );
        return true;
      } catch {
        return false;
      }
    },
  };
}
