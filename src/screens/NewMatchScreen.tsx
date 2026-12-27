import { useState } from 'react';
import { createId } from '../app/createId';
import { hasRooms } from '../app/room/connection';
import { openRoom, rememberWantsRoom, showInvite, useHostRoom, wantsRoom } from '../app/room/hostRoom';
import { go, matchHash, replaceWith } from '../app/route';
import { store, useStore } from '../app/store';
import { Choice, CountField, MoneyField } from '../components/Fields';
import { RulesFields } from '../components/RulesFields';
import { createMatch, finishMatch } from '../domain/match';
import { formatRoomCode } from '../domain/room';
import type { GlobeSize, Rules } from '../domain/types';

export function NewMatchScreen() {
  const { matches } = useStore();
  const active = matches.find((match) => match.finishedAt === null);
  // A última partida é o melhor palpite: na mesma noite as regras não mudam.
  const previous = matches[0];
  const [globeSize, setGlobeSize] = useState<GlobeSize>(previous?.globeSize ?? 75);
  const [rules, setRules] = useState<Rules>({
    allowDiagonal: previous?.allowDiagonal ?? true,
    oneLinePerCard: previous?.oneLinePerCard ?? false,
  });
  const { code } = useHostRoom();
  const [withRoom, setWithRoom] = useState(wantsRoom);
  const [cardPriceCents, setCardPriceCents] = useState(0);
  const [cardsSold, setCardsSold] = useState(0);

  const start = () => {
    const now = Date.now();
    if (active) store.update(active.id, (match) => finishMatch(match, now));
    const match = createMatch({
      id: createId(),
      now,
      globeSize,
      ...rules,
      cash: { cardPriceCents, cardsSold, reservedCents: 0 },
    });
    store.add(match);
    if (code) {
      // A sala já estava aberta: o convite volta para quem chegou agora.
      showInvite(true);
    } else if (hasRooms) {
      rememberWantsRoom(withRoom);
      if (withRoom) void openRoom();
    }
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

      <RulesFields rules={rules} onChange={(part) => setRules({ ...rules, ...part })} />

      {hasRooms && (
        <section className="group">
          <h2>Sala ao vivo</h2>
          {code === null ? (
            <>
              <Choice
                label="Sala ao vivo"
                value={withRoom ? 'sim' : 'nao'}
                options={[
                  { value: 'sim', label: 'Abrir sala' },
                  { value: 'nao', label: 'Sem sala' },
                ]}
                onChange={(value) => setWithRoom(value === 'sim')}
              />
              <p className="hint">
                {withRoom
                  ? 'Ao começar, aparece o QR code para os outros acompanharem no celular ou na TV. Nomes e dinheiro só você vê.'
                  : 'Só este celular mostra a partida. Dá para abrir a sala depois, embaixo do painel.'}
              </p>
            </>
          ) : (
            <p className="hint">
              A sala {formatRoomCode(code)} continua aberta, e quem está nela vê a partida nova sozinho. Ao
              começar, o QR code aparece de novo para quem chegar agora.
            </p>
          )}
        </section>
      )}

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
