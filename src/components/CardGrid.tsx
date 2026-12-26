import {
  cellsOf,
  FREE_CELL,
  letterOfCell,
  rowOf,
  type Card,
  type CardLine,
} from '../domain/card';
import { callOrder } from '../domain/match';
import { LETTERS, type Match } from '../domain/types';

interface CardGridProps {
  match: Match;
  card: Card;
  line: CardLine;
  activeCell: number | null;
  onTap: (cell: number) => void;
}

/** A cartela de papel, casa por casa. */
export function CardGrid({ match, card, line, activeCell, onTap }: CardGridProps) {
  const lineCells = new Set(cellsOf(line));
  // O FREE conta como marcado quando a linha passa pelo meio.
  const throughFree =
    line.pattern === 'cheia' || line.pattern === 'diagonal' || line.index === rowOf(FREE_CELL);

  return (
    <div className="card" role="group" aria-label="Cartela">
      {LETTERS.map((letter) => (
        <div key={letter} className="card-letter" aria-hidden="true">
          {letter}
        </div>
      ))}
      {card.map((number, cell) => {
        const isFree = cell === FREE_CELL;
        const inLine = isFree ? throughFree : lineCells.has(cell);
        const called = number !== null && callOrder(match, number) !== null;
        const state = number === null ? 'vazia' : `${number}, ${called ? 'saiu' : 'não saiu'}`;
        const classes = [
          'card-cell',
          inLine && 'in-line',
          isFree && 'free',
          number !== null && (called ? 'certo' : 'errado'),
          cell === activeCell && 'active',
        ];
        return (
          <button
            key={cell}
            type="button"
            className={classes.filter(Boolean).join(' ')}
            aria-label={
              isFree ? 'FREE' : `Letra ${letterOfCell(cell)}, linha ${rowOf(cell) + 1}: ${state}`
            }
            aria-current={cell === activeCell || undefined}
            onClick={() => onTap(cell)}
          >
            <span className="ink">{isFree ? 'FREE' : number}</span>
          </button>
        );
      })}
    </div>
  );
}
