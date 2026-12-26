import { callOrder } from './match';
import type { Match, TieBreak, TieBreakEntry } from './types';

export type TieBreakResult =
  | { status: 'venceu'; winner: TieBreakEntry }
  | { status: 'empate'; number: number; entries: TieBreakEntry[] };

/** Pedra maior: quem tirou o maior número leva. */
export function tieBreakResult(entries: TieBreakEntry[]): TieBreakResult | null {
  if (entries.length < 2) return null;
  const highest = Math.max(...entries.map((entry) => entry.number));
  const top = entries.filter((entry) => entry.number === highest);
  return top.length === 1
    ? { status: 'venceu', winner: top[0]! }
    : { status: 'empate', number: highest, entries: top };
}

export interface BallsAfterTieBreak {
  /** Ainda não tinham sido chamadas: voltam para o globo. */
  returnToGlobe: number[];
  /** Já tinham sido chamadas e estavam no globo por engano. */
  keepOut: number[];
}

export function ballsAfterTieBreak(
  match: Match,
  numbers: number[],
): BallsAfterTieBreak {
  const unique = [...new Set(numbers)].sort((a, b) => a - b);
  return {
    returnToGlobe: unique.filter((number) => callOrder(match, number) === null),
    keepOut: unique.filter((number) => callOrder(match, number) !== null),
  };
}

/** Guarda o desempate sem mexer nas bolas chamadas. */
export function saveTieBreak(match: Match, tieBreak: TieBreak): Match {
  return { ...match, tieBreaks: [...match.tieBreaks, tieBreak] };
}
