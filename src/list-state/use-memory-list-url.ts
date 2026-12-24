import { useState } from 'react';
import type { IListUrl } from './use-list-state.js';

/**
 * Takes the place of the URL in `useListState` where there is none, as in React Native. The component that calls
 * it owns the state, which is lost when it unmounts. There is no history, so `replace` changes nothing.
 */
export function useMemoryListUrl(): IListUrl {
  const [queryString, setQueryString] = useState('');
  return { queryString, setQueryString: (next) => setQueryString(next) };
}
