import { useId, useState } from 'react';
import { createId } from '../../app/createId';
import { vibrate } from '../../app/device';
import { useHostRoom } from '../../app/room/hostRoom';
import { CardGrid } from '../../components/CardGrid';
import { Dialog } from '../../components/Dialog';
import { Choice } from '../../components/Fields';
import {
  cellsOf,
  clearCell,
  FREE_CELL,
  letterOfCell,
  lineName,
  lineThrough,
  nextEmptyCell,
  numbersForCell,
  placeNumber,
  rowOf,
  type CardLine,
} from '../../domain/card';
import { ballLabel, callOrder } from '../../domain/match';
import type { Match, Pattern } from '../../domain/types';
import {
  allowedPatterns,
  cardBlock,
  checkLine,
  needsCardId,
  PATTERN_LABEL,
  registerWin,
  type CheckResult,
} from '../../domain/wins';
import { EMPTY_DRAFT, type CheckDraft, type TabProps } from '../MatchScreen';
import { RulesDialog } from './RulesDialog';

interface CheckTabProps extends TabProps {
  draft: CheckDraft;
  setDraft: (draft: CheckDraft) => void;
}

const HOW_TO: Record<Pattern, string> = {
  horizontal: 'Toque na linha que bateu e copie os números.',
  vertical: 'Toque na coluna que bateu e copie os números.',
  diagonal: 'Toque num canto da diagonal e copie os números.',
  cheia: 'Copie os 24 números, uma coluna de cada vez.',
};

function describe(result: CheckResult, match: Match, line: CardLine): { tone: string; title: string; text: string } {
  switch (result.status) {
    case 'vazia':
      return { tone: 'neutro', title: 'Copie a cartela', text: HOW_TO[line.pattern] };
    case 'incompleta':
      return {
        tone: 'neutro',
        title: result.missing === 1 ? 'Falta 1 número' : `Faltam ${result.missing} números`,
        text: 'Até aqui todos saíram.',
      };
    case 'invalida':
      return { tone: 'aviso', title: 'Confira os números', text: 'Há número repetido ou na coluna errada.' };
    case 'nao-saiu':
      return {
        tone: 'errado',
        title: 'Não bateu',
        text: `Ainda não ${result.notCalled.length === 1 ? 'saiu' : 'saíram'}: ${result.notCalled.map(ballLabel).join(', ')}.`,
      };
    case 'bateu': {
      const since = match.calls.length - result.closedAtBall;
      const ball = match.calls[result.closedAtBall - 1]!.number;
      return {
        tone: 'certo',
        title: 'Bateu!',
        text:
          `Fechou na ${result.closedAtBall}ª bola, ${ballLabel(ball)}.` +
          (since > 0 ? ` Depois dela já ${since === 1 ? 'saiu mais 1' : `saíram mais ${since}`}.` : ''),
      };
    }
  }
}

