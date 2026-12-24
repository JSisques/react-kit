import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import axios, { type AxiosInstance } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NETWORK_ERROR_CODE } from '../http/index.js';
import { addProblemDetails, type IAxiosProblemDetailsOptions } from './index.js';

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const unauthorized = () => json({ code: 'TOKEN_EXPIRED', title: 'Unauthorized', status: 401, detail: 'Expired' }, 401);

function createApi(options?: IAxiosProblemDetailsOptions): AxiosInstance {
  const api = axios.create({ baseURL: 'https://api.example.com', adapter: 'fetch' });
  addProblemDetails(api, options);
  return api;
}

function sent(call = 0): Request {
  const [input, init] = fetchMock.mock.calls[call] ?? [];
  if (input === undefined) throw new Error(`There is no request ${call}`);
  return input instanceof Request ? input : new Request(input, init);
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

describe('errors', () => {
  it('should not change a successful response', async () => {
    fetchMock.mockResolvedValue(json({ id: '1' }));

    expect(await createApi().get('/orders/1')).toMatchObject({ status: 200, data: { id: '1' } });
  });

  it('should reject with the problem details of a failed response', async () => {
    const problem = { code: 'INVALID', title: 'Bad', status: 422, detail: 'No', errors: [{ detail: 'Required', pointer: '#/sku' }] };
    fetchMock.mockResolvedValue(json(problem, 422));

    const error = await failureOf(createApi().post('/orders', {}));

    expect(error).toMatchObject({ status: 422, code: 'INVALID', detail: 'No' });
    expect(error.fieldErrors.sku).toEqual(['Required']);
  });

  it('should reject with an unknown error when a failed response is not problem details', async () => {
    fetchMock.mockResolvedValue(new Response('<html>', { status: 502 }));

    expect(await failureOf(createApi().get('/orders'))).toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' });
  });

  it('should reject with a network error when no response arrives, without the headers or body of the request', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await failureOf(createApi().post('/auth', { password: 'secret' }, { headers: { Authorization: 'Bearer secret' } }));

    expect(error).toMatchObject({ status: 0, code: NETWORK_ERROR_CODE, cause: { message: expect.stringContaining('ERR_NETWORK') } });
    expect(error.cause).toBeInstanceOf(Error);
    expect(error.cause).not.toHaveProperty('config');
    expect(error.cause).not.toHaveProperty('request');
  });

  it('should reject with the reason of the signal when the request is cancelled', async () => {
    fetchMock.mockImplementation(
      (input, init) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal ?? (input as Request).signal;
          signal.addEventListener('abort', () => reject(signal.reason));
        }),
    );
    const controller = new AbortController();
    const rejection = expect(createApi().get('/orders', { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());

    controller.abort();

    await rejection;
  });

  it.each(['blob', 'arraybuffer', 'text'] as const)('should read the problem details of a request that asks for %s', async (responseType) => {
    const problem = { code: 'INVALID', status: 422, errors: [{ detail: 'Required', pointer: '#/sku' }] };
    fetchMock.mockResolvedValue(json(problem, 422));

    const error = await failureOf(createApi().get('/report', { responseType }));

    expect(error).toMatchObject({ status: 422, code: 'INVALID' });
    expect(error.fieldErrors.sku).toEqual(['Required']);
  });

  it('should not change an error that does not come from axios', async () => {
    const api = createApi();
    const failure = new Error('No tenant');
    api.interceptors.request.use(() => {
      throw failure;
    });

    await expect(api.get('/orders')).rejects.toBe(failure);
  });
});

