export const LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;
export type Letter = (typeof LETTERS)[number];

/** Quantidade de bolas no globo. As cartelas da família vão até 75. */
export type GlobeSize = 75 | 90;

export type LinePattern = 'horizontal' | 'vertical' | 'diagonal';
export type Pattern = LinePattern | 'cheia';

export interface Call {
  number: number;
  /** Momento em que foi chamada (epoch ms). */
  at: number;
}

export interface Win {
  id: string;
  /** Número impresso na cartela, do jeito que foi digitado. */
  cardId: string;
  playerName: string;
  pattern: Pattern;
  /** Números conferidos. O FREE fica de fora. */
  numbers: number[];
  at: number;
}

export interface TieBreakEntry {
  name: string;
  number: number;
}

export interface TieBreak {
  id: string;
  at: number;
  /** Quantas bolas já tinham sido chamadas quando o desempate aconteceu. */
  afterBall: number;
  entries: TieBreakEntry[];
}

export interface CashBox {
  cardPriceCents: number;
  cardsSold: number;
  /** Parte do dinheiro que não vai para a cartela cheia. */
  reservedCents: number;
}

/** O que os organizadores decidem e pode mudar com a partida andando. */
export interface Rules {
  allowDiagonal: boolean;
  /**
   * Ligada, a cartela ganha com uma linha só. Desligada, ganha uma vez em cada
   * direção: uma na horizontal e uma na vertical. Cartela cheia vale sempre.
   */
  oneLinePerCard: boolean;
}

export interface Match extends Rules {
  id: string;
  createdAt: number;
  finishedAt: number | null;
  globeSize: GlobeSize;
  /** Em ordem de saída. */
  calls: Call[];
  wins: Win[];
  tieBreaks: TieBreak[];
  cash: CashBox;
}
