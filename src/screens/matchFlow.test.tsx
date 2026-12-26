import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { store } from '../app/store';
import { callBalls, startMatch, tap, user } from '../test/app';

describe('caixa, bolas e encerramento', () => {
  it('calcula e divide o prêmio', async () => {
    await startMatch();
    await tap('Caixa');
    await user.type(screen.getByLabelText('Preço da cartela'), '5');
    await user.type(screen.getByLabelText('Cartelas vendidas'), '20');
    await user.type(screen.getByLabelText('Dividir entre quantas pessoas'), '{Backspace}3');
    const text = document.body.textContent!.replace(/\s/g, ' ');
    expect(text).toContain('R$ 100,00');
    expect(store.getSnapshot().matches[0]!.cash).toMatchObject({ cardPriceCents: 500, cardsSold: 20 });
  });

  it('mostra a bola que falta na mesa', async () => {
    await startMatch();
    await callBalls('B 7', 'N 42', 'O 70');
    await tap('Bolas');
    await tap('B 7');
    await tap('O 70');
    expect(screen.getByRole('status').textContent).toContain('Falta 1 bola');
    expect(screen.getByRole('status').textContent).toContain('N 42');
  });

  it('encerra, aparece no histórico e reabre', async () => {
    await startMatch();
    await callBalls('B 7');
    await tap('Ganhadores');
    await tap('Encerrar partida');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Encerrar partida' }));
    await tap('Reabrir partida');
    expect(store.getSnapshot().matches[0]!.finishedAt).toBeNull();
  });

  it('nova partida encerra a anterior sem apagar', async () => {
    await startMatch();
    await callBalls('B 7');
    await tap('Início');
    await tap('Nova partida');
    await tap('Começar');
    const { matches } = store.getSnapshot();
    expect(matches).toHaveLength(2);
    expect(matches.filter((match) => match.finishedAt === null)).toHaveLength(1);
    expect(matches[1]!.calls).toHaveLength(1);
  });
});
