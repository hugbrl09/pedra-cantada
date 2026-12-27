import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { store } from '../app/store';
import { callBalls, fillCard, startMatch, tap, user } from '../test/app';

const verdict = () => screen.getByRole('status').textContent;
const pickerNumbers = () =>
  within(screen.getByLabelText('Escolher número')).getAllByRole('button', { name: /^Pôr/ }).map((item) => item.textContent);

describe('conferir e registrar', () => {
  it.each([false, true])('B1 a B4 e I20 não cabem numa horizontal (90 bolas: %s)', async (globe90) => {
    await startMatch({ globe90 });
    await callBalls('B 1', 'B 2', 'B 3', 'B 4', 'I 20');
    await tap('Conferir');
    await fillCard('B 1');
    // A próxima casa é da letra I: B 2 nem aparece para escolher.
    expect(pickerNumbers()[0]).toBe('16');
    expect(pickerNumbers()).toHaveLength(15);
    await fillCard('I 20');
    expect(verdict()).toContain('Faltam 3 números');
    await tap('Vertical');
    expect(verdict()).not.toContain('Bateu');
    expect(screen.queryByRole('button', { name: 'Registrar' })).toBeNull();
  });

  it('com uma linha só, registra a coluna e bloqueia a mesma cartela em outra linha', async () => {
    await startMatch({ oneLine: true });
    await callBalls('B 1', 'B 2', 'B 3', 'B 4', 'B 5', 'I 16', 'G 46', 'O 61');
    await tap('Conferir');
    await user.type(screen.getByLabelText('Número da cartela'), '001');
    await tap('Vertical');
    await fillCard('B 1', 'B 2', 'B 3', 'B 4', 'B 6');
    expect(verdict()).toContain('Não bateuAinda não saiu: B 6.');
    expect(screen.queryByRole('button', { name: 'Registrar' })).toBeNull();
    // Corrige só a casa errada.
    await tap('Letra B, linha 5: 6, não saiu');
    await fillCard('B 5');
    expect(verdict()).toContain('Bateu!Fechou na 5ª bola, B 5. Depois dela já saíram mais 3.');
    await tap('Registrar');
    const dialog = screen.getByRole('dialog', { name: 'Registrar vitória' });
    expect(dialog.textContent).toContain('Vertical, coluna B.');
    await user.type(within(dialog).getByLabelText('Nome (opcional)'), 'Tia Ana');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(screen.getByText('Tia Ana (001)')).toBeTruthy();
    expect(store.getSnapshot().matches[0]!.wins[0]!.numbers).toEqual([1, 2, 3, 4, 5]);

    // Linha do meio: o FREE entra sozinho e bastam quatro números.
    await tap('Conferir');
    await user.type(screen.getByLabelText('Número da cartela'), '1');
    // Avisa antes de copiar qualquer número.
    expect(verdict()).toContain('Não vale');
    expect(verdict()).toContain('Agora só vale cartela cheia');
    expect(screen.queryByLabelText('Escolher número')).toBeNull();
    await tap('Cheia');
    expect(verdict()).toContain('Copie os 24 números');
    // Com a cartela toda copiada de uma linha, voltar para a linha segue bloqueado.
    await fillCard('B 1');
    await tap('Horizontal');
    expect(verdict()).toContain('Não vale');
    expect(verdict()).not.toContain('Bateu');
  });

  it('linha do meio usa o FREE sozinho', async () => {
    await startMatch();
    await callBalls('B 1', 'I 16', 'G 46', 'O 61');
    await tap('Conferir');
    await tap('FREE');
    await fillCard('B 1', 'I 16', 'G 46', 'O 61');
    expect(verdict()).toContain('Bateu!Fechou na 4ª bola');
  });

  it('tocar numa linha completa mostra o resultado, e na casa abre a troca', async () => {
    await startMatch();
    await callBalls('B 1', 'I 16', 'G 46', 'O 61');
    await tap('Conferir');
    await tap('FREE');
    await fillCard('B 1', 'I 16', 'G 46', 'O 61');
    await tap('Letra B, linha 1: vazia');
    expect(verdict()).toContain('Letra B, linha 1');
    await tap('Letra B, linha 3: 1, saiu');
    expect(verdict()).toContain('Bateu!');
    await tap('Letra B, linha 3: 1, saiu');
    expect(verdict()).toContain('Escolha o número certo');
    await tap('Letra B, linha 3: 1, saiu');
    expect(verdict()).toContain('Bateu!');
  });

  it('a conferência continua depois de olhar o painel', async () => {
    await startMatch();
    await callBalls('B 1');
    await tap('Conferir');
    await fillCard('B 1');
    await tap('Painel');
    await tap('Conferir');
    expect(verdict()).toContain('Faltam 4 números');
  });
});
