import { useEffect, type CSSProperties } from 'react';
import { BigBall } from './BigBall';

interface BallShowProps {
  number: number;
  /** Quanto tempo fica na tela. */
  ms: number;
  onDone: () => void;
}

/**
 * A bola que acabou de sair, na tela inteira. Some sozinha ou com um toque. O
 * leitor de tela já a ouve em "Última bola", por isso aqui ela fica escondida.
 */
export function BallShow({ number, ms, onDone }: BallShowProps) {
  useEffect(() => {
    const timer = setTimeout(onDone, ms);
    return () => clearTimeout(timer);
  }, [ms, onDone]);

  return (
    <div className="ball-show" aria-hidden="true" style={{ '--ms': `${ms}ms` } as CSSProperties} onClick={onDone}>
      <p className="ball-show-ball">
        <BigBall number={number} />
      </p>
    </div>
  );
}
