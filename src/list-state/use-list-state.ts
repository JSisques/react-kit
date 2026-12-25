import { Criteria, type IFilter, type ISort } from '@jsisques/ddd-kit/domain';
import { criteriaToQueryString, type ICriteriaIssue, queryStringToCriteria } from '@jsisques/ddd-kit/presentation';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';

export interface IListChangeOptions {
  /** Replaces the current entry of the history instead of adding one. */
  readonly replace?: boolean;
}

/** How the application reads and writes the query string with its router. */
export interface IListUrl {
  /** The current query string, with or without the leading `?`. */
  readonly queryString: string;
  /** Navigates to the same path with this query string, which has no leading `?`. */
  readonly setQueryString: (queryString: string, options: Required<IListChangeOptions>) => void;
}

// Its name depends on the version of ddd-kit.
type QueryStringOptions = Parameters<typeof queryStringToCriteria>[1];

/** What the URL may ask for. Create it outside the component, so the criteria is the same object between renders. */
export interface IListOptions extends QueryStringOptions {
  defaultPageSize: number;
}

export interface IListState {
  readonly criteria: Criteria;
  /** The criteria of the last change. It is ahead of `criteria` while the router navigates. */
  readonly requestedCriteria: Criteria;
  /** Why each wrong parameter of the URL was left out of the criteria. */
  readonly issues: readonly ICriteriaIssue[];
  /** Adds a filter, or replaces the one with the same field and operator. Goes back to page 1. */
  readonly setFilter: (filter: IFilter, options?: IListChangeOptions) => void;
  /** Removes the filter with this field and operator. Goes back to page 1. */
  readonly removeFilter: (filter: Pick<IFilter, 'field' | 'operator'>, options?: IListChangeOptions) => void;
  /** Replaces every filter in one change. Goes back to page 1. */
  readonly setFilters: (filters: readonly IFilter[], options?: IListChangeOptions) => void;
  /** Replaces every sort. Goes back to page 1. */
  readonly setSorts: (sorts: readonly ISort[], options?: IListChangeOptions) => void;
  readonly setPage: (page: number, options?: IListChangeOptions) => void;
  /** Changes the items per page. Goes back to page 1. */
  readonly setPageSize: (pageSize: number, options?: IListChangeOptions) => void;
}

/**
 * Keeps the filters, sorts and page of a list in the URL. A wrong parameter is left out of the criteria and
 * reported in `issues`. The functions keep the other parameters of the URL, and are the same between renders.
 */
export function useListState(url: IListUrl, options: IListOptions): IListState {
  const { queryString } = url;
  const { criteria, issues } = useMemo(() => queryStringToCriteria(queryString, options), [queryString, options]);

  const latest = useRef({ url, options });
  useLayoutEffect(() => {
    latest.current = { url, options };
  });

  // The query string of the last change, which is ahead of the URL while the router navigates. When the URL
  // changes, it starts from there again.
  const [request, setRequest] = useState({ from: queryString, queryString });
  if (request.from !== queryString) setRequest({ from: queryString, queryString });
  const requestedCriteria = useMemo(
    () => queryStringToCriteria(request.queryString, options).criteria,
    [request.queryString, options],
  );

  // The same query string for the changes, which may run twice before a render: the second one does not undo
  // the first one.
  const target = useRef(queryString);
  useLayoutEffect(() => {
    target.current = queryString;
  }, [queryString]);

  const changes = useMemo(() => {
    const change = (update: (criteria: Criteria, pageSize: number) => Criteria, { replace = false }: IListChangeOptions = {}) => {
      const { url, options } = latest.current;
      const { criteria } = queryStringToCriteria(target.current, options);
      const next = update(criteria, criteria.pagination?.pageSize ?? options.defaultPageSize);
      target.current = writeCriteria(target.current, next);
      setRequest({ from: url.queryString, queryString: target.current });
      url.setQueryString(target.current, { replace });
    };
    const changeFilters = (update: (filters: readonly IFilter[]) => readonly IFilter[], options?: IListChangeOptions) =>
      change(
        ({ filters, sorts }, pageSize) => new Criteria({ filters: update(filters), sorts, pagination: { page: 1, pageSize } }),
        options,
      );

    return {
      setFilter: (filter, options) => changeFilters((filters) => [...without(filters, filter), filter], options),
      removeFilter: (filter, options) => changeFilters((filters) => without(filters, filter), options),
      setFilters: (filters, options) => changeFilters(() => filters, options),
      setSorts: (sorts, options) =>
        change(({ filters }, pageSize) => new Criteria({ filters, sorts, pagination: { page: 1, pageSize } }), options),
      setPage: (page, options) => change((criteria, pageSize) => criteria.paginate({ page, pageSize }), options),
      setPageSize: (pageSize, options) => change((criteria) => criteria.paginate({ page: 1, pageSize }), options),
    } satisfies Partial<IListState>;
  }, []);

  return { criteria, requestedCriteria, issues, ...changes };
}

function without(filters: readonly IFilter[], { field, operator }: Pick<IFilter, 'field' | 'operator'>): readonly IFilter[] {
  return filters.filter((filter) => filter.field !== field || filter.operator !== operator);
}

/** Replaces the parameters of the criteria, and keeps the others exactly as they are written. */
function writeCriteria(queryString: string, criteria: Criteria): string {
  const others = queryString.replace(/^\?/, '').split('&');
  return [...others.filter((part) => !isCriteriaParameter(part)), criteriaToQueryString(criteria)].filter((part) => part !== '').join('&');
}

function isCriteriaParameter(part: string): boolean {
  const [name = ''] = new URLSearchParams(part).keys();
  return name.startsWith('filter[') || ['sort', 'page', 'pageSize'].includes(name);
}
