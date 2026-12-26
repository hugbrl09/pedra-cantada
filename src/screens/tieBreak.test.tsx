import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { store } from '../app/store';
import { callBalls, startMatch, tap, user } from '../test/app';

describe('pedra maior', () => {
  it('não marca no painel e separa as bolas para devolver', async () => {
    await startMatch({ globe90: true });
    await callBalls('B 7');
    await tap('Ganhadores');
    await tap('Desempatar na pedra maior');
    await user.type(screen.getByLabelText('Pessoa 1'), 'Ana');
    await user.type(screen.getAllByLabelText('Bola')[0]!, '82');
    await user.type(screen.getAllByLabelText('Bola')[1]!, '7');
    expect(screen.getByText(/já tinha saído, foi a 1ª bola/)).toBeTruthy();
    await tap('Salvar');
    const dialog = screen.getByRole('dialog', { name: 'E as bolas do desempate?' });
    expect(dialog.textContent).toContain('Devolva ao globo: 82.');
    expect(dialog.textContent).toContain('já tinham saído: B 7.');
    await tap('Pronto');
    expect(screen.getByText('Ana venceu')).toBeTruthy();
    expect(store.getSnapshot().matches[0]!.calls).toHaveLength(1);
  });

  it('empate manda só os empatados tirarem de novo', async () => {
    await startMatch();
    window.location.hash = window.location.hash.replace('painel', 'desempate');
    await screen.findByRole('heading', { name: 'Pedra maior' });
    await user.type(screen.getAllByLabelText('Bola')[0]!, '70');
    await user.type(screen.getAllByLabelText('Bola')[1]!, '70');
    await tap('Tirar de novo');
    await user.type(screen.getAllByLabelText('Bola')[0]!, '3');
    await user.type(screen.getAllByLabelText('Bola')[1]!, '9');
    await tap('Salvar');
    expect(screen.getByRole('dialog').textContent).toContain('B 3, B 9, O 70');
  });
});
