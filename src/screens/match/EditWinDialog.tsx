import { useId, useState } from 'react';
import { Dialog } from '../../components/Dialog';
import type { Win } from '../../domain/types';
import { editWin } from '../../domain/wins';
import type { TabProps } from '../MatchScreen';

interface EditWinDialogProps extends Pick<TabProps, 'match' | 'update'> {
  win: Win;
  onClose: () => void;
}

/** Nome e número ficam para depois: no meio do jogo basta registrar. */
export function EditWinDialog({ match, update, win, onClose }: EditWinDialogProps) {
  const id = useId();
  const [cardId, setCardId] = useState(win.cardId);
  const [playerName, setPlayerName] = useState(win.playerName);
  const result = editWin(match, win.id, { cardId, playerName });

  return (
    <Dialog title="Quem ganhou" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!result.ok) return;
          update((current) => {
            const applied = editWin(current, win.id, { cardId, playerName });
            return applied.ok ? applied.match : current;
          });
          onClose();
        }}
      >
        <div className="field">
          <label htmlFor={`${id}-nome`}>Nome</label>
          <input
            id={`${id}-nome`}
            autoComplete="off"
            value={playerName}
            onChange={(event) => setPlayerName(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-cartela`}>Número da cartela</label>
          <input
            id={`${id}-cartela`}
            autoComplete="off"
            value={cardId}
            onChange={(event) => setCardId(event.target.value)}
          />
        </div>
        {!result.ok && (
          <p className="blocked" role="alert">
            {result.reason}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button button-primary" disabled={!result.ok}>
            Salvar
          </button>
        </div>
      </form>
    </Dialog>
  );
}
