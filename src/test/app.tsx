import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';
import { App } from '../app/App';
import { store } from '../app/store';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false], offlineReady: [false], updateServiceWorker: vi.fn() }),
}));

export const user = userEvent.setup({ delay: null });

export const tap = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));

/** Busca direta: procurar por papel é lento com 75 bolas na tela. */
export async function callBalls(...labels: string[]) {
  for (const label of labels) {
    const cell = document.querySelector(`button[aria-label^="${label},"]`);
    if (!cell) throw new Error(`Bola ${label} não está no painel`);
    await user.click(cell);
  }
}

/** Escolhe números na aba Conferir, na ordem em que o app pede. */
export async function fillCard(...labels: string[]) {
  for (const label of labels) {
    const choice = document.querySelector(`button[aria-label="Pôr ${label}"]`);
    if (!choice) throw new Error(`${label} não está entre as opções`);
    await user.click(choice);
  }
}

export const openApp = () => render(<App />);

export async function startMatch(options: { globe90?: boolean } = {}) {
  openApp();
  await tap('Nova partida');
  if (options.globe90) await tap('1 a 90');
  await tap('Começar');
}

beforeEach(() => {
  store.reload();
  window.location.hash = '';
  window.scrollTo = vi.fn() as typeof window.scrollTo;
});
