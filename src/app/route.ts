import { useSyncExternalStore } from 'react';
import { parseRoomCode } from '../domain/room';

export const TABS = ['painel', 'conferir', 'bolas', 'ganhadores', 'caixa'] as const;
export type Tab = (typeof TABS)[number];
export type MatchView = Tab | 'desempate';

export type Route =
  | { name: 'inicio' }
  | { name: 'nova' }
  | { name: 'entrar' }
  | { name: 'sala'; code: string }
  | { name: 'partida'; id: string; view: MatchView };

/** Rotas no hash: funcionam em qualquer hospedagem estática e offline. */
export function parseRoute(hash: string): Route {
  const [first, id, view] = hash.replace(/^#?\/?/, '').split('/');
  if (first === 'nova') return { name: 'nova' };
  if (first === 'entrar') return { name: 'entrar' };
  if (first === 'sala') {
    const code = parseRoomCode(id ?? '');
    return code ? { name: 'sala', code } : { name: 'entrar' };
  }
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

export const roomHash = (code: string): string => `#/sala/${code}`;

/** O endereço que vai no QR code: a câmera do celular abre direto na sala. */
export const roomLink = (code: string): string =>
  `${window.location.origin}${window.location.pathname}${roomHash(code)}`;

/** O código dentro do QR code de uma sala, ou null se ele é de outra coisa. */
export function roomCodeFromLink(text: string): string | null {
  const found = /#\/sala\/(\d{6})$/.exec(text.trim());
  return found ? parseRoomCode(found[1]!) : null;
}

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
