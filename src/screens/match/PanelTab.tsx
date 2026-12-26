import { useState } from 'react';
import { vibrate } from '../../app/device';
import { formatTime } from '../../app/format';
import { BigBall } from '../../components/BigBall';
import { Board, type CellMark } from '../../components/Board';
import { Dialog } from '../../components/Dialog';
import { ballLabel, callNumber, callOrder, expandGlobe, uncallNumber } from '../../domain/match';
import type { TabProps } from '../MatchScreen';

type Alert =
  | { kind: 'repetida'; number: number; order: number; at: number }
  | { kind: 'em-uso'; number: number; cardId: string };

export function PanelTab({ match, update, show }: TabProps) {
  const [alert, setAlert] = useState<Alert | null>(null);
  const finished = match.finishedAt !== null;
  const last = match.calls.at(-1);
  const previous = match.calls.slice(-6, -1).reverse();

  const tap = (number: number) => {
    const result = callNumber(match, number, Date.now());
    if (result.status === 'marcada') {
      vibrate(30);
      // Reaplica sobre o estado atual: dois toques rápidos não se atropelam.
      update((current) => {
        const applied = callNumber(current, number, Date.now());
        return applied.status === 'marcada' ? applied.match : current;
      });
    } else if (result.status === 'repetida') {
      vibrate([120, 60, 120]);
      setAlert({ kind: 'repetida', number, order: result.order, at: result.at });
    } else {
      // Partida encerrada: ainda dá para consultar.
      const order = callOrder(match, number);
      if (order !== null) {
        setAlert({ kind: 'repetida', number, order, at: match.calls[order - 1]!.at });
      }
    }
  };

  const uncall = (number: number) => {
    const result = uncallNumber(match, number);
    if (result.status === 'em-uso') {
      setAlert({ kind: 'em-uso', number, cardId: result.cardId });
      return;
    }
    update((current) => {
      const applied = uncallNumber(current, number);
      return applied.status === 'desmarcada' ? applied.match : current;
    });
    setAlert(null);
  };

  const markOf = (number: number): CellMark => {
    if (number === last?.number) return 'ultima';
    return callOrder(match, number) === null ? 'nada' : 'saiu';
  };

  return (
    <>
      <div className="panel">
        <section className="last" aria-label="Última bola">
          <div className="last-top">
            <div aria-live="polite">
              {last ? (
                // A chave refaz o elemento, e com ele a batida do carimbo.
                <div key={last.number} className="last-ball">
                  <BigBall number={last.number} />
                </div>
              ) : (
                <p className="last-empty">Toque na bola que saiu</p>
              )}
            </div>
            {last && !finished && (
              <button
                type="button"
                className="button button-small"
                aria-label={`Desfazer ${ballLabel(last.number)}`}
                onClick={() => uncall(last.number)}
              >
                Desfazer
              </button>
            )}
          </div>
          {previous.length > 0 && (
            <ol className="previous" aria-label="Bolas anteriores">
              <li className="previous-title" aria-hidden="true">
                Antes dela
              </li>
              {previous.map((call) => (
                <li key={call.number} aria-label={ballLabel(call.number)}>
                  {call.number}
                </li>
              ))}
            </ol>
          )}
        </section>

        <div>
          <Board globeSize={match.globeSize} markOf={markOf} onTap={tap} />

          {match.globeSize === 75 && !finished && (
            <button type="button" className="link" onClick={() => update(expandGlobe)}>
              Saiu uma bola acima de 75? Mudar para 90 bolas
            </button>
          )}
        </div>
      </div>

      {alert?.kind === 'repetida' && (
        <Dialog tone="alerta" title="Já saiu!" onClose={() => setAlert(null)}>
          <p className="alert-ball">
            <BigBall number={alert.number} />
          </p>
          <p>
            Foi a <strong>{alert.order}ª bola</strong>, às {formatTime(alert.at)}.
            {!finished && ' Se ela saiu de novo, deixe fora do globo.'}
          </p>
          <div className="dialog-actions dialog-actions-stack">
            <button type="button" className="button button-primary button-large" onClick={() => setAlert(null)}>
              Entendi
            </button>
            {!finished && (
              <button type="button" className="link" onClick={() => uncall(alert.number)}>
                Foi marcada por engano: desmarcar
              </button>
            )}
          </div>
        </Dialog>
      )}

      {alert?.kind === 'em-uso' && (
        <Dialog title={`${ballLabel(alert.number)} faz parte de uma vitória`} onClose={() => setAlert(null)}>
          <p>
            A cartela {alert.cardId} ganhou usando esta bola. Para desmarcar, remova antes a vitória em
            Ganhadores.
          </p>
          <div className="dialog-actions">
            <button type="button" className="button" onClick={() => setAlert(null)}>
              Fechar
            </button>
            <button type="button" className="button button-primary" onClick={() => show('ganhadores')}>
              Ver ganhadores
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
