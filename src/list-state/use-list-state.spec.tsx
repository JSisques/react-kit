import { FilterFieldRegistry } from '@jsisques/ddd-kit/domain';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestUrl } from '../../tests/support/create-test-url.js';
import { type IListOptions, useListState } from './index.js';

const options: IListOptions = {
  fields: new FilterFieldRegistry({ status: ['eq', 'in'], total: ['gte', 'lte'], createdAt: [] }),
  fieldTypes: { total: 'number' },
  defaultPageSize: 20,
};

function renderList(queryString?: string) {
  const url = createTestUrl(queryString);
  const { result } = renderHook(() => useListState(url.useUrl(), options));
  return { url, result };
}

afterEach(cleanup);

describe('useListState', () => {
  it('should read the criteria of the URL', () => {
    const { result } = renderList('?filter[total][gte]=10&sort=-createdAt&page=3&pageSize=50');

    expect({ ...result.current.criteria }).toEqual({
      filters: [{ field: 'total', operator: 'gte', value: 10 }],
      sorts: [{ field: 'createdAt', direction: 'desc' }],
      pagination: { page: 3, pageSize: 50 },
    });
    expect(result.current.issues).toEqual([]);
  });

  it('should start on page 1 with the default size when the URL is empty', () => {
    const { result } = renderList();

    expect(result.current.criteria.pagination).toEqual({ page: 1, pageSize: 20 });
  });

  it('should leave out a wrong parameter, report it, and remove it with the next change', () => {
    const { url, result } = renderList('filter[secret][eq]=1&filter[status][eq]=open&page=x');

    expect(result.current.criteria.filters).toEqual([{ field: 'status', operator: 'eq', value: 'open' }]);
    expect(result.current.criteria.pagination).toEqual({ page: 1, pageSize: 20 });
    expect(result.current.issues.map(({ parameter }) => parameter)).toEqual(['filter[secret][eq]', 'page']);

    act(() => result.current.setPage(2));

    expect(url.current()).toBe('filter[status][eq]=open&page=2&pageSize=20');
    expect(result.current.issues).toEqual([]);
  });

  it('should replace the filter with the same field and operator, and keep the rest', () => {
    const { url, result } = renderList('filter[total][gte]=10&filter[total][lte]=90&sort=createdAt&page=3&pageSize=50');

    act(() => result.current.setFilter({ field: 'total', operator: 'gte', value: 20 }));

    expect(url.current()).toBe('filter[total][lte]=90&filter[total][gte]=20&sort=createdAt&page=1&pageSize=50');
    expect(result.current.criteria.filters).toHaveLength(2);
  });

  it('should remove only the filter with that field and operator, and go back to page 1', () => {
    const { url, result } = renderList('filter[total][gte]=10&filter[total][lte]=90&page=3&pageSize=50');

    act(() => result.current.removeFilter({ field: 'total', operator: 'gte' }));

    expect(url.current()).toBe('filter[total][lte]=90&page=1&pageSize=50');
  });

  it('should replace every filter and go back to page 1', () => {
    const { url, result } = renderList('filter[total][gte]=10&page=3&pageSize=50');

    act(() => result.current.setFilters([{ field: 'status', operator: 'in', value: ['open', 'paid'] }]));

    expect(url.current()).toBe('filter[status][in]=open&filter[status][in]=paid&page=1&pageSize=50');
  });

  it('should replace the sorts and go back to page 1', () => {
    const { url, result } = renderList('filter[status][eq]=open&sort=total&page=3&pageSize=50');

    act(() => result.current.setSorts([{ field: 'createdAt', direction: 'desc' }]));

    expect(url.current()).toBe('filter[status][eq]=open&sort=-createdAt&page=1&pageSize=50');
  });

  it('should change the page and keep its size', () => {
    const { url, result } = renderList('page=1&pageSize=50');

    act(() => result.current.setPage(4));

    expect(url.current()).toBe('page=4&pageSize=50');
  });

  it('should go back to page 1 when the size of the page changes', () => {
    const { url, result } = renderList('page=3&pageSize=50');

    act(() => result.current.setPageSize(10));

    expect(url.current()).toBe('page=1&pageSize=10');
  });

  it('should keep the other parameters of the URL as they are written', () => {
    const { url, result } = renderList('?tab=a%20b&debug&page=3&tag=x&tag=y&filter%5Bstatus%5D%5Beq%5D=open');

    act(() => result.current.setFilters([]));

    expect(url.entries().at(-1)).toBe('tab=a%20b&debug&tag=x&tag=y&page=1&pageSize=20');
  });

  it('should add an entry to the history by default, and replace it with `replace`', () => {
    const { url, result } = renderList('page=1&pageSize=20');

    act(() => result.current.setPage(2));
    act(() => result.current.setPage(3, { replace: true }));

    expect(url.entries()).toEqual(['page=1&pageSize=20', 'page=3&pageSize=20']);

    act(() => url.go(-1));

    expect(result.current.criteria.pagination?.page).toBe(1);
  });

  it('should keep both changes when the second one comes before the first one is in the URL', () => {
    const { url, result } = renderList();
    url.hold();

    act(() => {
      result.current.setFilter({ field: 'status', operator: 'eq', value: 'open' });
      result.current.setFilter({ field: 'total', operator: 'gte', value: 10 });
    });
    act(() => url.land());

    expect(result.current.criteria.filters.map(({ field }) => field)).toEqual(['status', 'total']);
  });

  it('should apply a change to the URL the user went back to', () => {
    const { url, result } = renderList('page=1&pageSize=20');
    act(() => result.current.setFilter({ field: 'status', operator: 'eq', value: 'open' }));
    act(() => url.go(-1));

    act(() => result.current.setPage(2));

    expect(url.current()).toBe('page=2&pageSize=20');
  });

  it.each([
    ['an empty list', { field: 'status', operator: 'in', value: [] }],
    ['null', { field: 'status', operator: 'eq', value: null }],
  ] as const)('should throw and keep the URL when the value of a filter is %s', (_, filter) => {
    const { url, result } = renderList('filter[status][eq]=open&page=3&pageSize=50');

    expect(() => result.current.setFilter(filter)).toThrow(TypeError);
    expect(url.entries()).toEqual(['filter[status][eq]=open&page=3&pageSize=50']);

    act(() => result.current.setPage(4));

    expect(url.current()).toBe('filter[status][eq]=open&page=4&pageSize=50');
  });

  it('should give the requested criteria before the router arrives', () => {
    const { url, result } = renderList('page=1&pageSize=20');
    url.hold();

    act(() => result.current.setPage(2));

    expect(result.current.criteria.pagination?.page).toBe(1);
    expect(result.current.requestedCriteria.pagination?.page).toBe(2);

    act(() => url.land());

    expect(result.current.criteria.pagination?.page).toBe(2);
  });

  it('should keep the functions between renders', () => {
    const { result } = renderList();
    const { setFilter, setPage } = result.current;

    act(() => setPage(2));

    expect(result.current.setFilter).toBe(setFilter);
    expect(result.current.setPage).toBe(setPage);
  });
});
