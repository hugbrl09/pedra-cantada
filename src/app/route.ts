import { useSyncExternalStore } from 'react';

export const TABS = ['painel', 'conferir', 'bolas', 'ganhadores', 'caixa'] as const;
export type Tab = (typeof TABS)[number];
export type MatchView = Tab | 'desempate';

export type Route =
  | { name: 'inicio' }
  | { name: 'nova' }
  | { name: 'instalar' }
  | { name: 'partida'; id: string; view: MatchView };

/** Rotas no hash: funcionam em qualquer hospedagem estática e offline. */
export function parseRoute(hash: string): Route {
  const [first, id, view] = hash.replace(/^#?\/?/, '').split('/');
  if (first === 'nova') return { name: 'nova' };
  if (first === 'instalar') return { name: 'instalar' };
  if (first === 'partida' && id) {
    const known = [...TABS, 'desempate'].find((item) => item === view);
    return {
      name: 'partida',
      id: decodeURIComponent(id),
      view: (known as MatchView | undefined) ?? 'painel',
    };
  }
  return { name: 'inicio' };
}

export const matchHash = (id: string, view: MatchView = 'painel'): string =>
  `#/partida/${encodeURIComponent(id)}/${view}`;

export function go(hash: string): void {
  window.location.hash = hash;
}

/** Troca sem empilhar: o "voltar" do Android sai da partida, não da aba. */
export function replaceWith(hash: string): void {
  window.location.replace(hash);
}

function subscribe(listener: () => void): () => void {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseRoute(hash);
}
