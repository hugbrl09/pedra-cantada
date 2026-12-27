import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness } from 'wrangler';
import { ROOM_CLOSE, type RoomState } from '../src/domain/room';

const APP = 'https://hugbrl09.github.io';
const IDLE_MS = 2_500;
const server = createTestHarness({
  workers: [
    {
      configPath: new URL('./wrangler.jsonc', import.meta.url),
      vars: { IDLE_HOURS: String(IDLE_MS / 3_600_000) },
    },
  ],
});
let base: URL;
beforeAll(async () => {
  base = (await server.listen()).url;
}, 30_000);
afterAll(() => server.close());

const state = (calls: number[], extra: Partial<RoomState> = {}): RoomState => ({
  matchId: 'm1', globeSize: 75, finished: false, calls, wins: [], ...extra,
});

/** Uma conexão que guarda o que chegou, na ordem. */
function connect(code: string, origin = APP) {
  const url = new URL(`/salas/${code}`, base);
  url.protocol = 'ws:';
  const socket = new WebSocket(url, { headers: { Origin: origin } } as unknown as string[]);
  const received: unknown[] = [];
  const waiting: (() => void)[] = [];
  const wake = () => waiting.splice(0).forEach((resolve) => resolve());
  let closed: number | null = null;
  socket.addEventListener('message', (event) => {
    received.push(event.data === 'pong' ? 'pong' : JSON.parse(String(event.data)));
    wake();
  });
  socket.addEventListener('close', (event) => {
    closed = event.code;
    wake();
  });
  const until = async (done: () => boolean) => {
    const limit = Date.now() + 4_000;
    while (!done()) {
      if (Date.now() > limit) throw new Error(`Não chegou. Recebido: ${JSON.stringify(received)}, fechou: ${closed}`);
      await Promise.race([
        new Promise<void>((resolve) => waiting.push(resolve)),
        new Promise((resolve) => setTimeout(resolve, 100)),
      ]);
    }
  };
  return {
    send: (message: unknown) => socket.send(typeof message === 'string' ? message : JSON.stringify(message)),
    next: async () => {
      await until(() => received.length > 0);
      return received.shift();
    },
    closed: async () => {
      await until(() => closed !== null);
      return closed;
    },
    leave: () => socket.close(),
  };
}

const create = async (): Promise<{ code: string; token: string }> => {
  const response = await fetch(new URL('/salas', base), { method: 'POST', headers: { Origin: APP } });
  expect(response.status).toBe(201);
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe(APP);
  return response.json() as Promise<{ code: string; token: string }>;
};

async function host() {
  const room = await create();
  const socket = connect(room.code);
  expect(await socket.next()).toEqual({ type: 'state', state: null });
  socket.send({ type: 'host', token: room.token });
  expect(await socket.next()).toEqual({ type: 'people', count: 0 });
  return { ...room, socket };
}

describe('servidor das salas', () => {
  it('repassa cada bola, conta as pessoas e atualiza quem chega depois', async () => {
    const { code, socket } = await host();
    expect(code).toMatch(/^[1-9]\d{5}$/);
    const early = connect(code);
    expect(await early.next()).toEqual({ type: 'state', state: null });
    expect(await socket.next()).toEqual({ type: 'people', count: 1 });

    socket.send({ type: 'state', state: state([7]) });
    expect(await early.next()).toEqual({ type: 'state', state: state([7]) });
    socket.send({ type: 'state', state: state([7, 42]) });
    expect(await early.next()).toEqual({ type: 'state', state: state([7, 42]) });

    const late = connect(code);
    expect(await late.next()).toEqual({ type: 'state', state: state([7, 42]) });
    expect(await socket.next()).toEqual({ type: 'people', count: 2 });
    early.leave();
    expect(await socket.next()).toEqual({ type: 'people', count: 1 });
  });

  it('guarda só os campos conhecidos: nome não passa', async () => {
    const { code, socket } = await host();
    const viewer = connect(code);
    await viewer.next();
    const win = { id: 'w1', pattern: 'vertical', ball: 1 };
    socket.send({ type: 'state', state: { ...state([7]), cash: 100, wins: [{ ...win, playerName: 'Ana' }] } });
    expect(await viewer.next()).toEqual({ type: 'state', state: state([7], { wins: [win as never] }) });
  });

  it('só quem criou marca', async () => {
    const { code, socket } = await host();
    const viewer = connect(code);
    await viewer.next();
    const intruder = connect(code);
    await intruder.next();
    intruder.send({ type: 'state', state: state([1]) });
    expect(await intruder.closed()).toBe(ROOM_CLOSE.denied);
    const guesser = connect(code);
    await guesser.next();
    guesser.send({ type: 'host', token: 'chute' });
    expect(await guesser.closed()).toBe(ROOM_CLOSE.denied);
    const ender = connect(code);
    await ender.next();
    ender.send({ type: 'end' });
    expect(await ender.closed()).toBe(ROOM_CLOSE.denied);
    // A sala segue igual para quem estava nela.
    socket.send({ type: 'state', state: state([9]) });
    expect(await viewer.next()).toEqual({ type: 'state', state: state([9]) });
  });

  it('recusa mensagem estragada sem mexer na partida', async () => {
    const { code, socket } = await host();
    socket.send({ type: 'state', state: state([7, 7]) });
    expect(await socket.closed()).toBe(1008);
    expect(await connect(code).next()).toEqual({ type: 'state', state: null });
  });

  it('responde ao sinal de vida', async () => {
    const { socket } = await host();
    socket.send('ping');
    expect(await socket.next()).toBe('pong');
  });

  it('encerrar tira todos, e o código deixa de existir', async () => {
    const { code, socket } = await host();
    const viewer = connect(code);
    await viewer.next();
    socket.send({ type: 'end' });
    expect(await viewer.next()).toEqual({ type: 'ended' });
    expect(await connect(code).closed()).toBe(ROOM_CLOSE.missing);
  });

  it('se apaga sozinha sem uso, mas não enquanto há bola saindo', async () => {
    const { code, socket } = await host();
    const viewer = connect(code);
    await viewer.next();
    await new Promise((resolve) => setTimeout(resolve, IDLE_MS * 0.6));
    socket.send({ type: 'state', state: state([7]) });
    expect(await viewer.next()).toEqual({ type: 'state', state: state([7]) });
    // Já passou do prazo contado da criação, mas não do contado da última bola.
    await new Promise((resolve) => setTimeout(resolve, IDLE_MS * 0.6));
    expect(await connect(code).next()).toEqual({ type: 'state', state: state([7]) });
    expect(await viewer.next()).toEqual({ type: 'ended' });
    expect(await connect(code).closed()).toBe(ROOM_CLOSE.missing);
  }, 10_000);

  it('recusa outros sites, endereço errado e excesso de salas', async () => {
    const other = await fetch(new URL('/salas', base), { method: 'POST', headers: { Origin: 'https://exemplo.com' } });
    expect(other.status).toBe(403);
    expect((await fetch(new URL('/salas/12', base), { headers: { Origin: APP } })).status).toBe(404);
    const statuses = await Promise.all(
      Array.from({ length: 14 }, async () =>
        (await fetch(new URL('/salas', base), { method: 'POST', headers: { Origin: APP } })).status),
    );
    expect(statuses).toContain(429);
  });
});
