import { useSyncExternalStore } from 'react';
import type { IListUrl } from '../../src/list-state/index.js';

/** A URL in memory with its history. With `hold()`, a navigation waits for `land()`, as in a router that loads data first. */
export function createTestUrl(initial = '') {
  let entries = [initial];
  let index = 0;
  let held: (() => void) | undefined;
  let holding = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  const read = () => entries[index] ?? '';
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const setQueryString: IListUrl['setQueryString'] = (queryString, { replace }) => {
    const navigate = () => {
      if (!replace) index += 1;
      entries = [...entries.slice(0, index), queryString];
      notify();
    };
    if (holding) held = navigate;
    else navigate();
  };

  return {
    useUrl: (): IListUrl => ({ queryString: useSyncExternalStore(subscribe, read), setQueryString }),
    entries: () => entries,
    current: () => decodeURIComponent(read()),
    go: (delta: number) => {
      index += delta;
      notify();
    },
    hold: () => {
      holding = true;
    },
    land: () => {
      holding = false;
      held?.();
    },
  };
}
