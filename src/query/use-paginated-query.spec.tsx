import type { IPageData, ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { createQueryClient, createQueryKeys, usePaginatedQuery } from './index.js';

interface IProps {
  readonly page: number;
  readonly tenant: string;
}

/** Renders the hook with requests that the test answers by hand. */
function setup() {
  const client = createQueryClient();
  const pending = new Map<string, (page: IPageData<string>) => void>();
  const hook = renderHook(
    ({ page, tenant }: IProps) =>
      usePaginatedQuery({
        queryKey: createQueryKeys('orders', tenant).list({ page }),
        queryFn: () => new Promise<IPageData<string>>((resolve) => pending.set(`${tenant}${page}`, resolve)),
      }),
    {
      initialProps: { page: 1, tenant: 'a' },
      wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    },
  );
  const answer = async (tenant: string, page: number) => {
    await act(async () => pending.get(`${tenant}${page}`)?.({ items: [`${tenant}${page}`], total: 25, page, pageSize: 10 }));
    await waitFor(() => expect(hook.result.current.data?.items).toEqual([`${tenant}${page}`]));
  };
  return { ...hook, answer };
}

describe('usePaginatedQuery', () => {
  it('should return the page view model', async () => {
    const { result, answer } = setup();
    expect(result.current.data).toBeUndefined();

    await answer('a', 1);

    expect(result.current.data).toEqual({ items: ['a1'], total: 25, page: 1, pageSize: 10, totalPages: 3, hasPrevious: false, hasNext: true });
    expectTypeOf(result.current.error).toEqualTypeOf<ProblemDetailsError | null>();
  });

  it('should keep the previous page while the next one loads', async () => {
    const { result, rerender, answer } = setup();
    await answer('a', 1);

    rerender({ page: 2, tenant: 'a' });

    expect(result.current.data?.items).toEqual(['a1']);
    expect(result.current.isPlaceholderData).toBe(true);

    await answer('a', 2);
    expect(result.current.isPlaceholderData).toBe(false);
  });

  it('should not show the page of another scope', async () => {
    const { result, rerender, answer } = setup();
    await answer('a', 1);

    rerender({ page: 1, tenant: 'b' });

    expect(result.current.data).toBeUndefined();
    expect(result.current.isPending).toBe(true);
  });

  it('should type the error that its options receive', () => {
    const useOrders = () =>
      usePaginatedQuery({
        queryKey: ['orders'],
        queryFn: async (): Promise<IPageData<string>> => ({ items: [], total: 0, page: 1, pageSize: 10 }),
        retry: (_count, error) => {
          expectTypeOf(error).toEqualTypeOf<ProblemDetailsError>();
          return false;
        },
      });
    expectTypeOf(useOrders).returns.toHaveProperty('data');
  });
});
