import { useState } from 'react';
import { plural } from '../../app/format';
import { Confirm } from '../../components/Dialog';
import { ballLabel, finishMatch, reopenMatch } from '../../domain/match';
import { tieBreakResult } from '../../domain/tieBreak';
import type { Win } from '../../domain/types';
import { closedAtBall, findTies, PATTERN_LABEL, removeWin, winnerName } from '../../domain/wins';
import { store, useStore } from '../../app/store';
import type { TabProps } from '../MatchScreen';
import { EditWinDialog } from './EditWinDialog';
import { RulesDialog } from './RulesDialog';

export function WinnersTab({ match, update, show }: TabProps) {
  const { matches } = useStore();
  const [editing, setEditing] = useState<Win | null>(null);
  const [removing, setRemoving] = useState<Win | null>(null);
  const [ending, setEnding] = useState(false);
  const [changingRules, setChangingRules] = useState(false);
  const finished = match.finishedAt !== null;
  const ties = findTies(match);
  const hasFull = match.wins.some((win) => win.pattern === 'cheia');
  const otherActive = matches.find((item) => item.finishedAt === null && item.id !== match.id);

  const reopen = () => {
    // Só uma partida anda por vez.
    if (otherActive) store.update(otherActive.id, (item) => finishMatch(item, Date.now()));
    update(reopenMatch);
  };

  return (
    <div className="page-tab">
      {match.wins.length === 0 ? (
        <p className="empty">Ninguém bateu ainda. Quando alguém gritar bingo, use a aba Conferir.</p>
      ) : (
        <ul className="list">
          {match.wins.map((win) => (
            <li key={win.id} className="list-row">
              <button type="button" className="list-main" onClick={() => setEditing(win)}>
                <strong>{winnerName(win)}</strong>
                <span>
                  {PATTERN_LABEL[win.pattern]}, na {closedAtBall(match, win)}ª bola
                </span>
              </button>
              {!finished && (
                <button type="button" className="link-danger" onClick={() => setRemoving(win)}>
                  Remover
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {match.wins.length > 0 && (
        <p className="hint">Toque num ganhador para pôr o nome ou o número da cartela.</p>
      )}

      {ties.map((tie) => (
        <section key={`${tie.kind}-${tie.ball}`} className="notice">
          <p>
            <strong>
              Empate na {tie.kind === 'cheia' ? 'cartela cheia' : 'linha'}, {tie.ball}ª bola:
            </strong>{' '}
            {tie.wins.map(winnerName).join(', ')}.
          </p>
          {!finished && (
            <div className="row">
              <button type="button" className="button button-small" onClick={() => show('desempate')}>
                Pedra maior
              </button>
              {tie.kind === 'cheia' && (
                <button type="button" className="button button-small" onClick={() => show('caixa')}>
                  Dividir prêmio
                </button>
              )}
            </div>
          )}
        </section>
      ))}

      {match.tieBreaks.length > 0 && (
        <section>
          <h2>Pedra maior</h2>
          <ul className="list">
            {match.tieBreaks.map((item) => {
              const result = tieBreakResult(item.entries);
              return (
                <li key={item.id} className="list-row">
                  <div className="list-main">
                    <strong>{result?.status === 'venceu' ? `${result.winner.name} venceu` : 'Empate'}</strong>
                    <span>
                      {item.entries.map((entry) => `${entry.name}: ${ballLabel(entry.number)}`).join(', ')}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {finished ? (
        <button type="button" className="button button-large" onClick={reopen}>
          Reabrir partida
        </button>
      ) : (
        <>
          <button type="button" className="button button-large" onClick={() => show('desempate')}>
            Desempatar na pedra maior
          </button>
          <button
            type="button"
            className={`button button-large ${hasFull ? 'button-primary' : ''}`}
            onClick={() => setEnding(true)}
          >
            Encerrar partida
          </button>
          <button type="button" className="link" onClick={() => setChangingRules(true)}>
            Mudar as regras desta partida
          </button>
        </>
      )}
      {finished && otherActive && (
        <p className="hint">Reabrir esta encerra a partida que está em andamento.</p>
      )}

      {editing && (
        <EditWinDialog match={match} update={update} win={editing} onClose={() => setEditing(null)} />
      )}
      {changingRules && (
        <RulesDialog match={match} update={update} onClose={() => setChangingRules(false)} />
      )}
      {removing && (
        <Confirm
          title="Remover esta vitória?"
          text={`${winnerName(removing)}, ${PATTERN_LABEL[removing.pattern].toLowerCase()}. A cartela pode ganhar com ela de novo. As bolas chamadas não mudam.`}
          confirmLabel="Remover vitória"
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            update((current) => removeWin(current, removing.id));
            setRemoving(null);
          }}
        />
      )}
      {ending && (
        <Confirm
          title="Encerrar a partida?"
          text={`${hasFull ? '' : 'Nenhuma cartela cheia foi registrada. '}Foram ${plural(match.calls.length, 'bola chamada', 'bolas chamadas')}. Se precisar, dá para reabrir depois.`}
          confirmLabel="Encerrar partida"
          onClose={() => setEnding(false)}
          onConfirm={() => {
            update((current) => finishMatch(current, Date.now()));
            setEnding(false);
          }}
        />
      )}
    </div>
  );
}
