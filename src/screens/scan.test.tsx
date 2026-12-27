import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { roomCodeFromLink } from '../app/route';
import { hasButton, openApp, tap, tapInDialog } from '../test/app';
import { FakeSocket, useFakeServer } from '../test/fakeServer';

/** O que a câmera "vê". Sem nada, o leitor lança erro, como o de verdade. */
let seen: string | null = null;
vi.mock('qr/decode.js', () => ({
  decodeQR: () => {
    if (seen === null) throw new Error('sem QR code');
    return seen;
  },
}));

const track = { stop: vi.fn(), addEventListener: vi.fn() };
const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
const camera = vi.fn<() => Promise<unknown>>();

beforeEach(() => {
  seen = null;
  vi.clearAllMocks();
  useFakeServer();
  camera.mockResolvedValue(stream);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: camera } });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(1280);
  vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(720);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
    getImageData: vi.fn(),
  } as unknown as null);
});
afterEach(() => {
  Reflect.deleteProperty(navigator, 'mediaDevices');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function openJoin() {
  openApp();
  await tap('Entrar numa sala');
  await screen.findByLabelText('Código da sala');
}

describe('leitor de QR code', () => {
  it('ignora QR code de outra coisa e entra na sala com o certo', async () => {
    await openJoin();
    await tap('Ler QR code');
    seen = 'https://exemplo.com/promocao';
    await screen.findByText(/não é de uma sala/);
    expect(FakeSocket.all).toHaveLength(0);
    seen = 'https://hugbrl09.github.io/pedra-cantada/#/sala/482915';
    await screen.findByText('Entrando na sala…');
    expect(FakeSocket.last.url).toBe('ws://sala.teste/salas/482915');
    expect(track.stop).toHaveBeenCalled();
  });

  it.each([
    ['NotAllowedError', 'A câmera está bloqueada'],
    ['NotFoundError', 'Não achei uma câmera'],
    ['NotReadableError', 'A câmera não abriu'],
  ])('%s: explica e deixa digitar o código', async (name, message) => {
    camera.mockRejectedValue(new DOMException('', name));
    await openJoin();
    await tap('Ler QR code');
    expect((await screen.findByRole('alert')).textContent).toContain(message);
    await tapInDialog('Digitar o código');
    expect(document.querySelector('dialog')).toBeNull();
    expect(screen.getByLabelText('Código da sala')).toBeTruthy();
  });

  it('fechar desliga a câmera, até se a permissão chegar depois', async () => {
    let allow!: (value: unknown) => void;
    camera.mockReturnValueOnce(new Promise((done) => (allow = done)));
    await openJoin();
    await tap('Ler QR code');
    await tapInDialog('Digitar o código');
    expect(track.stop).not.toHaveBeenCalled();
    await act(async () => allow(stream));
    expect(track.stop).toHaveBeenCalled();
  });

  it('sem suporte a câmera, não oferece o leitor', async () => {
    Reflect.deleteProperty(navigator, 'mediaDevices');
    await openJoin();
    expect(hasButton('Ler QR code')).toBe(false);
    expect(document.body.textContent).toContain('Aponte a câmera do celular');
  });

  it('só aceita endereço de sala', () => {
    expect(roomCodeFromLink('https://hugbrl09.github.io/pedra-cantada/#/sala/482915')).toBe('482915');
    for (const other of ['482915', 'https://x.com/#/sala/48291', 'https://x.com/#/sala/082915', '#/partida/482915', '']) {
      expect(roomCodeFromLink(other)).toBeNull();
    }
  });
});
