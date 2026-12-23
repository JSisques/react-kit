import type { QueryKey } from '@tanstack/react-query';

export interface IQueryKeys {
  /** Matches every query of the resource. */
  readonly all: QueryKey;
  /** The key of a list. `params` tells lists apart, such as a `Criteria`. Without it, the key matches every list. */
  readonly list: (params?: unknown) => QueryKey;
  readonly detail: (id: string | number) => QueryKey;
}

/**
 * Creates the query keys of a resource. The `scope`, such as the tenant, goes in every key, so data of two
 * scopes never shares an entry of the cache.
 */
export function createQueryKeys(resource: string, scope?: unknown): IQueryKeys {
  const all = scope === undefined ? [resource] : [resource, { scope }];
  return {
    all,
    list: (params) => (params === undefined ? [...all, 'list'] : [...all, 'list', params]),
    detail: (id) => [...all, 'detail', id],
  };
}
