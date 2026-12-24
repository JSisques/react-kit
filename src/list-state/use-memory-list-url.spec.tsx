import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useMemoryListUrl } from './index.js';

it('should start empty and keep the last query string', () => {
  const { result } = renderHook(() => useMemoryListUrl());
  expect(result.current.queryString).toBe('');

  act(() => result.current.setQueryString('page=2', { replace: false }));
  expect(result.current.queryString).toBe('page=2');

  act(() => result.current.setQueryString('page=3', { replace: true }));
  expect(result.current.queryString).toBe('page=3');
});

it('should not share the state between lists', () => {
  const [list, other] = [renderHook(() => useMemoryListUrl()), renderHook(() => useMemoryListUrl())];

  act(() => list.result.current.setQueryString('page=2', { replace: false }));

  expect(other.result.current.queryString).toBe('');
});
