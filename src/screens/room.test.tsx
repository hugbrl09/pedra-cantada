import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '../app/store';
import { ROOM_CLOSE, type RoomState } from '../domain/room';
import { callBalls, fillCard, hasButton, openApp, openCheck, startMatch, tap, tapInDialog, user } from '../test/app';
import { FakeSocket, useFakeServer } from '../test/fakeServer';
import { matchWith } from '../test/helpers';

let create: ReturnType<typeof useFakeServer>;
beforeEach(() => {
  create = useFakeServer();
});
afterEach(() => vi.unstubAllGlobals());

const text = () => document.body.textContent!;
const lastState = () => FakeSocket.last.messages.filter((message) => message.type === 'state').at(-1)?.state;

/** Começa a partida já com a sala, como o app oferece. */
async function startWithRoom() {
  await startMatch({ room: true });
  await screen.findByLabelText('QR code da sala');
  FakeSocket.last.accept();
}

describe('quem marca', () => {
  it('começar já abre a sala com código e QR, e cada bola vai para todos', async () => {
    await startWithRoom();
    expect(create).toHaveBeenCalledOnce();
    expect(FakeSocket.last.messages[0]).toEqual({ type: 'host', token: 'segredo' });
    expect(lastState()!.calls).toEqual([]);
    expect(text()).toContain('482 915');
    expect(screen.getByLabelText('QR code da sala')).toBeTruthy();
    expect(text()).not.toContain('segredo');
    FakeSocket.last.deliver({ type: 'people', count: 3 });
    expect(text()).toContain('3 pessoas acompanhando');
    await tapInDialog('Pronto');
    await callBalls('B 7', 'N 42');
    expect(lastState()!.calls).toEqual([7, 42]);
    await tap('Desfazer N 42');
    expect(lastState()!.calls).toEqual([7]);
  });

  it('sem internet o jogo segue, e a sala recebe tudo na volta', async () => {
    await startWithRoom();
    await tapInDialog('Pronto');
    FakeSocket.last.fail();
    expect(hasButton('Sala sem sinal')).toBe(true);
    await callBalls('B 7', 'N 42', 'O 70');
    expect(store.getSnapshot().matches[0]!.calls).toHaveLength(3);
    act(() => void window.dispatchEvent(new Event('online')));
    FakeSocket.last.accept();
    expect(lastState()!.calls).toEqual([7, 42, 70]);
    expect(hasButton('Sala 482 915')).toBe(true);
  });

  it('sem internet, a partida começa do mesmo jeito', async () => {
    create.mockRejectedValue(new Error('sem rede'));
    await startMatch({ room: true });
    await screen.findByText('A sala não abriu');
    expect(store.getSnapshot().matches).toHaveLength(1);
    await tapInDialog('Tentar de novo');
    expect(create).toHaveBeenCalledTimes(2);
    await screen.findByText('A sala não abriu');
    await tapInDialog('Jogar sem sala');
    expect(document.querySelector('dialog')).toBeNull();
    await callBalls('B 7');
    expect(store.getSnapshot().matches[0]!.calls).toHaveLength(1);
  });

  it('quem desiste enquanto a sala abre fica sem sala', async () => {
    let answer!: (response: Response) => void;
    create.mockReturnValueOnce(new Promise<Response>((done) => (answer = done)));
    await startMatch({ room: true });
    await tapInDialog('Jogar sem sala');
    await act(async () => answer(Response.json({ code: '482915', token: 'segredo' }, { status: 201 })));
    expect(FakeSocket.all).toHaveLength(0);
    expect(hasButton('Abrir sala para todos acompanharem')).toBe(true);
  });

  it('sem sala não chama o servidor, e a escolha vale para a próxima partida', async () => {
    await startMatch();
    expect(create).not.toHaveBeenCalled();
    await tap('Início');
    await tap('Nova partida');
    expect(screen.getByRole('button', { name: 'Sem sala' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('um toque avisa a todos quem bateu, sem mandar nome nem cartela', async () => {
    openCheck(matchWith([1, 2, 3, 4, 5]));
    await tap('Painel');
    await tap('Abrir sala para todos acompanharem');
    await screen.findByLabelText('QR code da sala');
    FakeSocket.last.accept();
    await tapInDialog('Pronto');
    await tap('Conferir');
    await user.type(screen.getByLabelText(/Número da cartela/), '001');
    await tap('Vertical');
    await fillCard('B 1', 'B 2', 'B 3', 'B 4', 'B 5');
    await tap('Avisar a todos');
    expect(lastState()!.wins).toEqual([{ id: expect.any(String) as string, pattern: 'vertical', ball: 5 }]);
  });

  it('a sala continua na próxima partida e depois de fechar o app', async () => {
    await startWithRoom();
    await tapInDialog('Pronto');
    await callBalls('B 7');
    const first = lastState()!.matchId;
    await tap('Início');
    await tap('Nova partida');
    expect(text()).toContain('A sala 482 915 continua aberta');
    await tap('Começar');
    // O QR code volta em toda partida, mas a sala é a mesma.
    expect(screen.getByLabelText('QR code da sala')).toBeTruthy();
    await tapInDialog('Pronto');
    expect(create).toHaveBeenCalledOnce();
    expect(lastState()!).toMatchObject({ calls: [], finished: false });
    expect(lastState()!.matchId).not.toBe(first);

    const saved = localStorage.getItem('pedra-cantada:sala')!;
    expect(JSON.parse(saved)).toMatchObject({ code: '482915', token: 'segredo' });
  });

  it('encerrar avisa o servidor e volta a oferecer sala', async () => {
    await startWithRoom();
    const socket = FakeSocket.last;
    await tapInDialog('Encerrar sala');
    await tapInDialog('Encerrar sala');
    expect(socket.messages.at(-1)).toEqual({ type: 'end' });
    expect(hasButton('Abrir sala para todos acompanharem')).toBe(true);
    expect(localStorage.getItem('pedra-cantada:sala')).toBeNull();
  });
});

describe('quem acompanha', () => {
  const state = (calls: number[], extra: Partial<RoomState> = {}): RoomState => ({
    matchId: 'm1', globeSize: 75, finished: false, calls, wins: [], ...extra,
  });
  const show = (next: RoomState | null) => FakeSocket.last.deliver({ type: 'state', state: next });
  const win = { id: 'w1', pattern: 'vertical', ball: 2 } as const;
  const lastBall = () => screen.getByLabelText('Última bola').textContent;

  function enter() {
    window.location.hash = '#/sala/482915';
    openApp();
    FakeSocket.last.accept();
  }

  it('entra digitando o código', async () => {
    openApp();
    await tap('Entrar numa sala');
    const field = await screen.findByLabelText('Código da sala');
    await user.type(field, '4829');
    await tap('Entrar');
    expect(text()).toContain('O código tem 6 números');
    await user.type(field, '15');
    expect((field as HTMLInputElement).value).toBe('482 915');
    await tap('Entrar');
    await screen.findByText('Entrando na sala…');
    expect(FakeSocket.last.url).toBe('ws://sala.teste/salas/482915');
  });

  it('vê a última bola, as anteriores e o painel, sem poder marcar', () => {
    enter();
    show(null);
    expect(text()).toContain('Esperando a partida começar');
    show(state([7, 42]));
    expect(lastBall()).toContain('N 42');
    expect(screen.getByLabelText('B 7, já saiu').tagName).toBe('DIV');
    show(state([7]));
    expect(lastBall()).toContain('B 7');
    show(state([], { matchId: 'm2' }));
    expect(lastBall()).toContain('Esperando a primeira bola');
  });

  it('mostra em tela cheia só a bola que acabou de sair', () => {
    vi.useFakeTimers();
    try {
      const full = () => document.querySelector('.ball-show')?.textContent ?? null;
      enter();
      show(state([7, 42]));
      expect(full()).toBeNull();
      show(state([7, 42, 70]));
      expect(full()).toBe('O 70');
      // Outra bola antes de a primeira sumir recomeça a contagem.
      act(() => void vi.advanceTimersByTime(2_000));
      show(state([7, 42, 70, 1]));
      act(() => void vi.advanceTimersByTime(2_000));
      expect(full()).toBe('B 1');
      act(() => void vi.advanceTimersByTime(1_300));
      expect(full()).toBeNull();
      expect(lastBall()).toContain('B 1');
      // Desfeita sai na hora; com "Bateu!" quem aparece é o aviso.
      show(state([7, 42, 70, 1, 2]));
      show(state([7, 42, 70, 1]));
      expect(full()).toBeNull();
      show(state([7, 42, 70, 1, 2]));
      show(state([7, 42, 70, 1, 2], { wins: [win] }));
      expect(full()).toBeNull();
      expect(screen.getByRole('dialog')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('anuncia quem bateu e some na próxima bola', () => {
    enter();
    show(state([7, 42]));
    show(state([7, 42], { wins: [win] }));
    expect(screen.getByRole('dialog').textContent).toContain('Bateu!Vertical, na 2ª bola');
    show(state([7, 42, 70], { wins: [win] }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('quem chega depois não vê anúncio antigo', () => {
    enter();
    show(state([7, 42], { wins: [win] }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('avisa que o painel pode estar atrasado quando cai', () => {
    enter();
    show(state([7]));
    FakeSocket.last.fail();
    expect(screen.getByRole('alert').textContent).toContain('pode estar atrasado');
    expect(lastBall()).toContain('B 7');
  });

  it('explica sala inexistente e sala encerrada', () => {
    enter();
    FakeSocket.last.fail(ROOM_CLOSE.missing);
    expect(text()).toContain('Sala 482 915 não encontrada');
  });

  it('volta pela tela inicial até a sala ser encerrada', async () => {
    enter();
    show(state([7]));
    act(() => {
      window.location.hash = '#/';
    });
    await screen.findByRole('button', { name: 'Voltar para a sala 482 915' });
    await tap('Voltar para a sala 482 915');
    FakeSocket.last.accept();
    show(state([7]));
    FakeSocket.last.deliver({ type: 'ended' });
    expect(text()).toContain('A sala foi encerrada');
    expect(localStorage.getItem('pedra-cantada:ultima-sala')).toBeNull();
  });
});
