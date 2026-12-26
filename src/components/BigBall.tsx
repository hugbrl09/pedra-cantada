import { letterOf } from '../domain/match';

/** "N 32" com a letra menor, para o número dominar a tela. */
export function BigBall({ number }: { number: number }) {
  const letter = letterOf(number);
  return (
    <>
      {letter && <small>{letter} </small>}
      <span className="big-number">{number}</span>
    </>
  );
}
