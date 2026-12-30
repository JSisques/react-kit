import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { QueryClient, type QueryClientConfig, type QueryKey } from '@tanstack/react-query';

export interface IMutationMeta extends Record<string, unknown> {
  /** Keys to invalidate when the mutation succeeds. Each one also matches the keys that start with it. */
  readonly invalidates?: readonly QueryKey[];
}

declare module '@tanstack/react-query' {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the name that TanStack Query reads.
  interface Register {
    defaultError: ProblemDetailsError;
    mutationMeta: IMutationMeta;
  }
}

const MAX_RETRIES = 3;

/**
 * Creates a `QueryClient` that repeats only the queries that can recover, and that invalidates the keys a
 * mutation declares in `meta.invalidates`. The given configuration wins over the defaults of the kit.
 */
export function createQueryClient(config: QueryClientConfig = {}): QueryClient {
  const client = new QueryClient({
    ...config,
    defaultOptions: {
      ...config.defaultOptions,
      queries: { retry: shouldRetry, ...config.defaultOptions?.queries },
    },
  });

  // A subscription, and not `onSuccess` of a new MutationCache, so the application can bring its own cache.
  client.getMutationCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    for (const queryKey of event.mutation.meta?.invalidates ?? []) invalidate(client, queryKey);
  });

  return client;
}

/**
 * A request that was on its way read the server before the change, and its answer marks the query as valid again.
 * TanStack Query replaces it only when a component uses the query and it has data. The other requests are not
 * cancelled, because that rejects the callers of `fetchQuery`: their query is invalidated again when they answer.
 */
function invalidate(client: QueryClient, queryKey: QueryKey): void {
  const loading = client
    .getQueryCache()
    .findAll({ queryKey, fetchStatus: 'fetching' })
    .map((query) => ({ query, request: query.promise }));

  void client.invalidateQueries({ queryKey });

  for (const { query, request } of loading) {
    if (query.promise !== request) continue;
    request?.then(
      () => client.invalidateQueries({ predicate: (cached) => cached === query }),
      () => undefined, // Without an answer, the query is still invalidated
    );
  }
}

/** No response (status 0) and 5xx can be temporary. A 4xx fails again, and so does an error of the code. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  const isTemporary = error instanceof ProblemDetailsError && (error.status === 0 || error.status >= 500);
  return isTemporary && failureCount < MAX_RETRIES;
}
