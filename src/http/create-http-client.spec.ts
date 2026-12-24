import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHttpClient, NETWORK_ERROR_CODE } from './index.js';

const baseUrl = 'https://api.example.com';
const fetchMock = vi.fn<typeof fetch>();

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const unauthorized = () => json({ code: 'TOKEN_EXPIRED', title: 'Unauthorized', status: 401, detail: 'Expired' }, 401);

function sent(call = 0) {
  const [url, init] = fetchMock.mock.calls[call] ?? [];
  return { url, method: init?.method, body: init?.body, headers: new Headers(init?.headers) };
}

async function failureOf(promise: Promise<unknown>): Promise<ProblemDetailsError> {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ProblemDetailsError);
  return error as ProblemDetailsError;
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('REST', () => {
  it('should return the parsed body', async () => {
    fetchMock.mockResolvedValue(json({ id: '1' }));

    const order = await createHttpClient({ baseUrl }).get<{ id: string }>('/orders/1');

    expect(order).toEqual({ id: '1' });
    expect(sent()).toMatchObject({ url: 'https://api.example.com/orders/1', method: 'GET', body: null });
    expect(sent().headers.has('content-type')).toBe(false);
  });

  it.each(['post', 'put', 'patch', 'delete'] as const)('should send the body of a %s as JSON', async (method) => {
    fetchMock.mockResolvedValue(json({}));

    await createHttpClient({ baseUrl })[method]('/orders', { body: { sku: 'A' } });

    expect(sent()).toMatchObject({ method: method.toUpperCase(), body: '{"sku":"A"}' });
    expect(sent().headers.get('content-type')).toBe('application/json');
  });

  it('should return undefined when the response has no body', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    expect(await createHttpClient({ baseUrl }).delete('/orders/1')).toBeUndefined();
  });

  it('should throw the problem details of a failed response', async () => {
    const problem = { code: 'INVALID', title: 'Bad', status: 422, detail: 'No', errors: [{ detail: 'Required', pointer: '#/sku' }] };
    fetchMock.mockResolvedValue(json(problem, 422));

    const error = await failureOf(createHttpClient({ baseUrl }).post('/orders', { body: {} }));

    expect(error).toMatchObject({ status: 422, code: 'INVALID', detail: 'No' });
    expect(error.fieldErrors.sku).toEqual(['Required']);
  });

  it.each([502, 200])('should throw an unknown error when a %i response is not JSON', async (status) => {
    fetchMock.mockResolvedValue(new Response('<html>', { status }));

    const error = await failureOf(createHttpClient({ baseUrl }).get('/orders'));

    expect(error).toMatchObject({ status, code: 'UNKNOWN_ERROR' });
  });
});

describe('GraphQL', () => {
  const query = 'query Order($id: ID!) { order(id: $id) { id } }';

  it('should send the operation and return its data', async () => {
    fetchMock.mockResolvedValue(json({ data: { order: { id: '1' } } }));

    const data = await createHttpClient({ baseUrl }).graphql<{ order: { id: string } }>(query, { variables: { id: '1' } });

    expect(data).toEqual({ order: { id: '1' } });
    expect(sent()).toMatchObject({ url: 'https://api.example.com/graphql', method: 'POST' });
    expect(JSON.parse(String(sent().body))).toEqual({ query, variables: { id: '1' } });
    expect(sent().headers.get('accept')).toBe('application/graphql-response+json, application/json;q=0.9');
  });

  it('should use the path that the application sets', async () => {
    fetchMock.mockResolvedValue(json({ data: {} }));

    await createHttpClient({ baseUrl, graphqlPath: '/api/gql' }).graphql(query);

    expect(sent().url).toBe('https://api.example.com/api/gql');
  });

  it.each([200, 400])('should throw when the server answers %i with errors', async (status) => {
    const errors = [{ message: 'Missing', extensions: { code: 'ORDER_NOT_FOUND', status: 404 } }];
    fetchMock.mockResolvedValue(json({ data: { order: null }, errors }, status));

    const error = await failureOf(createHttpClient({ baseUrl }).graphql(query));

    expect(error).toMatchObject({ status: 404, code: 'ORDER_NOT_FOUND', detail: 'Missing' });
  });

  it.each([
    ['a failed response without errors', json({ data: {} }, 502), 502],
    ['a response without data', json({}), 200],
  ])('should throw an unknown error for %s', async (_case, response, status) => {
    fetchMock.mockResolvedValue(response);

    const error = await failureOf(createHttpClient({ baseUrl }).graphql(query));

    expect(error).toMatchObject({ status, code: 'UNKNOWN_ERROR' });
  });
});

