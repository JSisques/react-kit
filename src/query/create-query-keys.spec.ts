import { hashKey, QueryClient } from '@tanstack/react-query';
import { Criteria } from '@jsisques/ddd-kit/domain';
import { describe, expect, it } from 'vitest';
import { createQueryKeys } from './index.js';

describe('createQueryKeys', () => {
  it('should build the keys of a resource', () => {
    const keys = createQueryKeys('orders');

    expect(keys.all).toEqual(['orders']);
    expect(keys.list()).toEqual(['orders', 'list']);
    expect(keys.list({ status: 'open' })).toEqual(['orders', 'list', { status: 'open' }]);
    expect(keys.detail('1')).toEqual(['orders', 'detail', '1']);
  });

  it('should put the scope in every key', () => {
    const keys = createQueryKeys('orders', { tenant: 'a' });

    expect(keys.all).toEqual(['orders', { scope: { tenant: 'a' } }]);
    expect(keys.list()).toEqual([...keys.all, 'list']);
    expect(keys.detail('1')).toEqual([...keys.all, 'detail', '1']);
  });

  it('should tell criteria apart by their content', () => {
    const { list } = createQueryKeys('orders');
    const page = (number: number) => new Criteria().paginate({ page: number, pageSize: 10 });

    expect(hashKey(list(page(1)))).toBe(hashKey(list(page(1))));
    expect(hashKey(list(page(1)))).not.toBe(hashKey(list(page(2))));
  });

  it('should invalidate only its own scope with a scoped key', async () => {
    const client = new QueryClient();
    const [a, b] = [createQueryKeys('orders', 'a'), createQueryKeys('orders', 'b')];
    client.setQueryData(a.detail('1'), {});
    client.setQueryData(b.detail('1'), {});

    await client.invalidateQueries({ queryKey: a.all });

    expect(client.getQueryState(a.detail('1'))?.isInvalidated).toBe(true);
    expect(client.getQueryState(b.detail('1'))?.isInvalidated).toBe(false);
  });
});
