import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { isInstalled } from '../app/device';
import { formatDay, formatTime, plural } from '../app/format';
import { go, matchHash } from '../app/route';
import { store, useStore } from '../app/store';
import { Confirm } from '../components/Dialog';
import { ballLabel } from '../domain/match';
import type { Match } from '../domain/types';

/** Verdadeiro quando o app inteiro já está guardado no aparelho. */
function useOfflineReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    void navigator.serviceWorker?.ready.then(() => {
      if (mounted) setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);
  return ready;
}

function winnersOf(match: Match): string {
  const full = match.wins.filter((win) => win.pattern === 'cheia');
  if (full.length === 0) return 'Sem cartela cheia registrada';
  return `Cartela cheia: ${full.map((win) => win.playerName || win.cardId).join(', ')}`;
}

export function HomeScreen() {
  const { matches } = useStore();
  const offlineReady = useOfflineReady();
  const [deleting, setDeleting] = useState<Match | null>(null);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  const active = matches.find((match) => match.finishedAt === null);
  const finished = matches.filter((match) => match.finishedAt !== null);
  const last = active?.calls.at(-1);

  return (
    <main className="page">
      <header className="home-header">
        <h1>Pedra Cantada</h1>
        <p>O painel do bingo da família.</p>
      </header>

      {needRefresh && (
        <div className="notice">
          <p>Há uma versão nova do app. As partidas continuam salvas.</p>
          <button type="button" className="button" onClick={() => void updateServiceWorker(true)}>
            Atualizar
          </button>
        </div>
      )}

      {active && (
        <button type="button" className="resume" onClick={() => go(matchHash(active.id))}>
          <span className="resume-ball">{last ? ballLabel(last.number) : 'Início'}</span>
          <span className="resume-text">
            <strong>Continuar partida</strong>
            <span>
              {plural(active.calls.length, 'bola chamada', 'bolas chamadas')}, começou às{' '}
              {formatTime(active.createdAt)}
            </span>
          </span>
        </button>
      )}

      <button
        type="button"
        className={`button button-large ${active ? '' : 'button-primary'}`}
        onClick={() => go('#/nova')}
      >
        Nova partida
      </button>

      {finished.length > 0 && (
        <section>
          <h2>Partidas anteriores</h2>
          <ul className="list">
            {finished.map((match) => (
              <li key={match.id} className="list-row">
                <button type="button" className="list-main" onClick={() => go(matchHash(match.id, 'ganhadores'))}>
                  <strong>
                    {formatDay(match.createdAt)}, {formatTime(match.createdAt)}
                  </strong>
                  <span>
                    {plural(match.calls.length, 'bola', 'bolas')}. {winnersOf(match)}
                  </span>
                </button>
                <button type="button" className="link-danger" onClick={() => setDeleting(match)}>
                  Apagar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="home-footer">
        {offlineReady && <p>Pronto para usar sem internet neste celular.</p>}
        {!isInstalled() && (
          <button type="button" className="link" onClick={() => go('#/instalar')}>
            Instalar no celular
          </button>
        )}
      </footer>

      {deleting && (
        <Confirm
          title="Apagar esta partida?"
          text={`A partida de ${formatDay(deleting.createdAt)} e os ganhadores dela serão apagados deste celular. Não dá para desfazer.`}
          confirmLabel="Apagar partida"
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            store.remove(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </main>
  );
}
