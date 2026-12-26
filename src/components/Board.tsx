import { ballLabel, CARD_MAX, numbersOf } from '../domain/match';
import { LETTERS, type GlobeSize } from '../domain/types';

export type CellMark = 'nada' | 'saiu' | 'ultima' | 'certo' | 'errado';

const SPOKEN: Record<CellMark, string> = {
  nada: 'não marcado',
  saiu: 'já saiu',
  ultima: 'última chamada',
  certo: 'saiu, confere',
  errado: 'não saiu',
};

interface BoardProps {
  globeSize: GlobeSize;
  markOf: (number: number) => CellMark;
  onTap: (number: number) => void;
}

/** Painel nas colunas B-I-N-G-O, na mesma ordem da cartela. */
export function Board({ globeSize, markOf, onTap }: BoardProps) {
  const cell = (number: number) => {
    const mark = markOf(number);
    return (
      <button
        key={number}
        type="button"
        className={`cell cell-${mark}`}
        aria-label={`${ballLabel(number)}, ${SPOKEN[mark]}`}
        onClick={() => onTap(number)}
      >
        {number}
      </button>
    );
  };

  return (
    <div className="board-area">
      <div className="board">
        {LETTERS.map((letter) => (
          <div key={letter} className="board-line" role="group" aria-label={`Letra ${letter}`}>
            <div className="board-letter" aria-hidden="true">
              {letter}
            </div>
            {numbersOf(letter).map(cell)}
          </div>
        ))}
      </div>
      {globeSize > CARD_MAX && (
        <section className="board-extra" aria-label="Bolas de 76 a 90">
          <p className="hint">De 76 a 90 (não existem nas cartelas que vão até 75)</p>
          <div className="board-extra-grid">
            {Array.from({ length: globeSize - CARD_MAX }, (_, index) =>
              cell(CARD_MAX + 1 + index),
            )}
          </div>
        </section>
      )}
    </div>
  );
}
