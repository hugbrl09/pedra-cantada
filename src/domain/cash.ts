import type { CashBox } from './types';

export function collectedCents(cash: CashBox): number {
  return cash.cardPriceCents * cash.cardsSold;
}

export function prizeCents(cash: CashBox): number {
  return Math.max(0, collectedCents(cash) - cash.reservedCents);
}

export interface Split {
  eachCents: number;
  leftoverCents: number;
}

/**
 * Divide o prêmio. `unitCents` = 100 divide só em reais inteiros, que é o que
 * dá para pagar em notas sem moedas de centavo.
 */
export function splitPrize(
  totalCents: number,
  winners: number,
  unitCents = 1,
): Split {
  if (winners < 1) return { eachCents: 0, leftoverCents: totalCents };
  const eachCents = Math.floor(totalCents / winners / unitCents) * unitCents;
  return { eachCents, leftoverCents: totalCents - eachCents * winners };
}

const BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatBRL(cents: number): string {
  return BRL.format(cents / 100);
}

/** Aceita "5", "5,50", "R$ 1.250,00". Devolve null se não for um valor. */
export function parseBRL(text: string): number | null {
  const clean = text.replace(/[R$\s]/g, '');
  if (clean === '') return 0;
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(clean)) {
    // Teclados de alguns celulares só oferecem ponto: "5.50".
    if (!/^\d+\.\d{1,2}$/.test(clean)) return null;
    return Math.round(Number(clean) * 100);
  }
  const [whole = '0', cents = ''] = clean.replace(/\./g, '').split(',');
  return Number(whole) * 100 + Number(cents.padEnd(2, '0'));
}
