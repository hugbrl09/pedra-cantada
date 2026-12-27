import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { store } from '../app/store';
import { callBalls, startMatch, tap, user } from '../test/app';

describe('painel', () => {
  it('avisa a bola repetida e diz quando ela saiu', async () => {
    await startMatch();
    await callBalls('B 7', 'N 42', 'O 70', 'N 42');
    const dialog = screen.getByRole('dialog', { name: 'Já saiu!' });
    expect(dialog.textContent).toContain('N 42');
    expect(dialog.textContent).toContain('2ª bola');
    await user.click(within(dialog).getByRole('button', { name: 'Entendi' }));
    expect(store.getSnapshot().matches[0]!.calls).toHaveLength(3);
  });

  it('desfaz a última e desmarca uma do meio', async () => {
    await startMatch();
    await callBalls('B 7', 'N 42', 'O 70');
    await tap('Desfazer O 70');
    await callBalls('B 7');
    await tap('Foi marcada por engano: desmarcar');
    expect(store.getSnapshot().matches[0]!.calls.map((call) => call.number)).toEqual([42]);
  });

  it('muda para 90 no meio do jogo', async () => {
    await startMatch();
    await callBalls('B 7');
    await tap('Saiu uma bola acima de 75? Mudar para 90 bolas');
    await callBalls('82');
    expect(screen.getByLabelText('Última bola').textContent).toContain('82');
    expect(store.getSnapshot().matches[0]!.calls).toHaveLength(2);
  });

  it('a bola marcada aparece em tela cheia e um toque volta ao painel', async () => {
    await startMatch();
    await callBalls('N 42');
    const full = document.querySelector('.ball-show')!;
    expect(full.textContent).toBe('N 42');
    await user.click(full);
    expect(document.querySelector('.ball-show')).toBeNull();
    // Repetida e desfeita não são bola nova.
    await callBalls('N 42');
    expect(document.querySelector('.ball-show')).toBeNull();
  });
});
