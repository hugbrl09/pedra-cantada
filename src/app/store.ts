import { useSyncExternalStore } from 'react';
import type { Match } from '../domain/types';
import {
  createLocalRepository,
  STORAGE_KEY,
  type Repository,
} from '../storage/repository';

export interface StoreSnapshot {
  matches: Match[];
  /** O aparelho recusou a última gravação. */
  saveFailed: boolean;
}

export interface Store {
  getSnapshot(): StoreSnapshot;
  subscribe(listener: () => void): () => void;
  add(match: Match): void;
  update(id: string, change: (match: Match) => Match): void;
  remove(id: string): void;
  /** Relê do aparelho, para quando outra aba mudou os dados. */
  reload(): void;
}

export function createStore(repository: Repository): Store {
  let snapshot: StoreSnapshot = {
    matches: repository.load().matches,
    saveFailed: false,
  };
  const listeners = new Set<() => void>();

  const publish = (next: StoreSnapshot) => {
    snapshot = next;
    listeners.forEach((listener) => listener());
  };
  const commit = (matches: Match[]) =>
    publish({ matches, saveFailed: !repository.save({ matches }) });

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    add: (match) => commit([match, ...snapshot.matches]),
    update(id, change) {
      const current = snapshot.matches.find((match) => match.id === id);
      if (!current) return;
      const next = change(current);
      if (next === current) return;
      commit(snapshot.matches.map((match) => (match.id === id ? next : match)));
    },
    remove: (id) => commit(snapshot.matches.filter((match) => match.id !== id)),
    reload: () =>
      publish({ matches: repository.load().matches, saveFailed: false }),
  };
}

export const store = createStore(createLocalRepository(window.localStorage));

window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY || event.key === null) store.reload();
});

export function useStore(): StoreSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
