import { useState } from 'react';
import { formatTime, plural } from '../../app/format';
import { Choice } from '../../components/Fields';
import { ballLabel, remainingNumbers } from '../../domain/match';
import type { TabProps } from '../MatchScreen';

type View = 'fora' | 'dentro' | 'ordem';

export function BallsTab({ match }: TabProps) {
  const [view, setView] = useState<View>('fora');
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set());

  const called = match.calls.map((call) => call.number).sort((a, b) => a - b);
  const remaining = remainingNumbers(match);
  const numbers = view === 'fora' ? called : remaining;
  const missing = numbers.filter((number) => !seen.has(number));

  const toggle = (number: number) => {
    const next = new Set(seen);
    if (!next.delete(number)) next.add(number);
    setSeen(next);
  };

  return (
    <div className="page-tab">
      <Choice
        label="O que mostrar"
        value={view}
        options={[
          { value: 'fora', label: `Fora do globo (${called.length})` },
          { value: 'dentro', label: `No globo (${remaining.length})` },
          { value: 'ordem', label: 'Ordem de saída' },
        ]}
        onChange={(next) => {
          setView(next);
          setSeen(new Set());
        }}
      />

      {view === 'ordem' ? (
        match.calls.length === 0 ? (
          <p className="empty">Nenhuma bola saiu ainda.</p>
        ) : (
          <ol className="order">
            {match.calls.map((call, index) => (
              <li key={call.number}>
                <span className="order-position">{index + 1}ª</span>
                <strong>{ballLabel(call.number)}</strong>
                <span className="order-time">{formatTime(call.at)}</span>
              </li>
            ))}
          </ol>
        )
      ) : numbers.length === 0 ? (
        <p className="empty">
          {view === 'fora' ? 'Nenhuma bola saiu ainda.' : 'Todas as bolas já saíram.'}
        </p>
      ) : (
        <>
          <p>
            {view === 'fora'
              ? 'Estas bolas já saíram e devem estar na mesa. Toque em cada uma que encontrar.'
              : 'Estas bolas ainda não saíram e devem estar no globo. Toque em cada uma que encontrar.'}
          </p>
          <div className="balls">
            {numbers.map((number) => (
              <button
                key={number}
                type="button"
                className="ball"
                aria-pressed={seen.has(number)}
                onClick={() => toggle(number)}
              >
                {ballLabel(number)}
              </button>
            ))}
          </div>
          {seen.size > 0 && (
            <div className="verdict verdict-neutro">
              <div role="status">
                <strong>
                  {missing.length === 0
                    ? 'Todas encontradas'
                    : `${missing.length === 1 ? 'Falta' : 'Faltam'} ${plural(missing.length, 'bola', 'bolas')}`}
                </strong>
                <p>
                  {missing.length > 0 && missing.length <= 10 && `${missing.map(ballLabel).join(', ')}. `}
                  {missing.length > 0 &&
                    (view === 'fora'
                      ? 'Se não estiverem na mesa, podem ter voltado para o globo.'
                      : 'Se não estiverem no globo, podem ter se perdido.')}
                </p>
              </div>
              <div className="verdict-actions">
                <button type="button" className="button button-small" onClick={() => setSeen(new Set())}>
                  Recomeçar
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
