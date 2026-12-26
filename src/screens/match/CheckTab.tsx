import { useId, useState } from 'react';
import { createId } from '../../app/createId';
import { vibrate } from '../../app/device';
import { plural } from '../../app/format';
import { Board, type CellMark } from '../../components/Board';
import { Dialog } from '../../components/Dialog';
import { Choice } from '../../components/Fields';
import { ballLabel, callOrder } from '../../domain/match';
import type { Match } from '../../domain/types';
import {
  allowedPatterns,
  asksAboutFree,
  cardBlock,
  checkCard,
  PATTERN_LABEL,
  registerWin,
  type CheckResult,
} from '../../domain/wins';
import { EMPTY_DRAFT, type CheckDraft, type TabProps } from '../MatchScreen';

interface CheckTabProps extends TabProps {
  draft: CheckDraft;
  setDraft: (draft: CheckDraft) => void;
}

function describe(result: CheckResult, match: Match): { tone: string; title: string; text: string } {
  switch (result.status) {
    case 'vazia':
      return {
        tone: 'neutro',
        title: 'Toque nos números da cartela',
        text: `São ${result.expected}. Os que não saíram aparecem em vermelho na hora.`,
      };
    case 'incompleta':
      return {
        tone: 'neutro',
        title: result.missing === 1 ? 'Falta 1 número' : `Faltam ${result.missing} números`,
        text: 'Até aqui todos saíram.',
      };
    case 'desenho-errado':
      return { tone: 'aviso', title: 'Confira os números', text: result.reason };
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
  const finished = match.finishedAt !== null;

  const result = checkCard(match, draft);
  const blocked = cardBlock(match, draft.cardId, draft.pattern);
  // O bloqueio manda no veredito: "Bateu!" aqui faria anunciar vitória inválida.
  const message =
    blocked && result.status === 'bateu'
      ? { tone: 'errado', title: 'Não vale', text: blocked }
      : describe(result, match);
  const change = (part: Partial<CheckDraft>) => setDraft({ ...draft, ...part });

  const tap = (number: number) => {
    const selected = draft.numbers.includes(number);
    if (!selected && callOrder(match, number) === null) vibrate([80, 40, 80]);
    change({
      numbers: selected
        ? draft.numbers.filter((item) => item !== number)
        : [...draft.numbers, number],
    });
  };

  const markOf = (number: number): CellMark => {
    if (!draft.numbers.includes(number)) return 'nada';
    return callOrder(match, number) === null ? 'errado' : 'certo';
  };

  const register = () => {
    const outcome = registerWin(match, {
      ...draft,
      id: createId(),
      now: Date.now(),
      playerName,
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
          <label htmlFor={cardFieldId}>Número da cartela</label>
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
          value={draft.pattern}
          options={allowedPatterns(match).map((pattern) => ({
            value: pattern,
            label: pattern === 'cheia' ? 'Cheia' : PATTERN_LABEL[pattern],
          }))}
          onChange={(pattern) => change({ pattern, withFree: false })}
        />
        {asksAboutFree(match, draft.pattern) && (
          <label className="toggle">
            <input
              type="checkbox"
              checked={draft.withFree}
              onChange={(event) => change({ withFree: event.target.checked })}
            />
            Passa pelo FREE do meio
          </label>
        )}
        {blocked && (
          <p className="blocked" role="alert">
            {blocked}
          </p>
        )}
      </div>

      <Board globeSize={match.globeSize} markOf={markOf} onTap={tap} />

      <div className={`verdict verdict-${message.tone}`}>
        <div role="status">
          <strong>{message.title}</strong>
          <p>{message.text}</p>
        </div>
        <div className="verdict-actions">
          {draft.numbers.length > 0 && (
            <button type="button" className="button button-small" onClick={() => setDraft(EMPTY_DRAFT)}>
              Limpar
            </button>
          )}
          {result.status === 'bateu' && !blocked && !finished && (
            <button
              type="button"
              className="button button-small button-primary"
              onClick={() => {
                setPlayerName('');
                setRegistering(true);
              }}
            >
              Registrar
            </button>
          )}
        </div>
      </div>

      {registering && (
        <Dialog title="Registrar vitória" onClose={() => setRegistering(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              register();
            }}
          >
            <p>
              {PATTERN_LABEL[draft.pattern]}, com {plural(draft.numbers.length, 'número', 'números')}
              {draft.numbers.length === 4 || draft.numbers.length === 24 ? ' e o FREE' : ''}.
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
