import { Dialog } from '../../components/Dialog';
import { RulesFields } from '../../components/RulesFields';
import type { TabProps } from '../MatchScreen';

interface RulesDialogProps extends Pick<TabProps, 'match' | 'update'> {
  onClose: () => void;
}

/** Muda as regras com a partida andando. Cada toque já vale. */
export function RulesDialog({ match, update, onClose }: RulesDialogProps) {
  return (
    <Dialog title="Regras desta partida" onClose={onClose}>
      <div className="rules">
        <RulesFields rules={match} onChange={(part) => update((current) => ({ ...current, ...part }))} />
      </div>
      {match.wins.length > 0 && <p className="hint">Quem já foi registrado continua na lista de ganhadores.</p>}
      <div className="dialog-actions">
        <button type="button" className="button button-primary" onClick={onClose}>
          Pronto
        </button>
      </div>
    </Dialog>
  );
}
