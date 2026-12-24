import { FilterFieldRegistry } from '@jsisques/ddd-kit/domain';
import { act, cleanup, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestUrl } from '../../tests/support/create-test-url.js';
import { type IListOptions, type ITextFilterOptions, useListState, useTextFilter } from './index.js';

const options: IListOptions = {
  fields: new FilterFieldRegistry({ name: ['contains', 'eq'], status: ['eq'] }),
  defaultPageSize: 20,
};

function renderTextFilter(queryString?: string, textOptions?: ITextFilterOptions) {
  const url = createTestUrl(queryString);
  const { result, unmount } = renderHook(
    () => {
      const list = useListState(url.useUrl(), options);
      const [text, setText] = useTextFilter(list, 'name', textOptions);
      return { list, text, setText };
    },
    { wrapper: StrictMode },
  );
  return {
    url,
    unmount,
    text: () => result.current.text,
    list: () => result.current.list,
    type: (text: string) => act(() => result.current.setText(text)),
  };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useTextFilter', () => {
  it('should show the text at once and write it to the URL when the user stops typing', () => {
    const { url, text, type } = renderTextFilter('page=3&pageSize=20');

    type('a');
    wait(299);
    type('an');
    wait(299);

    expect(text()).toBe('an');
    expect(url.entries()).toHaveLength(1);

    wait(1);

    expect(text()).toBe('an');
    expect(url.entries()).toHaveLength(2);
    expect(url.current()).toBe('filter[name][contains]=an&page=1&pageSize=20');
  });

  it('should use the operator, the delay and the history of the options', () => {
    const { url, text, type } = renderTextFilter('filter[name][eq]=ana', { operator: 'eq', delay: 50, replace: true });
    expect(text()).toBe('ana');

    type('eva');
    wait(50);

    expect(url.entries()).toHaveLength(1);
    expect(url.current()).toBe('filter[name][eq]=eva&page=1&pageSize=20');
  });

  it('should remove the filter when the text is empty', () => {
    const { url, type } = renderTextFilter('filter[name][contains]=ana');

    type('');
    wait(300);

    expect(url.current()).toBe('page=1&pageSize=20');
  });

  it('should not change the URL when the text ends as it was', () => {
    const { url, type } = renderTextFilter('filter[name][contains]=ana&page=3&pageSize=20');

    type('anab');
    type('ana');
    wait(300);

    expect(url.entries()).toHaveLength(1);
  });

  it('should follow the URL when the user goes back and forward', () => {
    const { url, text, type } = renderTextFilter();
    type('ana');
    wait(300);

    act(() => url.go(-1));
    expect(text()).toBe('');

    act(() => url.go(1));
    expect(text()).toBe('ana');
  });

  it('should drop the text that is waiting when the filter changes from outside', () => {
    const { url, text, list, type } = renderTextFilter('filter[name][contains]=ana');

    type('anab');
    act(() => list().setFilters([]));
    wait(300);

    expect(text()).toBe('');
    expect(url.current()).toBe('page=1&pageSize=20');
  });

  it('should keep a change of another filter made while the text waits', () => {
    const { url, list, type } = renderTextFilter();

    type('ana');
    act(() => list().setFilter({ field: 'status', operator: 'eq', value: 'open' }));
    wait(300);

    expect(url.current()).toBe('filter[status][eq]=open&filter[name][contains]=ana&page=1&pageSize=20');
  });

  it('should keep what the user types while the router is still navigating', () => {
    const { url, text, type } = renderTextFilter();
    url.hold();
    type('a');
    wait(300);
    expect(text()).toBe('a');

    type('an');
    act(() => url.land());
    expect(text()).toBe('an');

    wait(300);
    expect(url.current()).toContain('filter[name][contains]=an&');
  });

  it('should undo a text that is still on its way to the URL', () => {
    const { url, text, type } = renderTextFilter('page=1&pageSize=20');
    url.hold();
    type('a');
    wait(300);

    type('');
    wait(300);
    act(() => url.land());

    expect(text()).toBe('');
    expect(url.current()).toBe('page=1&pageSize=20');
  });

  it('should keep another filter that is still on its way to the URL', () => {
    const { url, list, type } = renderTextFilter();
    url.hold();
    act(() => list().setFilter({ field: 'status', operator: 'eq', value: 'open' }));

    type('ana');
    wait(300);
    act(() => url.land());

    expect(url.current()).toBe('filter[status][eq]=open&filter[name][contains]=ana&page=1&pageSize=20');
  });

  it('should drop a text on its way to the URL when the filters are cleared', () => {
    const { url, text, list, type } = renderTextFilter('page=1&pageSize=20');
    url.hold();
    type('ana');
    wait(300);

    act(() => list().setFilters([]));
    expect(text()).toBe('');
    act(() => url.land());

    expect(text()).toBe('');
    expect(url.current()).toBe('page=1&pageSize=20');
  });

  it('should drop a text on its way to the URL when the user goes back, and write it if typed again', () => {
    const { url, text, list, type } = renderTextFilter('page=1&pageSize=20');
    act(() => list().setPage(2));
    url.hold();
    type('ana');
    wait(300);

    act(() => url.go(-1));
    expect(text()).toBe('');

    type('ana');
    wait(300);
    act(() => url.land());

    expect(text()).toBe('ana');
    expect(url.current()).toBe('filter[name][contains]=ana&page=1&pageSize=20');
  });

  it('should not write to the URL after the component is gone', () => {
    const { url, unmount, type } = renderTextFilter();

    type('ana');
    unmount();
    wait(300);

    expect(url.entries()).toHaveLength(1);
  });
});
