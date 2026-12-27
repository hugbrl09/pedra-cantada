import { useId, useState } from 'react';
import { createId } from '../../app/createId';
import { Dialog } from '../../components/Dialog';
import { ballLabel, callOrder, isInGlobe } from '../../domain/match';
import { ballsAfterTieBreak, saveTieBreak, tieBreakResult } from '../../domain/tieBreak';
import type { Match, TieBreakEntry } from '../../domain/types';
import { findTies, winnerName } from '../../domain/wins';
import type { TabProps } from '../MatchScreen';

interface Row {
  name: string;
  text: string;
}

function initialRows(match: Match): Row[] {
  const tie = findTies(match).at(-1);
  const names = tie?.wins.map((win) => win.playerName || (win.cardId && winnerName(win))) ?? ['', ''];
  return names.map((name) => ({ name, text: '' }));
}

export function TieBreakView({ match, update, show }: TabProps) {
  const baseId = useId();
  const [rows, setRows] = useState<Row[]>(() => initialRows(match));
  // Quem empata na pedra maior tira de novo, e todas as bolas contam na devolução.
  const [drawn, setDrawn] = useState<number[]>([]);
  const [returning, setReturning] = useState(false);

  const change = (index: number, part: Partial<Row>) =>
    setRows(rows.map((row, position) => (position === index ? { ...row, ...part } : row)));

  const entries: TieBreakEntry[] = rows.map((row, index) => ({
    name: row.name.trim() || `Pessoa ${index + 1}`,
    number: Number(row.text),
  }));
  const complete = entries.every((entry) => isInGlobe(match, entry.number));
  const result = complete ? tieBreakResult(entries) : null;
  const numbers = [...drawn, ...entries.map((entry) => entry.number)];
  const after = ballsAfterTieBreak(match, numbers);

  const finish = () => {
    update((current) =>
      saveTieBreak(current, {
        id: createId(),
        at: Date.now(),
        afterBall: current.calls.length,
        entries,
      }),
    );
    setReturning(true);
  };

  return (
    <div className="page-tab">
      <h1>Pedra maior</h1>
      <p>Cada pessoa tira uma bola e a maior vence. Estas bolas não contam como chamadas.</p>

      {rows.map((row, index) => {
        const number = Number(row.text);
        const invalid = row.text !== '' && !isInGlobe(match, number);
        const order = row.text === '' ? null : callOrder(match, number);
        return (
          <div key={index} className="tie-row">
            <div className="field">
              <label htmlFor={`${baseId}-n${index}`}>Pessoa {index + 1}</label>
              <input
                id={`${baseId}-n${index}`}
                autoComplete="off"
                placeholder="Nome"
                value={row.name}
                onChange={(event) => change(index, { name: event.target.value })}
              />
            </div>
            <div className="field tie-ball">
              <label htmlFor={`${baseId}-b${index}`}>Bola</label>
              <input
                id={`${baseId}-b${index}`}
                inputMode="numeric"
                autoComplete="off"
                value={row.text}
                aria-invalid={invalid}
                onChange={(event) =>
                  change(index, { text: event.target.value.replace(/\D/g, '').slice(0, 2) })
                }
              />
            </div>
            {rows.length > 2 && (
              <button
                type="button"
                className="link-danger"
                aria-label={`Tirar pessoa ${index + 1}`}
                onClick={() => setRows(rows.filter((_, position) => position !== index))}
              >
                Tirar
              </button>
            )}
            {invalid && <p className="field-error">As bolas desta partida vão de 1 a {match.globeSize}.</p>}
            {order !== null && (
              <p className="field-error">
                {ballLabel(number)} já tinha saído, foi a {order}ª bola. Estava no globo por engano.
              </p>
            )}
          </div>
        );
      })}

      <button type="button" className="link" onClick={() => setRows([...rows, { name: '', text: '' }])}>
        Adicionar pessoa
      </button>

      {result?.status === 'venceu' && (
        <div className="verdict verdict-certo">
          <div role="status">
            <strong>{result.winner.name} venceu</strong>
            <p>Tirou {ballLabel(result.winner.number)}.</p>
          </div>
          <div className="verdict-actions">
            <button type="button" className="button button-small button-primary" onClick={finish}>
              Salvar
            </button>
          </div>
        </div>
      )}
      {result?.status === 'empate' && (
        <div className="verdict verdict-aviso">
          <div role="status">
            <strong>Empatou de novo</strong>
            <p>
              {result.entries.map((entry) => entry.name).join(' e ')} tiraram {ballLabel(result.number)}.
            </p>
          </div>
          <div className="verdict-actions">
            <button
              type="button"
              className="button button-small button-primary"
              onClick={() => {
                setDrawn(numbers);
                setRows(result.entries.map((entry) => ({ name: entry.name, text: '' })));
              }}
            >
              Tirar de novo
            </button>
          </div>
        </div>
      )}

      {returning && (
        <Dialog title="E as bolas do desempate?" onClose={() => show('ganhadores')}>
          {after.returnToGlobe.length > 0 && (
            <p>
              <strong>Devolva ao globo:</strong> {after.returnToGlobe.map(ballLabel).join(', ')}.
            </p>
          )}
          {after.keepOut.length > 0 && (
            <p>
              <strong>Deixe fora, já tinham saído:</strong> {after.keepOut.map(ballLabel).join(', ')}.
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" className="button button-primary" onClick={() => show('ganhadores')}>
              Pronto
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
