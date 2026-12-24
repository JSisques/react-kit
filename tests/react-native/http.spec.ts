import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHttpClient, NETWORK_ERROR_CODE } from '../../src/http/index.js';

interface INativeRequest {
  readonly id: number;
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly data: { readonly string?: string };
  readonly withCredentials: boolean;
}

interface INativeResponse {
  readonly status?: number;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
}

const handle = vi.fn<(request: INativeRequest) => Promise<INativeResponse>>();
const abort = vi.fn<(id: number) => void>();
const client = createHttpClient({ baseUrl: 'https://api.example.com' });

beforeEach(() => {
  vi.stubGlobal('handleNativeRequest', handle);
  vi.stubGlobal('handleNativeAbort', abort);
});

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('should run with the web APIs of React Native and without a DOM', () => {
  expect(navigator.product).toBe('ReactNative');
  expect(fetch).toHaveProperty('polyfill', true);
  expect(typeof document).toBe('undefined');
  expect(typeof BroadcastChannel).toBe('undefined');
});

describe('/http', () => {
  it('should send the body and return the one of the response', async () => {
    handle.mockResolvedValue({ body: '{"id":"1"}' });

    expect(await client.patch('/orders/1', { body: { sku: 'ñ' } })).toEqual({ id: '1' });

    expect(handle).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        method: 'PATCH',
        url: 'https://api.example.com/orders/1',
        headers: expect.objectContaining({ 'content-type': 'application/json', 'x-correlation-id': expect.stringMatching(/^[\da-f-]{36}$/) }),
        data: expect.objectContaining({ string: '{"sku":"ñ"}' }),
      }),
    );
  });

  it('should return undefined when the response has no body', async () => {
    handle.mockResolvedValue({ status: 204 });

    expect(await client.delete('/orders/1')).toBeUndefined();
  });

  it('should reject with the problem details of the response', async () => {
    handle.mockResolvedValue({ status: 422, body: '{"code":"INVALID","title":"Bad","status":422,"detail":"No"}' });

    await expect(client.get('/orders')).rejects.toMatchObject({ name: 'ProblemDetailsError', status: 422, code: 'INVALID' });
  });

  it('should reject with a network error when no response arrives', async () => {
    handle.mockRejectedValue(new Error('The Internet connection appears to be offline.'));

    await expect(client.get('/orders')).rejects.toMatchObject({ status: 0, code: NETWORK_ERROR_CODE });
  });

  it('should repeat the request after a 401', async () => {
    handle.mockResolvedValueOnce({ status: 401, body: '{}' }).mockResolvedValueOnce({ body: '{"id":"1"}' });
    const api = createHttpClient({ baseUrl: 'https://api.example.com', onUnauthorized: () => true });

    expect(await api.get('/orders/1')).toEqual({ id: '1' });
  });

  it('should cancel the native request and reject with the reason of the signal', async () => {
    handle.mockReturnValue(new Promise(() => undefined));
    const controller = new AbortController();
    const request = client.get('/orders', { signal: controller.signal });
    await vi.waitFor(() => expect(handle).toHaveBeenCalled());

    controller.abort();

    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    expect(abort).toHaveBeenCalledExactlyOnceWith(handle.mock.calls[0]?.[0].id);
  });

  it('should respect a time limit', async () => {
    handle.mockReturnValue(new Promise(() => undefined));

    await expect(client.get('/orders', { signal: AbortSignal.timeout(1) })).rejects.toMatchObject({ name: 'TimeoutError' });
  });

  it('should leave the cookies out only with omit', async () => {
    handle.mockResolvedValue({ body: '{}' });

    await client.get('/orders');
    await createHttpClient({ baseUrl: 'https://api.example.com', credentials: 'omit' }).get('/orders');

    expect(handle.mock.calls.map(([request]) => request.withCredentials)).toEqual([true, false]);
  });
});
