import { DurableObject } from 'cloudflare:workers';
import {
  createRoomCode,
  parseHostMessage,
  parseRoomCode,
  ROOM_CLOSE,
  type RoomMessage,
  type RoomState,
} from '../src/domain/room';

/**
 * Servidor das salas ao vivo. Cada sala é um objeto próprio, que guarda a última
 * situação da partida e repassa para quem assiste. Quem manda na partida é o
 * celular de quem marca: aqui nada é calculado nem corrigido.
 */

interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  CREATE_LIMIT: RateLimit;
  JOIN_LIMIT: RateLimit;
  /** Sites que podem usar as salas, separados por vírgula. "*" só em testes. */
  ORIGINS: string;
  /** Horas sem uso até a sala se apagar. */
  IDLE_HOURS: string;
}

interface StoredRoom {
  tokenHash: string;
  state: RoomState | null;
  lastActivity: number;
}

const MAX_MESSAGE = 16_384;
const MAX_CONNECTIONS = 300;
const CREATE_ATTEMPTS = 8;

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

async function sha256(text: string): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}

const randomFraction = (): number => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

async function createRoom(env: Env): Promise<{ code: string; token: string } | null> {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256(token);
  for (let attempt = 0; attempt < CREATE_ATTEMPTS; attempt += 1) {
    const code = createRoomCode(randomFraction);
    if (await env.ROOMS.getByName(code).open(tokenHash)) return { code, token };
  }
  return null;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/' && request.method === 'GET') {
      return new Response('Pedra Cantada: servidor das salas no ar.');
    }

    // Não é senha: só evita que outros sites gastem o limite grátis daqui.
    const origin = request.headers.get('Origin') ?? '';
    const allowed = env.ORIGINS.split(',').map((item) => item.trim());
    if (!allowed.includes('*') && !allowed.includes(origin)) {
      return new Response('Origem não permitida.', { status: 403 });
    }
    const headers = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
    const key = request.headers.get('CF-Connecting-IP') ?? 'local';

    if (pathname === '/salas' && request.method === 'POST') {
      if (!(await env.CREATE_LIMIT.limit({ key })).success) {
        return new Response('Muitas salas criadas. Espere um minuto.', { status: 429, headers });
      }
      const room = await createRoom(env);
      return room
        ? Response.json(room, { status: 201, headers })
        : new Response('Não foi possível criar a sala.', { status: 503, headers });
    }

    const code = parseRoomCode(/^\/salas\/(\d{6})$/.exec(pathname)?.[1] ?? '');
    if (code && request.headers.get('Upgrade') === 'websocket') {
      // Folgado de propósito: a festa inteira entra pelo mesmo Wi-Fi.
      if (!(await env.JOIN_LIMIT.limit({ key })).success) {
        return new Response('Muitas entradas. Espere um minuto.', { status: 429, headers });
      }
      return env.ROOMS.getByName(code).fetch(request);
    }
    return new Response('Não encontrado.', { status: 404, headers });
  },
} satisfies ExportedHandler<Env>;

export class Room extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Responde ao sinal de vida sem acordar a sala.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  /** Reserva o código. Devolve false se já há uma sala nele. */
  async open(tokenHash: string): Promise<boolean> {
    if (await this.read()) return false;
    await this.save({ tokenHash, state: null, lastActivity: Date.now() });
    await this.ctx.storage.setAlarm(Date.now() + this.idleMs());
    return true;
  }

  async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    const room = await this.read();
    const full = this.connected().length >= MAX_CONNECTIONS;
    if (!room || full) {
      server.accept();
      server.close(room ? ROOM_CLOSE.full : ROOM_CLOSE.missing);
    } else {
      this.ctx.acceptWebSocket(server);
      this.send(server, { type: 'state', state: room.state });
      this.tellHosts();
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer): Promise<void> {
    const message = typeof data === 'string' && data.length <= MAX_MESSAGE ? parseHostMessage(data) : null;
    const room = await this.read();
    if (!room) return socket.close(ROOM_CLOSE.missing);
    if (!message) return socket.close(1008);

    if (message.type === 'host') {
      if ((await sha256(message.token)) !== room.tokenHash) return socket.close(ROOM_CLOSE.denied);
      socket.serializeAttachment('host');
      this.tellHosts();
      return;
    }
    // Quem assiste não manda nada.
    if (!this.isHost(socket)) return socket.close(ROOM_CLOSE.denied);
    if (message.type === 'end') return this.end();

    await this.save({ ...room, state: message.state, lastActivity: Date.now() });
    for (const other of this.connected()) {
      if (!this.isHost(other)) this.send(other, message);
    }
  }

  webSocketClose(socket: WebSocket): void {
    this.tellHosts(socket);
  }

  webSocketError(socket: WebSocket): void {
    this.tellHosts(socket);
  }

  async alarm(): Promise<void> {
    const room = await this.read();
    if (!room) return;
    const due = room.lastActivity + this.idleMs();
    if (Date.now() < due) await this.ctx.storage.setAlarm(due);
    else await this.end();
  }

  /** Apaga tudo e libera o código. */
  private async end(): Promise<void> {
    await this.ctx.storage.deleteAll();
    for (const socket of this.connected()) {
      this.send(socket, { type: 'ended' });
      socket.close(ROOM_CLOSE.ended);
    }
  }

  private idleMs = (): number => Number(this.env.IDLE_HOURS) * 3_600_000;

  private read = (): Promise<StoredRoom | undefined> => this.ctx.storage.get<StoredRoom>('room');

  private save = (room: StoredRoom): Promise<void> => this.ctx.storage.put('room', room);

  private connected = (): WebSocket[] =>
    this.ctx.getWebSockets().filter((socket) => socket.readyState === WebSocket.OPEN);

  private isHost = (socket: WebSocket): boolean => socket.deserializeAttachment() === 'host';

  private send(socket: WebSocket, message: RoomMessage): void {
    try {
      socket.send(JSON.stringify(message));
    } catch {
      // Caiu neste instante: quando voltar, recebe a partida inteira.
    }
  }

  private tellHosts(leaving?: WebSocket): void {
    const sockets = this.connected().filter((socket) => socket !== leaving);
    const hosts = sockets.filter(this.isHost);
    const count = sockets.length - hosts.length;
    for (const host of hosts) this.send(host, { type: 'people', count });
  }
}
