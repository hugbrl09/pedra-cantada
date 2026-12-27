import type { ReactNode } from 'react';
import { ballLabel } from '../domain/match';
import { BigBall } from './BigBall';

interface LastBallsProps {
  /** Em ordem de saída. */
  calls: number[];
  empty: string;
  action?: ReactNode;
}

/** A última bola bem grande e as cinco antes dela. */
export function LastBalls({ calls, empty, action }: LastBallsProps) {
  const last = calls.at(-1);
  const previous = calls.slice(-6, -1).reverse();
  return (
    <section className="last" aria-label="Última bola">
      <div className="last-top">
        <div aria-live="polite">
          {last === undefined ? (
            <p className="last-empty">{empty}</p>
          ) : (
            // A chave refaz o elemento, e com ele a batida do carimbo.
            <div key={last} className="last-ball">
              <BigBall number={last} />
            </div>
          )}
        </div>
        {action}
      </div>
      {previous.length > 0 && (
        <ol className="previous" aria-label="Bolas anteriores">
          <li className="previous-title" aria-hidden="true">
            Antes dela
          </li>
          {previous.map((number) => (
            <li key={number} aria-label={ballLabel(number)}>
              {number}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
