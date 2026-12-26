import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INSTALL_WAIT_MS } from '../app/device';
import { openApp } from '../test/app';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

/** Imita o navegador liberando a instalação. */
async function offerInstall(prompt = vi.fn(() => Promise.resolve())) {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
  await act(async () => void window.dispatchEvent(event));
  return prompt;
}

describe('navegador com popup de instalação', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(window, { onbeforeinstallprompt: null });
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(window, 'onbeforeinstallprompt');
  });

  it('um toque abre o popup do navegador, sem janela do app', async () => {
    openApp();
    const prompt = await offerInstall();
    click('Instalar o app');
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('tocou antes da hora: espera e abre o popup sozinho', async () => {
    openApp();
    click('Instalar o app');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Abrindo a instalação…' })).toBeTruthy();
    const prompt = await offerInstall();
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Instalar o app' })).toBeTruthy();
  });

  it('se demorar demais, avisa, e o toque seguinte abre o popup', async () => {
    openApp();
    click('Instalar o app');
    act(() => void vi.advanceTimersByTime(INSTALL_WAIT_MS));
    expect(screen.getByRole('status').textContent).toContain('abra pelo ícone');
    expect(screen.queryByRole('dialog')).toBeNull();
    // Tarde demais para abrir sozinho: o navegador exige um toque novo.
    const prompt = await offerInstall();
    expect(prompt).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toContain('Instalação liberada');
    click('Instalar o app');
    expect(prompt).toHaveBeenCalledOnce();
  });

  it('popup recusado pelo navegador pode ser tentado de novo', async () => {
    openApp();
    const prompt = await offerInstall(vi.fn(() => Promise.reject(new Error('NotAllowedError'))));
    await act(async () => click('Instalar o app'));
    await act(async () => click('Instalar o app'));
    expect(prompt).toHaveBeenCalledTimes(2);
  });
});

describe('sem popup de instalação', () => {
  it('no iPhone, o botão já diz que são instruções', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
    openApp();
    expect(screen.queryByRole('button', { name: 'Instalar o app' })).toBeNull();
    click('Como instalar no iPhone');
    expect(screen.getByRole('dialog').textContent).toContain('Adicionar à Tela de Início');
    vi.restoreAllMocks();
  });
});

// Por último: instalar vale para o resto da sessão.
it('o botão some depois de instalado', () => {
  openApp();
  expect(screen.getByRole('button', { name: 'Como instalar' })).toBeTruthy();
  act(() => void window.dispatchEvent(new Event('appinstalled')));
  expect(screen.queryByRole('button', { name: 'Como instalar' })).toBeNull();
});
