import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openApp, tap } from '../test/app';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36';
const useDevice = (userAgent: string) =>
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent);

/** Imita o Chrome avisando que o app pode ser instalado. */
function offerInstall() {
  const prompt = vi.fn(() => Promise.resolve());
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
  act(() => void window.dispatchEvent(event));
  return { prompt, event };
}

afterEach(() => vi.restoreAllMocks());

describe('instalar o app', () => {
  it('no iPhone, o toque mostra os passos', async () => {
    useDevice(IPHONE);
    openApp();
    await tap('Instalar o app');
    const dialog = screen.getByRole('dialog', { name: 'Instalar o app' });
    expect(dialog.textContent).toContain('Adicionar à Tela de Início');
    await tap('Fechar');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('no Android, um toque só abre o popup do navegador', async () => {
    useDevice(ANDROID);
    openApp();
    const { prompt, event } = offerInstall();
    expect(event.defaultPrevented).toBe(true);
    await tap('Instalar o app');
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();
    // Cancelou: o mesmo pedido não serve de novo, então o próximo toque explica.
    await tap('Instalar o app');
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.getByRole('dialog').textContent).toContain('menu de três pontos');
  });

  it('se o popup for liberado com os passos abertos, oferece instalar ali', async () => {
    useDevice(ANDROID);
    openApp();
    await tap('Instalar o app');
    const { prompt } = offerInstall();
    await tap('Instalar agora');
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // Por último: instalar vale para o resto da sessão.
  it('some depois de instalado', () => {
    openApp();
    expect(screen.getByRole('button', { name: 'Instalar o app' })).toBeTruthy();
    act(() => void window.dispatchEvent(new Event('appinstalled')));
    expect(screen.queryByRole('button', { name: 'Instalar o app' })).toBeNull();
  });
});
