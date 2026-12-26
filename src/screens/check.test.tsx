import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { callBalls, startMatch, tap, user } from '../test/app';

describe('conferir e registrar', () => {
  it('registra a linha e bloqueia a mesma cartela em outra linha', async () => {
    await startMatch();
    await callBalls('B 1', 'B 2', 'B 3', 'B 4', 'B 5', 'I 16', 'G 46', 'O 61');
    await tap('Conferir');
    await user.type(screen.getByLabelText('Número da cartela'), '001');
    await tap('Vertical');
    await callBalls('B 1', 'B 2', 'B 3', 'B 4', 'B 6');
    expect(screen.getByRole('status').textContent).toContain('B 6');
    expect(screen.queryByRole('button', { name: 'Registrar' })).toBeNull();
    await callBalls('B 6', 'B 5');
    expect(screen.getByRole('status').textContent).toContain('Bateu!Fechou na 5ª bola, B 5. Depois dela já saíram mais 3.');
    await tap('Registrar');
    const dialog = screen.getByRole('dialog', { name: 'Registrar vitória' });
    await user.type(within(dialog).getByLabelText('Nome (opcional)'), 'Tia Ana');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(screen.getByText('Tia Ana (001)')).toBeTruthy();

    await tap('Conferir');
    await user.type(screen.getByLabelText('Número da cartela'), '1');
    await user.click(screen.getByLabelText('Passa pelo FREE do meio'));
    await callBalls('B 1', 'I 16', 'G 46', 'O 61');
    expect(screen.getByRole('alert').textContent).toContain('Agora só vale cartela cheia');
    expect(screen.getByRole('status').textContent).toContain('Não vale');
    expect(screen.getByRole('status').textContent).not.toContain('Bateu');
    expect(screen.queryByRole('button', { name: 'Registrar' })).toBeNull();
    await tap('Cheia');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
