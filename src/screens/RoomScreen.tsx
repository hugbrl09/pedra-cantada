import { useEffect } from 'react';
import { useWakeLock } from '../app/device';
import { go } from '../app/route';
import { forgetLastRoom, rememberLastRoom, useRoomView } from '../app/room/viewRoom';
import { BallShow } from '../components/BallShow';
import { Board, type CellMark } from '../components/Board';
import { Dialog } from '../components/Dialog';
import { LastBalls } from '../components/LastBalls';
import { formatRoomCode, ROOM_CLOSE, type RoomWin } from '../domain/room';
import { PATTERN_LABEL } from '../domain/wins';

const ANNOUNCE_MS = 12_000;
const BALL_MS = 3_200;

/** O que cada pessoa vê no próprio celular ou na TV. Aqui nada se marca. */
export function RoomScreen({ code }: { code: string }) {
  const { link, loaded, state, shown, announced, endedWith, dismiss, hideBall } = useRoomView(code);
  const ended = endedWith !== null;
  useWakeLock(!ended);

  useEffect(() => {
    if (loaded && !ended) rememberLastRoom(code);
  }, [code, loaded, ended]);

  const leave = () => {
    forgetLastRoom();
    go('#/');
  };

  if (ended) return <Ended code={code} reason={endedWith} />;

  const calls = state?.calls ?? [];
  const markOf = (number: number): CellMark =>
    number === calls.at(-1) ? 'ultima' : calls.includes(number) ? 'saiu' : 'nada';

  return (
    <div className="match room">
      <header className="match-bar">
        <button type="button" className="back" onClick={leave}>
          Sair
        </button>
        <p className="room-name">Sala {formatRoomCode(code)}</p>
        {state && (
          <p>
            <strong>{calls.length}</strong> de {state.globeSize}
          </p>
        )}
      </header>
      {link === 'caiu' && (
        <p className="room-down" role="alert">
          Sem conexão com a sala. {loaded ? 'O painel pode estar atrasado.' : 'Tentando de novo…'}
        </p>
      )}
      {state?.finished && (
        <p className="room-finished" role="status">
          Partida encerrada. A próxima aparece aqui sozinha.
        </p>
      )}
      <main className="match-main">
        {state ? (
          <div className="panel">
            <LastBalls calls={calls} empty="Esperando a primeira bola" />
            <div>
              <Board globeSize={state.globeSize} markOf={markOf} />
            </div>
          </div>
        ) : (
          <p className="empty" role="status">
            {loaded ? 'Esperando a partida começar.' : 'Entrando na sala…'}
          </p>
        )}
      </main>
      {shown !== null && <BallShow key={calls.length} number={shown} ms={BALL_MS} onDone={hideBall} />}
      {announced.length > 0 && (
        <Announcement key={announced.map((win) => win.id).join()} wins={announced} onClose={dismiss} />
      )}
    </div>
  );
}

function Announcement({ wins, onClose }: { wins: RoomWin[]; onClose: () => void }) {
  useEffect(() => {
    // Na TV ninguém toca para fechar.
    const timer = setTimeout(onClose, ANNOUNCE_MS);
    return () => clearTimeout(timer);
  }, [onClose]);
  return (
    <Dialog tone="bateu" title="Bateu!" onClose={onClose}>
      {wins.map((win) => (
        <p key={win.id} className="announced">
          {PATTERN_LABEL[win.pattern]}, na {win.ball}ª bola
        </p>
      ))}
      <div className="dialog-actions dialog-actions-stack">
        <button type="button" className="button button-large" onClick={onClose}>
          Voltar ao painel
        </button>
      </div>
    </Dialog>
  );
}

function Ended({ code, reason }: { code: string; reason: number }) {
  const [title, text] =
    reason === ROOM_CLOSE.ended
      ? ['A sala foi encerrada', 'Quem marcava as bolas fechou a sala.']
      : reason === ROOM_CLOSE.full
        ? ['Sala cheia', 'Há gente demais nesta sala. Tente de novo daqui a pouco.']
        : [`Sala ${formatRoomCode(code)} não encontrada`, 'Confira o código com quem está marcando as bolas.'];
  return (
    <main className="page">
      <header className="bar">
        <h1>{title}</h1>
      </header>
      <p>{text}</p>
      <button type="button" className="button button-primary button-large" onClick={() => go('#/entrar')}>
        Digitar um código
      </button>
      <button type="button" className="button button-large" onClick={() => go('#/')}>
        Ir para o início
      </button>
    </main>
  );
}
