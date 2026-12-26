import { InvalidRequestException } from '@jsisques/ddd-kit/application';
import { type IPageData, ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { ErrorStatusRegistry, toProblemDetails } from '@jsisques/ddd-kit/transport';
import { toTRPCError, trpcErrorFormatter } from '@jsisques/ddd-kit/trpc';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import {
  httpBatchLink,
  httpBatchStreamLink,
  httpLink,
  TRPCClientError,
  type TRPCLink,
  // Its name in the lowest version of the peer range. Later ones also have `localLink`.
  unstable_localLink as localLink,
} from '@trpc/client';
import { initTRPC, TRPCError } from '@trpc/server';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { observable } from '@trpc/server/observable';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { createHttpClient, NETWORK_ERROR_CODE } from '../http/index.js';
import { createQueryClient, usePaginatedQuery } from '../query/index.js';
import { createProblemDetailsClient, httpLinkOptions, type IProblemDetailsClientOptions } from './index.js';

const url = 'https://api.example.com/trpc';
const invalid = new InvalidRequestException([{ pointer: '#/sku', detail: 'Required' }]);
const registry = new ErrorStatusRegistry();
const t = initTRPC.context<{ token: string | null }>().create({ errorFormatter: trpcErrorFormatter(registry) });

/** Fails with 401 without the token `new`. */
const signedIn = t.procedure.use(({ ctx, next }) => {
  if (ctx.token !== 'new') throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Expired' });
  return next();
});

const router = t.router({
  order: t.procedure.query(() => ({ id: '1', total: 5 })),
  orders: t.procedure
    .input((input) => input as { page: number })
    .query(({ input }): IPageData<{ id: string }> => ({ items: [{ id: `o${input.page}` }], total: 25, page: input.page, pageSize: 10 })),
  place: t.procedure.mutation((): string => {
    throw invalid;
  }),
  broken: t.procedure.query((): string => {
    throw new Error('secret');
  }),
  me: signedIn.query(() => 'me'),
  pay: signedIn.mutation(() => 'paid'),
  updates: t.procedure.subscription(async function* () {
    yield 'first';
    // `localLink` starts again after any error that is not a `TRPCError`.
    throw toTRPCError(invalid, registry);
  }),
  privateUpdates: signedIn.subscription(async function* () {
    yield 'never';
  }),
});
type Router = typeof router;

const fetchMock = vi.fn<typeof fetch>();
let token: string;

const serve: typeof fetch = (input, init) =>
  fetchRequestHandler({
    endpoint: '/trpc',
    router,
    req: new Request(input, init),
    createContext: ({ req }) => ({ token: req.headers.get('authorization') }),
  });

const headers = () => ({ authorization: token });

const transports: [string, () => TRPCLink<Router>][] = [
  ['httpLink', () => httpLink(httpLinkOptions({ url, headers }))],
  ['httpBatchLink', () => httpBatchLink(httpLinkOptions({ url, headers }))],
  ['httpBatchStreamLink', () => httpBatchStreamLink(httpLinkOptions({ url, headers }))],
];

function createClient(options: Partial<IProblemDetailsClientOptions<Router>> = {}) {
  return createProblemDetailsClient<Router>({ links: [httpBatchLink(httpLinkOptions({ url, headers }))], ...options });
}

const correlationIdOf = (call: number) => new Headers(fetchMock.mock.calls[call]?.[1]?.headers).get('x-correlation-id');

const failureOf = (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => undefined,
    (error: unknown) => error,
  );

/** The error of REST for the same response. */
async function restFailureOf(response: () => Response): Promise<ProblemDetailsError> {
  fetchMock.mockImplementationOnce(async () => response());
  return (await failureOf(createHttpClient({ baseUrl: '' }).get('/'))) as ProblemDetailsError;
}

beforeEach(() => {
  token = 'old';
  fetchMock.mockReset().mockImplementation(serve);
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each(transports)('errors with %s', (_name, link) => {
  const client = createProblemDetailsClient<Router>({ links: [link()] });

  it('should return the result of a call', async () => {
    expect(await client.order.query()).toEqual({ id: '1', total: 5 });
  });

  it('should reject with the same error as REST, with its field errors', async () => {
    const problem = toProblemDetails(invalid, { registry });
    const expected = await restFailureOf(() => new Response(JSON.stringify(problem), { status: problem.status }));

    const error = (await failureOf(client.place.mutate())) as ProblemDetailsError;

    expect(error).toBeInstanceOf(ProblemDetailsError);
    expect({ ...error, message: error.message }).toEqual({ ...expected, message: expected.message });
    expect(error.fieldErrors).toEqual({ sku: ['Required'] });
  });

  it.each([
    ['HTML', 502, '<html>'],
    ['HTML with a 200', 200, '<html>'],
    ['the problem details of a proxy', 503, '{"code":"MAINTENANCE","title":"Down","status":503,"detail":"Soon"}'],
    ['JSON with another error', 504, '{"error":{"code":"504","message":"Timeout"}}'],
    ['JSON with a text as error', 502, '{"error":"Bad gateway"}'],
  ])('should reject as REST when the response is %s', async (_case, status, body) => {
    const type = body.startsWith('<') ? 'text/html; charset=utf-8' : 'application/json';
    const response = () => new Response(body, { status, headers: { 'content-type': type } });
    const expected = await restFailureOf(response);
    fetchMock.mockImplementationOnce(async () => response());

    const error = await failureOf(client.order.query());

    expect(error).toBeInstanceOf(ProblemDetailsError);
    expect(error).toMatchObject({ status: expected.status, code: expected.code, detail: expected.detail });
  });

  it('should reject with a network error when no response arrives', async () => {
    const cause = new TypeError('Failed to fetch');
    fetchMock.mockRejectedValue(cause);

    const error = await failureOf(client.order.query());

    expect(error).toBeInstanceOf(ProblemDetailsError);
    expect(error).toMatchObject({ status: 0, code: NETWORK_ERROR_CODE, cause });
  });

  it('should reject with a network error when the connection drops while the body is read', async () => {
    const body = new ReadableStream({ start: (controller) => controller.error(new TypeError('terminated')) });
    fetchMock.mockResolvedValue(new Response(body));

    expect(await failureOf(client.order.query())).toMatchObject({ status: 0, code: NETWORK_ERROR_CODE });
  });

  it('should reject with the reason of the signal when the call is cancelled', async () => {
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new TypeError('aborted')));
        }),
    );
    const controller = new AbortController();
    const failure = failureOf(client.order.query(undefined, { signal: controller.signal }));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());

    controller.abort();

    expect(await failure).toBe(controller.signal.reason);
  });
});