export function CheckTab({ match, update, show, draft, setDraft }: CheckTabProps) {
  const cardFieldId = useId();
  const nameFieldId = useId();
  const [registering, setRegistering] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [changingRules, setChangingRules] = useState(false);
  const roomOpen = useHostRoom().code !== null;
  const finished = match.finishedAt !== null;

  const { card, line, activeCell } = draft;
  const result = checkLine(match, card, line);
  const blocked = cardBlock(match, draft.cardId, card, line);
  // O bloqueio manda no veredito: "Bateu!" aqui faria anunciar vitória inválida.
  const message = blocked
    ? { tone: 'errado', title: 'Não vale', text: blocked }
    : describe(result, match, line);
  const picking = activeCell !== null && !blocked ? activeCell : null;
  const change = (part: Partial<CheckDraft>) => setDraft({ ...draft, ...part });

  const choosePattern = (pattern: Pattern) => {
    const next = lineThrough(pattern, activeCell ?? cellsOf(line)[0]!) ?? { pattern, index: 0 };
    change({ line: next, activeCell: nextEmptyCell(card, next) });
  };

  const chooseCell = (cell: number) => {
    // O FREE está nas duas diagonais: tocar nele não troca de diagonal.
    const next =
      cell === FREE_CELL && line.pattern === 'diagonal' ? line : lineThrough(line.pattern, cell);
    if (!next) return;
    const sameLine = next.pattern === line.pattern && next.index === line.index;
    // Casa preenchida só abre para troca na linha atual; tocar de novo fecha.
    const edit = card[cell] !== null && sameLine && cell !== activeCell;
    const fill = card[cell] === null && cell !== FREE_CELL;
    change({ line: next, activeCell: edit || fill ? cell : nextEmptyCell(card, next) });
  };

  const chooseNumber = (number: number) => {
    if (activeCell === null) return;
    const next = placeNumber(card, activeCell, number);
    if (next === card) return;
    // Um número que não saiu já encerra a conferência: mostra o resultado.
    const called = callOrder(match, number) !== null;
    if (!called) vibrate([80, 40, 80]);
    change({ card: next, activeCell: called ? nextEmptyCell(next, line, activeCell) : null });
  };

  const register = (name = '') => {
    const outcome = registerWin(match, {
      ...draft,
      id: createId(),
      now: Date.now(),
      playerName: name,
    });
    if (!outcome.ok) return;
    update((current) => ({ ...current, wins: [...current.wins, outcome.win] }));
    setDraft(EMPTY_DRAFT);
    show('ganhadores');
  };

  return (
    <>
      <div className="check-setup">
        <div className="field">
          <label htmlFor={cardFieldId}>
            Número da cartela{!match.oneLinePerCard && <small> (opcional)</small>}
          </label>
          <input
            id={cardFieldId}
            autoComplete="off"
            placeholder="Ex.: 001"
            value={draft.cardId}
            onChange={(event) => change({ cardId: event.target.value })}
          />
        </div>
        <Choice
          label="Como bateu"
          value={line.pattern}
          options={allowedPatterns(match).map((pattern) => ({
            value: pattern,
            label: pattern === 'cheia' ? 'Cheia' : PATTERN_LABEL[pattern],
          }))}
          onChange={choosePattern}
        />
      </div>

      <div className="check-card">
        <CardGrid match={match} card={card} line={line} activeCell={picking} onTap={chooseCell} />

        {picking !== null ? (
          <section className="picker" aria-label="Escolher número">
            <div className="picker-head">
              <div role="status">
                <strong>
                  Letra {letterOfCell(picking)}, linha {rowOf(picking) + 1}
                </strong>
                <p>
                  {card[picking] !== null
                    ? 'Escolha o número certo para trocar.'
                    : result.status === 'vazia'
                      ? message.text
                      : message.title}
                  {result.status === 'nao-saiu' && card[picking] === null && `. ${message.text}`}
                </p>
              </div>
              {card[picking] !== null ? (
                <button
                  type="button"
                  className="link"
                  onClick={() => change({ card: clearCell(card, picking) })}
                >
                  Apagar {card[picking]}
                </button>
              ) : (
                card.some((number) => number !== null) && (
                  <button type="button" className="link" onClick={() => setDraft(EMPTY_DRAFT)}>
                    Limpar
                  </button>
                )
              )}
            </div>
            <div className="picker-numbers">
              {numbersForCell(picking).map((number) => {
                const place = card.indexOf(number);
                return (
                  <button
                    key={number}
                    type="button"
                    aria-label={`Pôr ${ballLabel(number)}`}
                    disabled={place !== -1 && place !== picking}
                    aria-pressed={place === picking}
                    onClick={() => chooseNumber(number)}
                  >
                    {number}
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <div className={`verdict verdict-${message.tone}`}>
            <div role="status">
              <strong>{message.title}</strong>
              <p>{message.text}</p>
            </div>
            <div className="verdict-actions">
              <button type="button" className="button button-small" onClick={() => setDraft(EMPTY_DRAFT)}>
                Limpar
              </button>
              {blocked && match.oneLinePerCard && line.pattern !== 'cheia' && !finished && (
                <button type="button" className="button button-small" onClick={() => setChangingRules(true)}>
                  Mudar regra
                </button>
              )}
              {result.status === 'bateu' && !blocked && !finished && (
                <button
                  type="button"
                  className="button button-small button-primary"
                  onClick={() => {
                    if (!needsCardId(match, draft.cardId)) return register();
                    setPlayerName('');
                    setRegistering(true);
                  }}
                >
                  {roomOpen ? 'Avisar a todos' : 'Registrar'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {changingRules && (
        <RulesDialog match={match} update={update} onClose={() => setChangingRules(false)} />
      )}

      {registering && (
        <Dialog title="Registrar vitória" onClose={() => setRegistering(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              register(playerName);
            }}
          >
            <p>
              {PATTERN_LABEL[line.pattern]}
              {line.pattern === 'horizontal' || line.pattern === 'vertical' ? `, ${lineName(line)}` : ''}.
            </p>
            <div className="field">
              <label htmlFor={`${cardFieldId}-r`}>Número da cartela</label>
              <input
                id={`${cardFieldId}-r`}
                autoComplete="off"
                required
                value={draft.cardId}
                onChange={(event) => change({ cardId: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor={nameFieldId}>Nome (opcional)</label>
              <input
                id={nameFieldId}
                autoComplete="off"
                value={playerName}
                onChange={(event) => setPlayerName(event.target.value)}
              />
            </div>
            {blocked && (
              <p className="blocked" role="alert">
                {blocked}
              </p>
            )}
            <div className="dialog-actions">
              <button type="button" className="button" onClick={() => setRegistering(false)}>
                Cancelar
              </button>
              <button
                type="submit"
                className="button button-primary"
                disabled={blocked !== null || draft.cardId.trim() === ''}
              >
                Registrar
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
