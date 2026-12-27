import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROOM_CLOSE } from '../../domain/room';
import { FakeSocket, useFakeServer } from '../../test/fakeServer';
import { connectRoom, HEARTBEAT_MS, type Connection } from './connection';

describe('conexão com a sala', () => {
  let connection: Connection;
  const handlers = { onLink: vi.fn(), onMessage: vi.fn(), onEnd: vi.fn() };
  const links = () => handlers.onLink.mock.calls.map(([link]) => link as string);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    useFakeServer();
    connection = connectRoom('482915', handlers);
  });
  afterEach(() => {
    connection.close();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('volta sozinha depois de cair', () => {
    expect(FakeSocket.last.url).toBe('ws://sala.teste/salas/482915');
    FakeSocket.last.accept();
    FakeSocket.last.fail();
    expect(links()).toEqual(['conectando', 'ligada', 'caiu']);
    vi.advanceTimersByTime(1_500);
    expect(FakeSocket.all).toHaveLength(2);
    FakeSocket.last.accept();
    expect(links().at(-1)).toBe('ligada');
  });

  it('percebe a conexão que morreu sem avisar', () => {
    const first = FakeSocket.last;
    first.accept();
    vi.advanceTimersByTime(HEARTBEAT_MS);
    expect(first.sent).toEqual(['ping']);
    first.onmessage?.({ data: 'pong' });
    vi.advanceTimersByTime(HEARTBEAT_MS * 2);
    expect(links().at(-1)).toBe('ligada');
    vi.advanceTimersByTime(HEARTBEAT_MS);
    expect(links().at(-1)).toBe('caiu');
  });

  it('desiste da tentativa que não responde e tenta de novo', () => {
    vi.advanceTimersByTime(12_000);
    expect(FakeSocket.all.length).toBeGreaterThan(1);
    expect(FakeSocket.all[0]!.readyState).toBe(FakeSocket.CLOSED);
  });

  it('quando a internet volta, não espera a próxima tentativa', () => {
    FakeSocket.last.accept();
    window.dispatchEvent(new Event('offline'));
    expect(links().at(-1)).toBe('caiu');
    window.dispatchEvent(new Event('online'));
    expect(FakeSocket.all).toHaveLength(2);
  });

  it('para de vez quando a sala não existe ou foi encerrada', () => {
    FakeSocket.last.fail(ROOM_CLOSE.missing);
    expect(handlers.onEnd).toHaveBeenCalledExactlyOnceWith(ROOM_CLOSE.missing);
    vi.advanceTimersByTime(60_000);
    window.dispatchEvent(new Event('online'));
    expect(FakeSocket.all).toHaveLength(1);
  });
});
