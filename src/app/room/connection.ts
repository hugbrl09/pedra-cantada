import { isFinalClose, parseRoomMessage, ROOM_CLOSE, type HostMessage, type RoomMessage } from '../../domain/room';

/** Endereço do servidor das salas. Sem ele, o app esconde tudo o que é de sala. */
export const ROOM_SERVER: string = import.meta.env.VITE_ROOM_SERVER ?? '';
export const hasRooms = ROOM_SERVER !== '';

export type Link = 'conectando' | 'ligada' | 'caiu';

interface Handlers {
  onLink(link: Link): void;
  onMessage(message: RoomMessage): void;
  /** Acabou de vez: a sala não existe mais ou recusou a entrada. */
  onEnd(code: number): void;
}

export interface Connection {
  /** Devolve false quando não há conexão agora. */
  send(message: HostMessage): boolean;
  close(): void;
}

const OPEN_TIMEOUT_MS = 10_000;
export const HEARTBEAT_MS = 12_000;
/** Sem ouvir nada por este tempo, a conexão morreu mesmo parecendo aberta. */
const SILENCE_MS = HEARTBEAT_MS * 2;
const RETRY_MS = [1_000, 2_000, 4_000, 8_000, 15_000];

/** Conexão que se refaz sozinha. Celular dorme, troca de rede e perde sinal. */
export function connectRoom(code: string, handlers: Handlers): Connection {
  const url = `${ROOM_SERVER.replace(/^http/, 'ws')}/salas/${code}`;
  let socket: WebSocket | null = null;
  let attempts = 0;
  let lastHeard = 0;
  let stopped = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let openTimer: ReturnType<typeof setTimeout> | undefined;

  const release = () => {
    clearTimeout(openTimer);
    clearTimeout(retryTimer);
    const old = socket;
    socket = null;
    // Os avisos do socket antigo são ignorados porque ele já não é o atual.
    old?.close();
  };

  const stop = () => {
    stopped = true;
    release();
    clearInterval(heartbeat);
    window.removeEventListener('online', wake);
    window.removeEventListener('offline', drop);
    document.removeEventListener('visibilitychange', wake);
  };

  const end = (reason: number) => {
    stop();
    handlers.onEnd(reason);
  };

  function drop() {
    if (stopped) return;
    release();
    handlers.onLink('caiu');
    const wait = RETRY_MS[Math.min(attempts, RETRY_MS.length - 1)]!;
    attempts += 1;
    // Um pouco de acaso, para a sala inteira não voltar no mesmo instante.
    retryTimer = setTimeout(open, wait * (0.8 + Math.random() * 0.4));
  }

  function open() {
    release();
    const current = new WebSocket(url);
    socket = current;
    openTimer = setTimeout(drop, OPEN_TIMEOUT_MS);
    current.onopen = () => {
      if (socket !== current) return;
      clearTimeout(openTimer);
      attempts = 0;
      lastHeard = Date.now();
      handlers.onLink('ligada');
    };
    current.onmessage = (event) => {
      if (socket !== current) return;
      lastHeard = Date.now();
      const message = typeof event.data === 'string' ? parseRoomMessage(event.data) : null;
      if (message?.type === 'ended') end(ROOM_CLOSE.ended);
      else if (message) handlers.onMessage(message);
    };
    current.onclose = (event) => {
      if (socket !== current) return;
      if (isFinalClose(event.code)) end(event.code);
      else drop();
    };
  }

  const isOpen = () => socket?.readyState === WebSocket.OPEN;

  function beat() {
    if (!isOpen()) return;
    if (Date.now() - lastHeard > SILENCE_MS) drop();
    else socket!.send('ping');
  }

  /** Voltou a internet ou a tela acendeu: não espera a próxima tentativa. */
  function wake() {
    if (document.visibilityState !== 'visible') return;
    if (isOpen()) beat();
    else if (socket?.readyState !== WebSocket.CONNECTING) open();
  }

  const heartbeat = setInterval(beat, HEARTBEAT_MS);
  window.addEventListener('online', wake);
  window.addEventListener('offline', drop);
  document.addEventListener('visibilitychange', wake);
  handlers.onLink('conectando');
  open();

  return {
    send(message) {
      if (!isOpen()) return false;
      socket!.send(JSON.stringify(message));
      return true;
    },
    close: stop,
  };
}
