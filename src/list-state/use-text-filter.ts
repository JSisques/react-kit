import type { ISingleValueFilter } from '@jsisques/ddd-kit/domain';
import { useEffect, useState } from 'react';
import type { IListChangeOptions, IListState } from './use-list-state.js';

export interface ITextFilterOptions extends IListChangeOptions {
  /** `contains` by default. */
  readonly operator?: ISingleValueFilter['operator'];
  /** Milliseconds without typing before the text goes to the URL, 300 by default. */
  readonly delay?: number;
}

/** The parts of a `useListState` result that are needed. */
export type ITextFilterTarget = Pick<IListState, 'requestedCriteria' | 'setFilter' | 'removeFilter'>;

interface IDraft {
  readonly text: string;
  /** The user typed, and the text has not been written yet. */
  readonly waiting: boolean;
  /** The text of the filter in the last render. */
  readonly applied: string;
}

/**
 * The text of an input that filters a string field, and the function that changes it. The text changes at
 * once, and the filter when the user stops typing. An empty text removes the filter. When the filter changes
 * from outside, such as when the user goes back, the text follows it.
 */
export function useTextFilter(
  { requestedCriteria, setFilter, removeFilter }: ITextFilterTarget,
  field: string,
  { operator = 'contains', delay = 300, replace = false }: ITextFilterOptions = {},
): readonly [text: string, setText: (text: string) => void] {
  // Not `criteria`: the text would go back to the old one while the router navigates.
  const value = requestedCriteria.filters.find((filter) => filter.field === field && filter.operator === operator)?.value;
  const applied = typeof value === 'string' ? value : '';

  const [draft, setDraft] = useState<IDraft>({ text: applied, waiting: false, applied });
  if (draft.applied !== applied) setDraft({ text: applied, waiting: false, applied });

  const { text, waiting } = draft;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      setDraft((previous) => ({ ...previous, waiting: false }));
      if (text === applied) return;
      if (text === '') removeFilter({ field, operator }, { replace });
      else setFilter({ field, operator, value: text }, { replace });
    }, delay);
    return () => clearTimeout(timer);
  }, [text, waiting, applied, field, operator, delay, replace, setFilter, removeFilter]);

  const setText = (next: string) => setDraft((previous) => ({ ...previous, text: next, waiting: true }));
  return [text, setText];
}
