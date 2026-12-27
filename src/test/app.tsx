import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';
import { App } from '../app/App';
import { matchHash } from '../app/route';
import { store } from '../app/store';
import type { Match } from '../domain/types';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false], offlineReady: [false], updateServiceWorker: vi.fn() }),
}));

export const user = userEvent.setup({ delay: null });

const nameOf = (button: Element) => (button.getAttribute('aria-label') ?? button.textContent).trim();

const buttonsNamed = (name: string, area: ParentNode) =>
  [...area.querySelectorAll('button')].filter((button) => nameOf(button) === name);

export const hasButton = (name: string) => buttonsNamed(name, document).length > 0;

/** Toca no único botão com este nome. Busca direta: por papel é lento com 75 bolas na tela. */
export async function tap(name: string, area: ParentNode = document) {
  const found = buttonsNamed(name, area);
  if (found.length !== 1) throw new Error(`Há ${found.length} botões "${name}" na tela`);
  await user.click(found[0]!);
}

/** Toca num botão da janela aberta. */
export async function tapInDialog(name: string) {
  const dialog = document.querySelector('dialog[open]');
  if (!dialog) throw new Error('Nenhuma janela aberta');
  await tap(name, dialog);
}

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

export async function startMatch(options: { globe90?: boolean; oneLine?: boolean; room?: boolean } = {}) {
  openApp();
  await tap('Nova partida');
  if (options.globe90) await tap('1 a 90');
  if (options.oneLine) await tap('Uma só');
  if (!options.room) await tap('Sem sala');
  await tap('Começar');
}

/** Abre direto em Conferir, com as bolas já chamadas. */
export function openCheck(match: Match) {
  store.add(match);
  window.location.hash = matchHash(match.id, 'conferir');
  openApp();
}

beforeEach(() => {
  store.reload();
  window.location.hash = '';
  window.scrollTo = vi.fn() as typeof window.scrollTo;
});
