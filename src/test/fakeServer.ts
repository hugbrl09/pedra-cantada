import { act } from '@testing-library/react';
import { vi } from 'vitest';
import type { RoomMessage, RoomState } from '../domain/room';

/** Conexão controlada pelo teste, no lugar da internet. */
export class FakeSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 3;
  static all: FakeSocket[] = [];
  static get last(): FakeSocket {
    return FakeSocket.all.at(-1)!;
  }

  readyState = FakeSocket.CONNECTING;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;

  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }

  send(text: string) {
    this.sent.push(text);
  }

  close() {
    this.readyState = FakeSocket.CLOSED;
  }

  /** O que chegou ao servidor, sem os sinais de vida. */
  get messages(): { type: string; state?: RoomState; token?: string }[] {
    return this.sent.filter((text) => text !== 'ping').map((text) => JSON.parse(text) as { type: string });
  }

  accept() {
    act(() => {
      this.readyState = FakeSocket.OPEN;
      this.onopen?.();
    });
  }

  deliver(message: RoomMessage) {
    act(() => this.onmessage?.({ data: JSON.stringify(message) }));
  }

  fail(code = 1006) {
    act(() => {
      this.readyState = FakeSocket.CLOSED;
      this.onclose?.({ code });
    });
  }
}

export function useFakeServer() {
  FakeSocket.all = [];
  vi.stubGlobal('WebSocket', FakeSocket);
  const create = vi.fn(() => Promise.resolve(Response.json({ code: '482915', token: 'segredo' }, { status: 201 })));
  vi.stubGlobal('fetch', create);
  return create;
}
