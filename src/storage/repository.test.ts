import { describe, expect, it } from 'vitest';
import { createStore } from '../app/store';
import { callNumber } from '../domain/match';
import { matchWith } from '../test/helpers';
import { BACKUP_KEY, createLocalRepository, STORAGE_KEY } from './repository';

const storage = window.localStorage;

describe('salvamento', () => {
  it('devolve a partida igual depois de reabrir', () => {
    const match = matchWith([7, 42]);
    const store = createStore(createLocalRepository(storage));
    store.add(match);
    store.update('m1', (current) => {
      const result = callNumber(current, 70, 5);
      return result.status === 'marcada' ? result.match : current;
    });
    const reopened = createStore(createLocalRepository(storage)).getSnapshot();
    expect(reopened.matches[0]!.calls.map((call) => call.number)).toEqual([7, 42, 70]);
  });

  it('abre vazio com dados estragados, mas guarda o original', () => {
    storage.setItem(STORAGE_KEY, '{quebrado');
    expect(createLocalRepository(storage).load()).toEqual({ matches: [] });
    expect(storage.getItem(BACKUP_KEY)).toBe('{quebrado');
  });

  it('salva as partidas boas quando uma está estragada', () => {
    const raw = JSON.stringify({ version: 1, matches: [matchWith([1]), { id: 'x' }] });
    storage.setItem(STORAGE_KEY, raw);
    expect(createLocalRepository(storage).load().matches).toHaveLength(1);
    expect(storage.getItem(BACKUP_KEY)).toBe(raw);
  });

  it('abre partidas salvas antes de a regra de linhas virar opção', () => {
    const match = matchWith([7, 42]);
    // O JSON deixa de fora o que é undefined, como era o arquivo antigo.
    const old = JSON.stringify({ version: 1, matches: [{ ...match, oneLinePerCard: undefined }] });
    expect(old).not.toContain('oneLinePerCard');
    storage.setItem(STORAGE_KEY, old);
    expect(createLocalRepository(storage).load().matches).toEqual([{ ...match, oneLinePerCard: false }]);
    expect(storage.getItem(BACKUP_KEY)).toBeNull();
  });

  it('avisa quando o aparelho não grava', () => {
    const full = { getItem: () => null, setItem: () => { throw new Error('cheio'); } } as unknown as Storage;
    const store = createStore(createLocalRepository(full));
    store.add(matchWith([1]));
    expect(store.getSnapshot()).toMatchObject({ saveFailed: true });
    expect(store.getSnapshot().matches).toHaveLength(1);
  });
});
