import { useState } from 'react';
import { createId } from '../app/createId';
import { go, matchHash, replaceWith } from '../app/route';
import { store, useStore } from '../app/store';
import { Choice, CountField, MoneyField } from '../components/Fields';
import { createMatch, finishMatch } from '../domain/match';
import type { GlobeSize } from '../domain/types';

export function NewMatchScreen() {
  const { matches } = useStore();
  const active = matches.find((match) => match.finishedAt === null);
  const [globeSize, setGlobeSize] = useState<GlobeSize>(75);
  const [allowDiagonal, setAllowDiagonal] = useState(true);
  const [cardPriceCents, setCardPriceCents] = useState(0);
  const [cardsSold, setCardsSold] = useState(0);

  const start = () => {
    const now = Date.now();
    if (active) store.update(active.id, (match) => finishMatch(match, now));
    const match = createMatch({
      id: createId(),
      now,
      globeSize,
      allowDiagonal,
      cash: { cardPriceCents, cardsSold, reservedCents: 0 },
    });
    store.add(match);
    replaceWith(matchHash(match.id));
  };

  return (
    <main className="page">
      <header className="bar">
        <button type="button" className="back" onClick={() => go('#/')}>
          Voltar
        </button>
        <h1>Nova partida</h1>
      </header>

      <section className="group">
        <h2>Bolas no globo</h2>
        <Choice
          label="Bolas no globo"
          value={globeSize}
          options={[
            { value: 75, label: '1 a 75' },
            { value: 90, label: '1 a 90' },
          ]}
          onChange={setGlobeSize}
        />
        <p className="hint">
          {globeSize === 75
            ? 'É o padrão da cartela 5x5 com FREE.'
            : 'Se a coluna O da cartela vai só até 75, tire do globo as bolas de 76 a 90: elas nunca marcam nada.'}
        </p>
      </section>

      <section className="group">
        <h2>A diagonal vale?</h2>
        <Choice
          label="A diagonal vale?"
          value={allowDiagonal ? 'sim' : 'nao'}
          options={[
            { value: 'sim', label: 'Vale' },
            { value: 'nao', label: 'Não vale' },
          ]}
          onChange={(value) => setAllowDiagonal(value === 'sim')}
        />
        <p className="hint">
          Horizontal, vertical e cartela cheia valem sempre. Quem bate numa linha só ganha de novo, na
          mesma cartela, com cartela cheia.
        </p>
      </section>

      <section className="group">
        <h2>Dinheiro (opcional)</h2>
        <MoneyField label="Preço da cartela" cents={cardPriceCents} onChange={setCardPriceCents} />
        <CountField label="Cartelas vendidas" value={cardsSold} onChange={setCardsSold} />
        <p className="hint">Dá para preencher ou mudar depois, na aba Caixa.</p>
      </section>

      {active && (
        <p className="notice">A partida em andamento será encerrada e ficará em Partidas anteriores.</p>
      )}
      <button type="button" className="button button-primary button-large" onClick={start}>
        Começar
      </button>
    </main>
  );
}
