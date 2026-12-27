import { useState } from 'react';
import { useWakeLock } from '../app/device';
import { formatDay } from '../app/format';
import { go, matchHash, replaceWith, TABS, type MatchView, type Tab } from '../app/route';
import { store } from '../app/store';
import { RoomInvite, RoomTag } from '../components/RoomInvite';
import { cellsOf, EMPTY_CARD, nextEmptyCell, type Card, type CardLine } from '../domain/card';
import type { Match } from '../domain/types';
import { allowedPatterns } from '../domain/wins';
import { BallsTab } from './match/BallsTab';
import { CashTab } from './match/CashTab';
import { CheckTab } from './match/CheckTab';
import { PanelTab } from './match/PanelTab';
import { TieBreakView } from './match/TieBreakView';
import { WinnersTab } from './match/WinnersTab';

const TAB_LABEL: Record<Tab, string> = {
  painel: 'Painel',
  conferir: 'Conferir',
  bolas: 'Bolas',
  ganhadores: 'Ganhadores',
  caixa: 'Caixa',
};

export interface CheckDraft {
  cardId: string;
  card: Card;
  line: CardLine;
  /** Casa que vai receber o próximo número. */
  activeCell: number | null;
  /** Quem confere disse que é uma cartela que já ganhou. */
  sameCard: boolean;
}

const FIRST_LINE: CardLine = { pattern: 'horizontal', index: 0 };

export const EMPTY_DRAFT: CheckDraft = {
  cardId: '',
  card: EMPTY_CARD,
  line: FIRST_LINE,
  activeCell: cellsOf(FIRST_LINE)[0]!,
  sameCard: false,
};

export interface TabProps {
  match: Match;
  update: (change: (match: Match) => Match) => void;
  show: (view: MatchView) => void;
}

export function MatchScreen({ match, view }: { match: Match; view: MatchView }) {
  // Fica aqui para a conferência sobreviver a uma espiada no painel.
  const [draft, setDraft] = useState<CheckDraft>(EMPTY_DRAFT);
  // A diagonal pode ser desligada com uma conferência aberta nela.
  const usableDraft = allowedPatterns(match).includes(draft.line.pattern)
    ? draft
    : { ...draft, line: FIRST_LINE, activeCell: nextEmptyCell(draft.card, FIRST_LINE) };
  const finished = match.finishedAt !== null;
  useWakeLock(!finished);

  const props: TabProps = {
    match,
    update: (change) => store.update(match.id, change),
    show: (next) => replaceWith(matchHash(match.id, next)),
  };

  return (
    <div className="match">
      <header className="match-bar">
        <button type="button" className="back" onClick={() => go('#/')}>
          Início
        </button>
        {!finished && <RoomTag />}
        <p>
          {finished && <span className="ended">Encerrada, {formatDay(match.createdAt)}</span>}
          <strong>{match.calls.length}</strong> de {match.globeSize}<span className="bar-unit"> bolas</span>
        </p>
      </header>

      <main className="match-main">
        {view === 'painel' && <PanelTab {...props} />}
        {view === 'conferir' && <CheckTab {...props} draft={usableDraft} setDraft={setDraft} />}
        {view === 'bolas' && <BallsTab {...props} />}
        {view === 'ganhadores' && <WinnersTab {...props} />}
        {view === 'caixa' && <CashTab {...props} />}
        {view === 'desempate' && <TieBreakView {...props} />}
      </main>

      <nav className="tabs" aria-label="Partida">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            aria-current={tab === view || (tab === 'ganhadores' && view === 'desempate') ? 'page' : undefined}
            onClick={() => props.show(tab)}
          >
            {TAB_LABEL[tab]}
          </button>
        ))}
      </nav>
      {!finished && <RoomInvite />}
    </div>
  );
}