it('should reject with the same error that the headers of the application throw', async () => {
  const failure = new TypeError('No tenant');
  const link = httpBatchLink<Router>(httpLinkOptions({ url, headers: () => Promise.reject(failure) }));

  expect(await failureOf(createClient({ links: [link] }).order.query())).toBe(failure);
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each(['{"message":"Hello"}', 'OK'])('should reject when a 200 is not of tRPC: %s', async (body) => {
  fetchMock.mockResolvedValue(new Response(body));

  const error = await failureOf(createClient().order.query());

  expect(error).toBeInstanceOf(ProblemDetailsError);
  expect(error).toMatchObject({ status: 200, code: 'UNKNOWN_ERROR' });
});

it('should keep the cause when a response of tRPC cannot be decoded', async () => {
  fetchMock.mockResolvedValue(new Response('[{"error":{}}]'));

  const error = await failureOf(createClient().order.query());

  expect(error).toMatchObject({ status: 200, code: 'UNKNOWN_ERROR', cause: expect.any(Error) });
});

it('should not take an error of the headers for a network error when the call is repeated', async () => {
  const failure = new TypeError('No tenant');
  const given = vi.fn(async () => ({ authorization: 'old' })).mockResolvedValueOnce({ authorization: 'old' }).mockRejectedValueOnce(failure);
  const link = httpBatchLink<Router>(httpLinkOptions({ url, headers: given }));

  expect(await failureOf(createClient({ links: [link], onUnauthorized: () => true }).me.query())).toBe(failure);
});

describe('correlation id', () => {
  it('should send a new one with each request, next to the headers of the application', async () => {
    const client = createClient();

    await client.order.query();
    await client.order.query();

    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('authorization')).toBe('old');
    expect(correlationIdOf(0)).toMatch(/^[\da-f-]{36}$/);
    expect(correlationIdOf(1)).not.toBe(correlationIdOf(0));
  });

  it.each([
    ['an object', { 'X-Tenant': 'a' }],
    ['a Headers', new Headers({ 'X-Tenant': 'a' })],
    ['nothing', undefined],
  ])('should work when the headers are %s', async (_case, given) => {
    const link = httpLink<Router>(httpLinkOptions({ url, ...(given && { headers: given }) }));

    await createClient({ links: [link] }).order.query();

    expect(correlationIdOf(0)).toMatch(/^[\da-f-]{36}$/);
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('x-tenant')).toBe(given ? 'a' : null);
  });
});

