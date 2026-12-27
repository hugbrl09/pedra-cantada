import { useCallback, useState } from 'react';
import { vibrate } from '../../app/device';
import { formatTime } from '../../app/format';
import { BallShow } from '../../components/BallShow';
import { BigBall } from '../../components/BigBall';
import { Board, type CellMark } from '../../components/Board';
import { Dialog } from '../../components/Dialog';
import { LastBalls } from '../../components/LastBalls';
import { OpenRoomLink } from '../../components/RoomInvite';
import { ballLabel, callNumber, callOrder, expandGlobe, uncallNumber } from '../../domain/match';
import { winnerName } from '../../domain/wins';
import type { TabProps } from '../MatchScreen';

/** Mais curto que na sala: quem marca precisa do painel de volta. */
const BALL_MS = 1_800;

type Alert =
  | { kind: 'repetida'; number: number; order: number; at: number }
  | { kind: 'em-uso'; number: number; winner: string };

export function PanelTab({ match, update, show }: TabProps) {
  const [alert, setAlert] = useState<Alert | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const hideBall = useCallback(() => setShown(null), []);
  const finished = match.finishedAt !== null;
  const last = match.calls.at(-1);

  const tap = (number: number) => {
    const result = callNumber(match, number, Date.now());
    if (result.status === 'marcada') {
      vibrate(30);
      setShown(number);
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
      setAlert({ kind: 'em-uso', number, winner: winnerName(result.win) });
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
        <LastBalls
          calls={match.calls.map((call) => call.number)}
          empty="Toque na bola que saiu"
          action={
            last && !finished ? (
              <button
                type="button"
                className="button button-small"
                aria-label={`Desfazer ${ballLabel(last.number)}`}
                onClick={() => uncall(last.number)}
              >
                Desfazer
              </button>
            ) : null
          }
        />

        <div>
          <Board globeSize={match.globeSize} markOf={markOf} onTap={tap} />

          {match.globeSize === 75 && !finished && (
            <button type="button" className="link" onClick={() => update(expandGlobe)}>
              Saiu uma bola acima de 75? Mudar para 90 bolas
            </button>
          )}
          {!finished && <OpenRoomLink />}
        </div>
      </div>

      {shown !== null && (
        <BallShow key={match.calls.length} number={shown} ms={BALL_MS} onDone={hideBall} />
      )}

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
            {alert.winner} ganhou usando esta bola. Para desmarcar, remova antes a vitória em Ganhadores.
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
