import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { MutationCache, type QueryClient, QueryClientProvider, useMutation, type UseMutationResult, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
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

  describe('while a query loads', () => {
    /** A list whose requests read the server when they start, and answer when the test says. */
    function setupList(client = createQueryClient()) {
      const server: string[] = [];
      const answers: (() => void)[] = [];
      const queryFn = vi.fn(() => {
        const read = [...server];
        return new Promise<string[]>((resolve) => answers.push(() => resolve(read)));
      });
      const options = { queryKey: orderKeys.list({}), queryFn };
      const wrapper = wrapperOf(client);
      const create = renderHook(
        () => useMutation({ mutationFn: async () => server.push('new'), meta: { invalidates: [orderKeys.all] } }),
        { wrapper },
      );
      return {
        client,
        options,
        queryFn,
        answer: (request: number) => act(async () => answers[request - 1]?.()),
        createOrder: () => act(() => create.result.current.mutateAsync()),
        renderList: () => renderHook(() => useQuery(options), { wrapper }).result,
      };
    }

    it('should ask again a query that loads for the first time, without showing an error', async () => {
      const { queryFn, answer, createOrder, renderList } = setupList();
      const list = renderList();

      await createOrder();
      expect(list.current.data).toBeUndefined();
      await answer(1);
      await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
      await answer(2);

      await waitFor(() => expect(list.current.data).toEqual(['new']));
      expect(list.current.error).toBeNull();
      expect(queryFn).toHaveBeenCalledTimes(2);
    });

    it('should refresh once a query that has data, and keep showing it meanwhile', async () => {
      const { client, options, queryFn, answer, createOrder, renderList } = setupList();
      client.setQueryData(options.queryKey, ['old']);
      const list = renderList(); // refreshes on mount

      await createOrder();
      expect(queryFn).toHaveBeenCalledTimes(2);
      await answer(1);
      expect(list.current.data).toEqual(['old']);
      await answer(2);

      await waitFor(() => expect(list.current.data).toEqual(['new']));
      expect(queryFn).toHaveBeenCalledTimes(2);
    });

    it.each([
      ['for the first time', undefined],
      ['with data', ['old']],
    ])('should only mark as old a query that loads %s and that no component uses', async (_, data) => {
      const { client, options, queryFn, answer, createOrder } = setupList();
      client.setQueryData(options.queryKey, data);
      const loaded = client.fetchQuery(options);

      await createOrder();
      await answer(1);

      await expect(loaded).resolves.toEqual([]);
      expect(client.getQueryState(options.queryKey)?.isInvalidated).toBe(true);
      expect(queryFn).toHaveBeenCalledTimes(1);
    });
  });
});
