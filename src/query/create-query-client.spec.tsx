import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { MutationCache, type QueryClient, QueryClientProvider, useMutation, type UseMutationResult, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { createQueryClient, createQueryKeys } from './index.js';

const orderKeys = createQueryKeys('orders');
const problem = (status: number) => new ProblemDetailsError({ type: 'about:blank', title: 'Error', status, detail: 'Error', code: 'ANY' });

function wrapperOf(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

async function callsUntilFailure(error: Error, client = createQueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })) {
  const queryFn = vi.fn(() => Promise.reject(error));
  const { result } = renderHook(() => useQuery({ queryKey: ['any'], queryFn }), { wrapper: wrapperOf(client) });
  await waitFor(() => expect(result.current.error).toBe(error));
  return queryFn.mock.calls.length;
}

describe('retry policy', () => {
  it.each([0, 500, 503])('should repeat a query that fails with status %i three times', async (status) => {
    expect(await callsUntilFailure(problem(status))).toBe(4);
  });

  it.each([400, 401, 404, 408, 422, 429, 499])('should not repeat a query that fails with status %i', async (status) => {
    expect(await callsUntilFailure(problem(status))).toBe(1);
  });

  it('should not repeat a query that fails with an error of the code', async () => {
    expect(await callsUntilFailure(new TypeError('bug'))).toBe(1);
  });

  it('should let the application replace it', async () => {
    const client = createQueryClient({ defaultOptions: { queries: { retry: 1, retryDelay: 0 } } });

    expect(await callsUntilFailure(problem(404), client)).toBe(2);
  });
});

describe('typed errors', () => {
  it('should type the error of queries and mutations without a cast', () => {
    expectTypeOf<UseQueryResult<number>['error']>().toEqualTypeOf<ProblemDetailsError | null>();
    expectTypeOf<UseMutationResult<number>['error']>().toEqualTypeOf<ProblemDetailsError | null>();
  });
});

describe('invalidation', () => {
  function setup(mutationFn: () => Promise<unknown>, client = createQueryClient()) {
    client.setQueryData(orderKeys.detail('1'), {});
    client.setQueryData(['invoices'], {});
    const { result } = renderHook(() => useMutation({ mutationFn, meta: { invalidates: [orderKeys.all] } }), { wrapper: wrapperOf(client) });
    const isInvalidated = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated;
    return { result, isInvalidated };
  }

  it('should invalidate the declared keys, and no others, when the mutation succeeds', async () => {
    const { result, isInvalidated } = setup(async () => 'ok');

    await result.current.mutateAsync();

    expect(isInvalidated(orderKeys.detail('1'))).toBe(true);
    expect(isInvalidated(['invoices'])).toBe(false);
  });

  it('should not invalidate anything when the mutation fails', async () => {
    const { result, isInvalidated } = setup(() => Promise.reject(problem(422)));

    result.current.mutate();
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(isInvalidated(orderKeys.detail('1'))).toBe(false);
  });

  it('should also work with the mutation cache of the application', async () => {
    const onSuccess = vi.fn();
    const client = createQueryClient({ mutationCache: new MutationCache({ onSuccess }) });
    const { result, isInvalidated } = setup(async () => 'ok', client);

    await result.current.mutateAsync();

    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(isInvalidated(orderKeys.detail('1'))).toBe(true);
  });
});
