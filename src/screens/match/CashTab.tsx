import { useState } from 'react';
import { CountField, MoneyField } from '../../components/Fields';
import { collectedCents, formatBRL, prizeCents, splitPrize } from '../../domain/cash';
import type { CashBox } from '../../domain/types';
import type { TabProps } from '../MatchScreen';

export function CashTab({ match, update }: TabProps) {
  const { cash } = match;
  const fullWinners = match.wins.filter((win) => win.pattern === 'cheia').length;
  const [winners, setWinners] = useState(Math.max(1, fullWinners));

  const change = (part: Partial<CashBox>) =>
    update((current) => ({ ...current, cash: { ...current.cash, ...part } }));

  const prize = prizeCents(cash);
  const exact = splitPrize(prize, winners);
  const whole = splitPrize(prize, winners, 100);

  return (
    <div className="page-tab">
      <MoneyField
        label="Preço da cartela"
        cents={cash.cardPriceCents}
        onChange={(cardPriceCents) => change({ cardPriceCents })}
      />
      <CountField
        label="Cartelas vendidas"
        value={cash.cardsSold}
        onChange={(cardsSold) => change({ cardsSold })}
      />
      <MoneyField
        label="Separar para outros prêmios ou gastos"
        cents={cash.reservedCents}
        onChange={(reservedCents) => change({ reservedCents })}
      />

      <dl className="totals">
        <div>
          <dt>Arrecadado</dt>
          <dd>{formatBRL(collectedCents(cash))}</dd>
        </div>
        <div className="totals-main">
          <dt>Prêmio da cartela cheia</dt>
          <dd>{formatBRL(prize)}</dd>
        </div>
      </dl>
      {cash.reservedCents > collectedCents(cash) && (
        <p className="field-error">O valor separado é maior que o arrecadado.</p>
      )}

      <CountField label="Dividir entre quantas pessoas" value={winners} min={1} onChange={setWinners} />
      {winners > 1 && prize > 0 && (
        <p className="split" role="status">
          <strong>{formatBRL(exact.eachCents)} para cada</strong>
          {exact.leftoverCents > 0 && `, e sobram ${formatBRL(exact.leftoverCents)}`}.
          {whole.eachCents !== exact.eachCents &&
            ` Sem moedas: ${formatBRL(whole.eachCents)} para cada, e sobram ${formatBRL(whole.leftoverCents)}.`}
        </p>
      )}
    </div>
  );
}