describe('onUnauthorized', () => {
  it('should repeat the request once, through the request interceptors and with the same body', async () => {
    let token = 'old';
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(json({ id: '1' }));
    const api = createApi({
      onUnauthorized: async () => {
        token = 'new';
        return true;
      },
    });
    api.interceptors.request.use((config) => {
      config.headers.set('Authorization', `Bearer ${token}`);
      return config;
    });

    const { data } = await api.post('/orders', { sku: 'A' }, { params: { dry: 1 } });

    expect(data).toEqual({ id: '1' });
    expect(sent(0).headers.get('authorization')).toBe('Bearer old');
    expect(sent(1).headers.get('authorization')).toBe('Bearer new');
    expect(sent(1).url).toBe('https://api.example.com/orders?dry=1');
    expect(sent(1).url).toBe(sent(0).url);
    expect(await sent(1).text()).toBe('{"sku":"A"}');
  });

  it('should repeat the request as it was before the request interceptors', async () => {
    let token = 'old';
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(json({ id: '1' }));
    const api = axios.create({ baseURL: 'https://api.example.com', adapter: 'fetch' });
    api.interceptors.request.use((config) => {
      config.data = { ...config.data, tenant: 'a' };
      config.url = `/v1${config.url}`;
      config.headers.set('Authorization', `Bearer ${token}`);
      return config;
    });
    addProblemDetails(api, {
      onUnauthorized: () => {
        token = 'new';
        return true;
      },
    });

    await api.post('/orders', { sku: 'A' });

    expect([sent(0).url, sent(1).url]).toEqual(Array(2).fill('https://api.example.com/v1/orders'));
    expect([await sent(0).text(), await sent(1).text()]).toEqual(Array(2).fill('{"sku":"A","tenant":"a"}'));
    expect(sent(1).headers.get('authorization')).toBe('Bearer new');
  });

  it('should apply once what a request interceptor changes in place in the body and in the parameters', async () => {
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(json({ id: '1' }));
    const api = axios.create({ baseURL: 'https://api.example.com', adapter: 'fetch' });
    api.interceptors.request.use((config) => {
      config.data.total *= 100;
      config.data.items[0].price *= 100;
      config.params.page -= 1;
      return config;
    });
    addProblemDetails(api, { onUnauthorized: () => true });
    const order = { total: 5, items: [{ price: 5 }] };

    await api.post('/orders', order, { params: { page: 3 } });

    expect([await sent(0).text(), await sent(1).text()]).toEqual(Array(2).fill('{"total":500,"items":[{"price":500}]}'));
    expect([sent(0).url, sent(1).url]).toEqual(Array(2).fill('https://api.example.com/orders?page=2'));
  });

  it('should repeat a body that is not a plain object as it is', async () => {
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(json({ id: '1' }));
    const form = new FormData();
    form.append('sku', 'A');

    await createApi({ onUnauthorized: () => true }).post('/orders', form);

    expect((await sent(1).formData()).get('sku')).toBe('A');
  });

  it('should not repeat the request of another instance that fails inside a request interceptor', async () => {
    fetchMock.mockImplementation(async () => unauthorized());
    // Only once, so a repetition of the wrong request cannot go on forever.
    const onUnauthorized = vi.fn<() => boolean>().mockReturnValueOnce(true);
    const other = axios.create({ baseURL: 'https://auth.example.com', adapter: 'fetch' });
    const api = axios.create({ baseURL: 'https://api.example.com', adapter: 'fetch' });
    api.interceptors.request.use(async (config) => {
      await other.get('/tenant');
      return config;
    });
    addProblemDetails(api, { onUnauthorized });

    const error = await failureOf(api.get('/orders'));

    expect(error.status).toBe(401);
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should reject with the 401 when the repeated request also fails with it', async () => {
    fetchMock.mockImplementation(async () => unauthorized());
    const onUnauthorized = vi.fn(() => true);

    const error = await failureOf(createApi({ onUnauthorized }).get('/orders'));

    expect(error).toMatchObject({ status: 401, code: 'TOKEN_EXPIRED' });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([['returns false', () => false], ['is not set', undefined]])('should not repeat the request when it %s', async (_case, onUnauthorized) => {
    fetchMock.mockImplementation(async () => unauthorized());

    const error = await failureOf(createApi(onUnauthorized && { onUnauthorized }).get('/orders'));

    expect(error.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should not be called for other errors', async () => {
    fetchMock.mockResolvedValue(json({ code: 'FORBIDDEN' }, 403));
    const onUnauthorized = vi.fn(() => true);

    await failureOf(createApi({ onUnauthorized }).get('/orders'));

    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('should reject with the error that it throws', async () => {
    fetchMock.mockImplementation(async () => unauthorized());
    const failure = new Error('No connection');

    await expect(createApi({ onUnauthorized: () => Promise.reject(failure) }).get('/orders')).rejects.toBe(failure);
  });
});

// The default adapter of a browser. The XHR of happy-dom does not use the global `fetch`.
describe('XHR adapter', () => {
  type Answer = (request: Request) => Promise<Response>;
  const { happyDOM } = window as unknown as { happyDOM: { settings: { fetch: { interceptor: unknown } } } };
  const answer = vi.fn<Answer>();

  function createXhrApi(options?: IAxiosProblemDetailsOptions): AxiosInstance {
    const api = axios.create({ baseURL: window.location.origin, adapter: 'xhr' });
    addProblemDetails(api, options);
    return api;
  }

  beforeEach(() => {
    answer.mockReset();
    happyDOM.settings.fetch.interceptor = { beforeAsyncRequest: ({ request }: { request: Request }) => answer(request) };
  });

  afterEach(() => {
    happyDOM.settings.fetch.interceptor = null;
  });

  it.each(['json', 'blob'] as const)('should reject with the problem details of a request that asks for %s', async (responseType) => {
    answer.mockImplementation(async () => unauthorized());

    const error = await failureOf(createXhrApi().get('/orders', { responseType }));

    expect(error).toMatchObject({ status: 401, code: 'TOKEN_EXPIRED', detail: 'Expired' });
  });

  it('should reject with a network error when no response arrives, without the request', async () => {
    answer.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await failureOf(createXhrApi().get('/orders'));

    expect(error).toMatchObject({ status: 0, code: NETWORK_ERROR_CODE });
    expect(error.cause).toBeInstanceOf(Error);
    expect(error.cause).not.toHaveProperty('config');
  });

  it('should reject with the reason of the signal when the request is cancelled', async () => {
    answer.mockImplementation(() => new Promise<Response>(() => {}));
    const controller = new AbortController();
    const rejection = expect(createXhrApi().get('/orders', { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(() => expect(answer).toHaveBeenCalled());

    controller.abort();

    await rejection;
  });

  it('should repeat the request after a 401, with the same body', async () => {
    const bodies: string[] = [];
    answer.mockImplementation(async (request) => {
      bodies.push(await request.text());
      return bodies.length === 1 ? unauthorized() : json({ id: '1' });
    });

    const { data } = await createXhrApi({ onUnauthorized: () => true }).post('/orders', { sku: 'A' });

    expect(data).toEqual({ id: '1' });
    expect(bodies).toEqual(['{"sku":"A"}', '{"sku":"A"}']);
  });
});