describe('headers', () => {
  it('should send a new correlation id with each request and no idempotency key', async () => {
    fetchMock.mockImplementation(async () => json({}));
    const client = createHttpClient({ baseUrl });

    await client.get('/orders');
    await client.get('/orders');

    expect(sent(0).headers.get('x-correlation-id')).toMatch(/^[0-9a-f-]{36}$/);
    expect(sent(1).headers.get('x-correlation-id')).not.toBe(sent(0).headers.get('x-correlation-id'));
    expect(sent().headers.has('idempotency-key')).toBe(false);
  });

  it('should send the idempotency key of a REST and a GraphQL mutation', async () => {
    fetchMock.mockImplementation(async () => json({ data: {} }));
    const client = createHttpClient({ baseUrl });

    await client.post('/orders', { idempotencyKey: 'key-1' });
    await client.graphql('mutation { pay }', { idempotencyKey: 'key-2' });

    expect(sent(0).headers.get('idempotency-key')).toBe('key-1');
    expect(sent(1).headers.get('idempotency-key')).toBe('key-2');
  });

  it('should send the cookies that the credentials option allows', async () => {
    fetchMock.mockImplementation(async () => json({}));

    await createHttpClient({ baseUrl, credentials: 'include' }).post('/auth/refresh');
    await createHttpClient({ baseUrl }).get('/orders');

    expect(fetchMock.mock.calls.map(([, init]) => init?.credentials)).toEqual(['include', 'same-origin']);
  });

  it('should add the headers of the application, read again for each request', async () => {
    fetchMock.mockImplementation(async () => json({}));
    let token = 'a';
    const client = createHttpClient({ baseUrl, headers: async () => ({ authorization: `Bearer ${token}` }) });

    await client.get('/orders');
    token = 'b';
    await client.get('/orders');

    expect(sent(0).headers.get('authorization')).toBe('Bearer a');
    expect(sent(1).headers.get('authorization')).toBe('Bearer b');
  });
});

describe('failures without a response', () => {
  it('should throw a network error with status 0 and the original error as its cause', async () => {
    const cause = new TypeError('Failed to fetch');
    fetchMock.mockRejectedValue(cause);

    const error = await failureOf(createHttpClient({ baseUrl }).get('/orders'));

    expect(error).toMatchObject({ status: 0, code: NETWORK_ERROR_CODE, cause });
  });

  it('should throw a network error when the connection drops while the body is read', async () => {
    const cause = new TypeError('terminated');
    const body = new ReadableStream({ start: (controller) => controller.error(cause) });
    fetchMock.mockResolvedValue(new Response(body));

    const error = await failureOf(createHttpClient({ baseUrl }).get('/orders'));

    expect(error).toMatchObject({ status: 0, code: NETWORK_ERROR_CODE });
  });

  it('should reject with the reason of the signal when the request is cancelled', async () => {
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new TypeError('aborted')));
        }),
    );
    const controller = new AbortController();
    const request = createHttpClient({ baseUrl }).get('/orders', { signal: controller.signal });
    const rejection = expect(request).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());

    controller.abort();

    await rejection;
  });
});

describe('onUnauthorized', () => {
  it('should repeat the request once with new headers and the same client ids', async () => {
    let token = 'old';
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(json({ id: '1' }));
    const client = createHttpClient({
      baseUrl,
      headers: () => ({ authorization: `Bearer ${token}` }),
      onUnauthorized: async () => {
        token = 'new';
        return true;
      },
    });

    expect(await client.post('/orders', { body: { sku: 'A' }, idempotencyKey: 'key' })).toEqual({ id: '1' });

    expect(sent(1).headers.get('authorization')).toBe('Bearer new');
    expect(sent(1).body).toBe(sent(0).body);
    expect(sent(1).headers.get('x-correlation-id')).toBe(sent(0).headers.get('x-correlation-id'));
    expect(sent(1).headers.get('idempotency-key')).toBe('key');
  });

  it('should repeat a GraphQL operation that answers 200 with a 401 error', async () => {
    const errors = [{ message: 'Expired', extensions: { code: 'TOKEN_EXPIRED', status: 401 } }];
    fetchMock.mockResolvedValueOnce(json({ errors })).mockResolvedValueOnce(json({ data: { ok: true } }));

    const client = createHttpClient({ baseUrl, onUnauthorized: () => true });

    expect(await client.graphql('{ ok }')).toEqual({ ok: true });
  });

  it('should throw the 401 when the repeated request also fails with it', async () => {
    fetchMock.mockImplementation(async () => unauthorized());
    const onUnauthorized = vi.fn(() => true);

    const error = await failureOf(createHttpClient({ baseUrl, onUnauthorized }).get('/orders'));

    expect(error.status).toBe(401);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([['returns false', () => false], ['is not set', undefined]])('should not repeat the request when it %s', async (_case, onUnauthorized) => {
    fetchMock.mockImplementation(async () => unauthorized());

    const error = await failureOf(createHttpClient({ baseUrl, ...(onUnauthorized && { onUnauthorized }) }).get('/orders'));

    expect(error.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should not be called for other errors', async () => {
    fetchMock.mockResolvedValue(json({ code: 'FORBIDDEN' }, 403));
    const onUnauthorized = vi.fn(() => true);

    await failureOf(createHttpClient({ baseUrl, onUnauthorized }).get('/orders'));

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
