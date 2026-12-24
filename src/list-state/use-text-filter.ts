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
export type ITextFilterTarget = Pick<IListState, 'criteria' | 'setFilter' | 'removeFilter'>;

interface IDraft {
  readonly text: string;
  /** The user typed, and the text has not been written yet. */
  readonly waiting: boolean;
  /** The text of the URL in the last render. */
  readonly applied: string;
  /** The text that was written and is not in the URL yet, because the router is navigating. */
  readonly written?: string;
}

/**
 * The text of an input that filters a string field, and the function that changes it. The text changes at
 * once, and the filter when the user stops typing. An empty text removes the filter. When the filter changes
 * from outside, such as when the user goes back, the text follows it.
 */
export function useTextFilter(
  { criteria, setFilter, removeFilter }: ITextFilterTarget,
  field: string,
  { operator = 'contains', delay = 300, replace = false }: ITextFilterOptions = {},
): readonly [text: string, setText: (text: string) => void] {
  const value = criteria.filters.find((filter) => filter.field === field && filter.operator === operator)?.value;
  const applied = typeof value === 'string' ? value : '';

  const [draft, setDraft] = useState<IDraft>({ text: applied, waiting: false, applied });
  if (draft.applied !== applied) {
    // The text that this hook wrote has arrived: the user may have typed more since then.
    const isOwn = draft.written === applied;
    setDraft(isOwn ? { text: draft.text, waiting: draft.waiting, applied } : { text: applied, waiting: false, applied });
  }

  const { text, waiting } = draft;
  const current = draft.written ?? applied;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      if (text === current) {
        setDraft((previous) => ({ ...previous, waiting: false }));
        return;
      }
      setDraft((previous) => ({ ...previous, waiting: false, written: text }));
      if (text === '') removeFilter({ field, operator }, { replace });
      else setFilter({ field, operator, value: text }, { replace });
    }, delay);
    return () => clearTimeout(timer);
  }, [text, waiting, current, field, operator, delay, replace, setFilter, removeFilter]);

  const setText = (next: string) => setDraft((previous) => ({ ...previous, text: next, waiting: true }));
  return [text, setText];
}
