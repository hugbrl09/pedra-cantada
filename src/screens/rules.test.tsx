import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { store } from '../app/store';
import { callBalls, fillCard, hasButton, openCheck, startMatch, tap, tapInDialog, user } from '../test/app';
import { matchWith } from '../test/helpers';

const verdict = () => document.querySelector('[role=status]')?.textContent;
const wins = () => store.getSnapshot().matches[0]!.wins.map((win) => win.pattern);

async function winWith(pattern: string, ...labels: string[]) {
  await tap('Conferir');
  await user.type(screen.getByLabelText(/Número da cartela/), '001');
  await tap(pattern);
  await fillCard(...labels);
}

describe('regras da partida', () => {
  it('sem limite, registra horizontal e vertical da mesma cartela', async () => {
    openCheck(matchWith([1, 2, 3, 4, 5, 16, 31, 46, 61]));
    await winWith('Vertical', 'B 1', 'B 2', 'B 3', 'B 4', 'B 5');
    await tap('Registrar');
    await winWith('Horizontal', 'B 1', 'I 16', 'N 31', 'G 46', 'O 61');
    expect(verdict()).toContain('Bateu!');
    await tap('Registrar');
    expect(wins()).toEqual(['vertical', 'horizontal']);
  });

  it('sem limite, a mesma linha não entra duas vezes', async () => {
    openCheck(matchWith([1, 2, 3, 4, 5]));
    await winWith('Vertical', 'B 1', 'B 2', 'B 3', 'B 4', 'B 5');
    await tap('Registrar');
    await winWith('Vertical', 'B 1', 'B 2', 'B 3', 'B 4', 'B 5');
    expect(verdict()).toContain('já ganhou com esta linha');
    expect(hasButton('Registrar')).toBe(false);
    expect(hasButton('Mudar regra')).toBe(false);
  });

  it('libera a cartela bloqueada mudando a regra ali mesmo', async () => {
    await startMatch({ oneLine: true });
    await callBalls('B 1', 'B 2', 'B 3', 'B 4', 'B 5');
    await winWith('Vertical', 'B 1', 'B 2', 'B 3', 'B 4', 'B 5');
    await tap('Registrar');
    await tap('Conferir');
    await user.type(screen.getByLabelText(/Número da cartela/), '001');
    expect(verdict()).toContain('Agora só vale cartela cheia');
    await tap('Mudar regra');
    await tapInDialog('Sem limite');
    await tapInDialog('Pronto');
    expect(verdict()).not.toContain('Não vale');
    expect(screen.getByLabelText('Escolher número')).toBeTruthy();
    expect(wins()).toEqual(['vertical']);
  });

  it('desligar a diagonal com ela aberta volta para a horizontal', async () => {
    await startMatch();
    await callBalls('B 1');
    await tap('Conferir');
    await tap('Diagonal');
    await fillCard('B 1');
    await tap('Ganhadores');
    await tap('Mudar as regras desta partida');
    await tapInDialog('Não vale');
    await tapInDialog('Pronto');
    await tap('Conferir');
    expect(hasButton('Diagonal')).toBe(false);
    expect(screen.getByRole('button', { name: 'Horizontal' }).getAttribute('aria-pressed')).toBe('true');
    expect(verdict()).toContain('Letra I, linha 1');
  });

  it('a próxima partida começa com as regras da última', async () => {
    await startMatch({ oneLine: true });
    await tap('Ganhadores');
    await tap('Mudar as regras desta partida');
    await tapInDialog('Não vale');
    await tapInDialog('Pronto');
    await tap('Início');
    await tap('Nova partida');
    await tap('Começar');
    const [next, first] = store.getSnapshot().matches;
    expect(next!.id).not.toBe(first!.id);
    expect(next).toMatchObject({ allowDiagonal: false, oneLinePerCard: true, globeSize: 75 });
  });

  it('registra com um toque, sem número, e o nome entra depois', async () => {
    openCheck(matchWith([1, 2, 3, 4, 5]));
    await tap('Vertical');
    await fillCard('B 1', 'B 2', 'B 3', 'B 4', 'B 5');
    await tap('Registrar');
    expect(wins()).toEqual(['vertical']);
    await tap('Cartela sem númeroVertical, na 5ª bola');
    await user.type(screen.getByLabelText('Nome'), 'Tia Ana');
    await tapInDialog('Salvar');
    expect(document.querySelector('.list')!.textContent).toContain('Tia Ana');

    // Sem número, os números da linha evitam registrar duas vezes.
    await tap('Conferir');
    await tap('Vertical');
    await fillCard('B 1', 'B 2', 'B 3', 'B 4', 'B 5');
    expect(verdict()).toContain('Esta linha já foi registrada, na 5ª bola');
  });

  it('com uma linha só, pede o número da cartela antes de registrar', async () => {
    openCheck(matchWith([1, 2, 3, 4, 5], { oneLinePerCard: true }));
    await tap('Vertical');
    await fillCard('B 1', 'B 2', 'B 3', 'B 4', 'B 5');
    await tap('Registrar');
    expect(wins()).toEqual([]);
    await user.type(document.querySelector('dialog input')!, '001');
    await tapInDialog('Registrar');
    expect(store.getSnapshot().matches[0]!.wins[0]!.cardId).toBe('001');
  });
});
