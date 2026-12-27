import { useCallback, useEffect, useState } from 'react';
import { newBall, newWins, parseRoomCode, type RoomState, type RoomWin } from '../../domain/room';
import { connectRoom, type Link } from './connection';

export interface RoomView {
  link: Link;
  /** Falso até chegar a primeira situação da sala. */
  loaded: boolean;
  state: RoomState | null;
  /** Bola para mostrar em tela cheia agora. */
  shown: number | null;
  /** Vitórias para anunciar agora. */
  announced: RoomWin[];
  /** Preenchido quando a sala acabou ou nunca existiu. */
  endedWith: number | null;
}

const START: RoomView = {
  link: 'conectando',
  loaded: false,
  state: null,
  shown: null,
  announced: [],
  endedWith: null,
};

function receive(view: RoomView, state: RoomState | null): RoomView {
  const fresh = newWins(view.state, state);
  // O anúncio some se a vitória foi removida ou se já saiu outra bola.
  const moved = state?.matchId !== view.state?.matchId || state?.calls.length !== view.state?.calls.length;
  const still = moved ? [] : view.announced.filter((win) => state?.wins.some((item) => item.id === win.id));
  // Se a bola foi desfeita, sai da tela na hora. O "Bateu!" passa na frente dela.
  const kept = state?.calls.at(-1) === view.shown ? view.shown : null;
  const shown = fresh.length > 0 ? null : (newBall(view.state, state) ?? kept);
  return { ...view, loaded: true, state, shown, announced: [...still, ...fresh] };
}

/** Acompanha a sala. Quem usa troca a `key` ao mudar de código. */
export function useRoomView(code: string): RoomView & { dismiss: () => void; hideBall: () => void } {
  const [view, setView] = useState(START);
  useEffect(() => {
    const connection = connectRoom(code, {
      onLink: (link) => setView((current) => ({ ...current, link })),
      onMessage: (message) => {
        if (message.type === 'state') setView((current) => receive(current, message.state));
      },
      onEnd: (endedWith) => {
        forgetLastRoom();
        setView((current) => ({ ...current, endedWith }));
      },
    });
    return () => connection.close();
  }, [code]);
  const dismiss = useCallback(() => setView((current) => ({ ...current, announced: [] })), []);
  const hideBall = useCallback(() => setView((current) => ({ ...current, shown: null })), []);
  return { ...view, dismiss, hideBall };
}

/** A última sala em que este celular entrou, para voltar sem digitar de novo. */
export const LAST_ROOM_KEY = 'pedra-cantada:ultima-sala';
const LAST_ROOM_MS = 12 * 3_600_000;

export function rememberLastRoom(code: string): void {
  try {
    localStorage.setItem(LAST_ROOM_KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    // É só um atalho.
  }
}

export function forgetLastRoom(): void {
  localStorage.removeItem(LAST_ROOM_KEY);
}

export function readLastRoom(): string | null {
  try {
    const value = JSON.parse(localStorage.getItem(LAST_ROOM_KEY) ?? 'null') as { code?: string; at?: number } | null;
    return value && Date.now() - Number(value.at) < LAST_ROOM_MS ? parseRoomCode(String(value.code)) : null;
  } catch {
    return null;
  }
}
