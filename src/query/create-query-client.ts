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
    for (const queryKey of event.mutation.meta?.invalidates ?? []) void client.invalidateQueries({ queryKey });
  });

  return client;
}

/** No response (status 0) and 5xx can be temporary. A 4xx fails again, and so does an error of the code. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  const isTemporary = error instanceof ProblemDetailsError && (error.status === 0 || error.status >= 500);
  return isTemporary && failureCount < MAX_RETRIES;
}
