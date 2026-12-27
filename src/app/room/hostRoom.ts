import { useSyncExternalStore } from 'react';
import { parseRoomCode, toRoomState, type RoomState } from '../../domain/room';
import { store } from '../store';
import { connectRoom, hasRooms, ROOM_SERVER, type Connection, type Link } from './connection';

/**
 * A sala aberta por este celular. Só acompanha as partidas salvas e repassa: se
 * a internet cair, o jogo segue igual e a sala se acerta na volta.
 */

export const HOST_KEY = 'pedra-cantada:sala';
const WANTED_KEY = 'pedra-cantada:quer-sala';
const CREATE_TIMEOUT_MS = 10_000;

interface SavedRoom {
  code: string;
  /** Prova de que a sala é deste celular. Não aparece na tela nem no QR code. */
  token: string;
  /** Última partida mostrada, para continuar nela depois de encerrada. */
  matchId: string | null;
}

export interface HostRoom {
  code: string | null;
  link: Link;
  people: number;
  status: 'livre' | 'abrindo' | 'falhou';
  /** O convite, com o QR code, está na tela. */
  inviting: boolean;
}

const CLOSED: HostRoom = { code: null, link: 'conectando', people: 0, status: 'livre', inviting: false };

let snapshot = CLOSED;
let saved: SavedRoom | null = null;
let connection: Connection | null = null;
let lastSent = '';
let attempt = 0;
const listeners = new Set<() => void>();

function set(next: Partial<HostRoom>): void {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((listener) => listener());
}

function save(room: SavedRoom | null): void {
  saved = room;
  try {
    if (room) localStorage.setItem(HOST_KEY, JSON.stringify(room));
    else localStorage.removeItem(HOST_KEY);
  } catch {
    // Sem espaço: a sala funciona até o app fechar.
  }
}

function readSaved(): SavedRoom | null {
  try {
    const value = JSON.parse(localStorage.getItem(HOST_KEY) ?? 'null') as Partial<SavedRoom> | null;
    const code = parseRoomCode(String(value?.code ?? ''));
    return code && typeof value?.token === 'string'
      ? { code, token: value.token, matchId: value.matchId ?? null }
      : null;
  } catch {
    return null;
  }
}

function currentState(): RoomState | null {
  const { matches } = store.getSnapshot();
  const active = matches.find((match) => match.finishedAt === null);
  if (active && saved && saved.matchId !== active.id) save({ ...saved, matchId: active.id });
  const match = active ?? matches.find((item) => item.id === saved?.matchId);
  return match ? toRoomState(match) : null;
}

function publish(): void {
  if (!saved || !connection) return;
  const state = currentState();
  const text = JSON.stringify(state);
  if (text !== lastSent && connection.send({ type: 'state', state })) lastSent = text;
}

function forget(): void {
  connection?.close();
  connection = null;
  save(null);
  set(CLOSED);
}

function connect(room: SavedRoom): void {
  saved = room;
  set({ ...CLOSED, code: room.code, inviting: snapshot.inviting });
  connection = connectRoom(room.code, {
    onLink(link) {
      set({ link });
      if (link !== 'ligada') return;
      connection?.send({ type: 'host', token: room.token });
      lastSent = '';
      publish();
    },
    onMessage(message) {
      if (message.type === 'people') set({ people: message.count });
    },
    onEnd: forget,
  });
}

/** Abre a sala com o convite já na tela. A partida não espera por ela. */
export async function openRoom(): Promise<void> {
  if (snapshot.code || snapshot.status === 'abrindo') return;
  const current = ++attempt;
  set({ status: 'abrindo', inviting: true });
  try {
    const response = await fetch(`${ROOM_SERVER}/salas`, {
      method: 'POST',
      signal: AbortSignal.timeout(CREATE_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`sala: ${response.status}`);
    const { code, token } = (await response.json()) as { code: string; token: string };
    // Desistiu enquanto abria: a sala vazia se apaga sozinha no servidor.
    if (current !== attempt) return;
    const room = { code, token, matchId: null };
    save(room);
    connect(room);
  } catch {
    if (current === attempt) set({ status: 'falhou' });
  }
}

export function giveUpRoom(): void {
  attempt += 1;
  set({ status: 'livre', inviting: false });
}

export const showInvite = (inviting: boolean): void => set({ inviting });

/** A escolha de abrir ou não a sala vale para a próxima partida. */
export function wantsRoom(): boolean {
  try {
    return localStorage.getItem(WANTED_KEY) !== 'nao';
  } catch {
    return true;
  }
}

export function rememberWantsRoom(wanted: boolean): void {
  try {
    localStorage.setItem(WANTED_KEY, wanted ? 'sim' : 'nao');
  } catch {
    // Na próxima partida ele escolhe de novo.
  }
}

/** Sem internet, só este celular esquece a sala. Ela se apaga sozinha depois. */
export function endRoom(): void {
  connection?.send({ type: 'end' });
  forget();
}

/** Retoma a sala que estava aberta quando o app fechou. */
export function startHostRoom(): () => void {
  const room = hasRooms ? readSaved() : null;
  if (room) connect(room);
  const unsubscribe = store.subscribe(publish);
  return () => {
    unsubscribe();
    connection?.close();
    connection = null;
    saved = null;
    snapshot = CLOSED;
  };
}

export const useHostRoom = (): HostRoom =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
  );
