import { type IPageData, type IPageViewModel, type ProblemDetailsError, toPageViewModel } from '@jsisques/ddd-kit/presentation';
import { hashKey, type QueryKey, useQuery, type UseQueryOptions, type UseQueryResult } from '@tanstack/react-query';

export type PaginatedQueryOptions<TItem> = Omit<
  UseQueryOptions<IPageData<TItem>, ProblemDetailsError, IPageViewModel<TItem>>,
  'select' | 'placeholderData'
>;

/**
 * Loads one page and returns its view model. While another page loads, it keeps the previous one and
 * `isPlaceholderData` is `true`. The last element of the key has to be what changes between pages, as in
 * `keys.list(criteria)`: when anything before it changes, such as the scope, the previous page is not shown.
 */
export function usePaginatedQuery<TItem>(options: PaginatedQueryOptions<TItem>): UseQueryResult<IPageViewModel<TItem>, ProblemDetailsError> {
  return useQuery({
    ...options,
    select: toPageViewModel<TItem>,
    placeholderData: (previousPage, previousQuery) =>
      previousQuery && isSameList(previousQuery.queryKey, options.queryKey) ? previousPage : undefined,
  });
}

function isSameList(previous: QueryKey, current: QueryKey): boolean {
  return hashKey(previous.slice(0, -1)) === hashKey(current.slice(0, -1));
}