describe('onUnauthorized', () => {
  const renew = () =>
    vi.fn(async () => {
      token = 'new';
      return true;
    });

  it.each(transports)('should run once for a batch, and repeat its failed calls once, with %s', async (name, link) => {
    const onUnauthorized = renew();
    const client = createClient({ links: [link()], onUnauthorized });

    // Only `httpLink` sends one request per call, so each of them has its own 401.
    const calls = name === 'httpLink' ? [client.me.query()] : [client.order.query(), client.me.query(), client.me.query()];
    const results = await Promise.all(calls);

    expect(results.at(-1)).toBe('me');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('authorization')).toBe('new');
    expect(correlationIdOf(1)).toBe(correlationIdOf(0));
  });

  it('should repeat a mutation', async () => {
    expect(await createClient({ onUnauthorized: renew() }).pay.mutate()).toBe('paid');
  });

  it('should run once for a batch whose 401 is not of tRPC', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 401 }));
    const onUnauthorized = renew();
    const client = createClient({ onUnauthorized });

    await Promise.all([client.order.query(), client.me.query()]);

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('should reject with the 401 when the repeated call also fails with it', async () => {
    const onUnauthorized = vi.fn(() => true);

    const error = await failureOf(createClient({ onUnauthorized }).me.query());

    expect(error).toBeInstanceOf(ProblemDetailsError);
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['returns false', { onUnauthorized: () => false }],
    ['is not set', {}],
  ])('should not repeat the call when it %s', async (_case, options) => {
    expect(await failureOf(createClient(options).me.query())).toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should not run for other errors', async () => {
    const onUnauthorized = renew();
    await failureOf(createClient({ onUnauthorized }).place.mutate());
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it.each([true, false])('should not send again a call that is cancelled while it runs and returns %s', async (isRenewed) => {
    const controller = new AbortController();
    const onUnauthorized = () => {
      controller.abort();
      token = 'new';
      return isRenewed;
    };
    const client = createClient({ onUnauthorized });

    const [cancelled] = await Promise.all([failureOf(client.pay.mutate(undefined, { signal: controller.signal })), failureOf(client.pay.mutate())]);

    expect(cancelled).toBe(controller.signal.reason);
    expect(fetchMock.mock.calls[1]?.[0] ?? '').not.toContain('pay,pay');
  });

  it('should reject with the error that it throws', async () => {
    const failure = new Error('No connection');
    const onUnauthorized = () => {
      throw failure;
    };
    expect(await failureOf(createClient({ onUnauthorized }).me.query())).toBe(failure);
  });
});

describe('subscriptions', () => {
  const link = () => localLink({ router, createContext: async () => ({ token }) });

  it('should give the data and then the converted error', async () => {
    const onData = vi.fn();
    const error = await new Promise((onError) => createClient({ links: [link()] }).updates.subscribe(undefined, { onData, onError }));

    expect(onData).toHaveBeenCalledExactlyOnceWith('first');
    expect(error).toBeInstanceOf(ProblemDetailsError);
    expect((error as ProblemDetailsError).fieldErrors).toEqual({ sku: ['Required'] });
  });

  it('should convert the errors of the connection while it reconnects', () => {
    const cause = new Event('error');
    const reconnecting: TRPCLink<Router> = () => () =>
      observable((observer) => {
        observer.next({ result: { type: 'state', state: 'connecting', error: TRPCClientError.from(cause) } });
      });
    const onConnectionStateChange = vi.fn();

    createClient({ links: [reconnecting] }).updates.subscribe(undefined, { onConnectionStateChange });

    const [state] = onConnectionStateChange.mock.calls[0] ?? [];
    expect(state).toMatchObject({ state: 'connecting', error: { name: 'ProblemDetailsError', code: NETWORK_ERROR_CODE, cause } });
  });

  it('should not repeat it after a 401', async () => {
    const onUnauthorized = vi.fn(() => true);
    const client = createClient({ links: [link()], onUnauthorized });

    const error = await new Promise((onError) => client.privateUpdates.subscribe(undefined, { onError }));

    expect(error).toMatchObject({ name: 'ProblemDetailsError', status: 401 });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});

describe('TanStack Query', () => {
  function setup() {
    const queryClient = createQueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
    const trpc = createTRPCOptionsProxy<Router>({ client: createClient(), queryClient });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    return { trpc, wrapper };
  }

  it.each([
    ['broken', 4],
    ['me', 1],
  ] as const)('should retry as with REST: %s is sent %i times', async (name, times) => {
    const { trpc, wrapper } = setup();

    const { result } = renderHook(() => useQuery(trpc[name].queryOptions()), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error).toBeInstanceOf(ProblemDetailsError);
    expect(fetchMock).toHaveBeenCalledTimes(times);
  });

  it('should load a page with usePaginatedQuery, and keep it while the next one loads', async () => {
    const { trpc, wrapper } = setup();

    const { result, rerender } = renderHook(({ page }) => usePaginatedQuery(trpc.orders.queryOptions({ page })), {
      wrapper,
      initialProps: { page: 1 },
    });
    await waitFor(() => expect(result.current.data).toMatchObject({ items: [{ id: 'o1' }], totalPages: 3, hasNext: true }));
    rerender({ page: 2 });

    expect(result.current).toMatchObject({ isPlaceholderData: true, data: { items: [{ id: 'o1' }] } });
    await waitFor(() => expect(result.current.data?.items).toEqual([{ id: 'o2' }]));
    expectTypeOf(result.current.data?.items[0]).toEqualTypeOf<{ id: string } | undefined>();
    expectTypeOf(result.current.error).toEqualTypeOf<ProblemDetailsError | null>();
  });
});

it('should keep the types of the router', () => {
  const client = createClient();

  expectTypeOf(client.order.query).returns.resolves.toEqualTypeOf<{ id: string; total: number }>();
  expectTypeOf(client.orders.query).parameter(0).toEqualTypeOf<{ page: number }>();
});
