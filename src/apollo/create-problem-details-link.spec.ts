import { ApolloClient, ApolloLink, gql, HttpLink, InMemoryCache } from '@apollo/client';
import { SetContextLink } from '@apollo/client/link/context';
import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NETWORK_ERROR_CODE } from '../http/index.js';
import { createProblemDetailsLink, type IProblemDetailsLinkOptions } from './index.js';

const fetchMock = vi.fn<typeof fetch>();
const query = gql`
  query Order($id: ID!) {
    order(id: $id) {
      id
    }
  }
`;
const variables = { id: '1' };
const mutation = gql`
  mutation Pay {
    pay
  }
`;
const json = (body: unknown, status = 200, type = 'application/json') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': type } });
const expired = { errors: [{ message: 'Expired', extensions: { code: 'TOKEN_EXPIRED', status: 401 } }] };

function createClient(options?: IProblemDetailsLinkOptions, getToken = () => 'token'): ApolloClient {
  const token = new SetContextLink(() => ({ headers: { authorization: `Bearer ${getToken()}` } }));
  return new ApolloClient({
    link: ApolloLink.from([createProblemDetailsLink(options), token, new HttpLink({ uri: 'https://api.example.com/graphql' })]),
    cache: new InMemoryCache(),
    defaultOptions: { query: { fetchPolicy: 'no-cache' }, mutate: { fetchPolicy: 'no-cache' } },
  });
}

const authorizationOf = (call: number) => new Headers(fetchMock.mock.calls[call]?.[1]?.headers).get('authorization');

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
  it('should not change a successful result', async () => {
    fetchMock.mockResolvedValue(json({ data: { order: { id: '1' } } }));

    expect((await createClient().query({ query, variables })).data).toEqual({ order: { id: '1' } });
  });

  it.each([
    ['200', 200, 'application/json'],
    ['400', 400, 'application/json'],
    ['400 with the media type of GraphQL', 400, 'application/graphql-response+json'],
  ])('should reject with the error of a query that answers %s', async (_case, status, type) => {
    const errors = [{ message: 'Missing', extensions: { code: 'ORDER_NOT_FOUND', status: 404 } }];
    fetchMock.mockResolvedValue(json({ data: { order: null }, errors }, status, type));

    const error = await failureOf(createClient().query({ query, variables }));

    expect(error).toMatchObject({ status: 404, code: 'ORDER_NOT_FOUND', detail: 'Missing' });
  });

  it('should use the status of the response when the error has none', async () => {
    const errors = [{ message: 'Bad', extensions: { code: 'BAD' } }];
    fetchMock.mockResolvedValue(json({ errors }, 400, 'application/graphql-response+json'));

    expect(await failureOf(createClient().query({ query, variables }))).toMatchObject({ status: 400, code: 'BAD' });
  });

  it('should reject with the field errors of a mutation', async () => {
    const extensions = { code: 'INVALID', status: 422, errors: [{ detail: 'Required', pointer: '#/sku' }] };
    fetchMock.mockResolvedValue(json({ errors: [{ message: 'No', extensions }] }));

    const error = await failureOf(createClient().mutate({ mutation }));

    expect(error.fieldErrors.sku).toEqual(['Required']);
  });

  it.each([502, 200])('should reject with an unknown error when a %i response is not JSON', async (status) => {
    fetchMock.mockResolvedValue(new Response('<html>', { status }));

    expect(await failureOf(createClient().query({ query, variables }))).toMatchObject({ status, code: 'UNKNOWN_ERROR' });
  });

  it('should reject with a network error when no response arrives', async () => {
    const cause = new TypeError('Failed to fetch');
    fetchMock.mockRejectedValue(cause);

    expect(await failureOf(createClient().query({ query, variables }))).toMatchObject({ status: 0, code: NETWORK_ERROR_CODE, cause });
  });

  it('should not change the error of a later link', async () => {
    const failure = new Error('No tenant');
    const failing = new SetContextLink(() => {
      throw failure;
    });
    const client = new ApolloClient({
      link: ApolloLink.from([createProblemDetailsLink(), failing, new HttpLink({ uri: 'https://api.example.com/graphql' })]),
      cache: new InMemoryCache(),
    });

    await expect(client.query({ query, variables, fetchPolicy: 'no-cache' })).rejects.toBe(failure);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('should reject with the reason of the signal when the request is cancelled', async () => {
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new TypeError('aborted')));
        }),
    );
    const controller = new AbortController();
    const request = createClient().query({ query, variables, context: { fetchOptions: { signal: controller.signal } } });
    const rejection = expect(request).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());

    controller.abort();

    await rejection;
  });
});

describe('onUnauthorized', () => {
  it.each([
    ['answers 200 with a 401 error', () => json(expired)],
    ['answers 401', () => json(expired, 401)],
  ])('should repeat once, through the links after it, an operation that %s', async (_case, response) => {
    let token = 'old';
    fetchMock.mockResolvedValueOnce(response()).mockResolvedValueOnce(json({ data: { order: { id: '1' } } }));
    const onUnauthorized = async () => {
      token = 'new';
      return true;
    };

    const { data } = await createClient({ onUnauthorized }, () => token).query({ query, variables });

    expect(data).toEqual({ order: { id: '1' } });
    expect(authorizationOf(0)).toBe('Bearer old');
    expect(authorizationOf(1)).toBe('Bearer new');
    expect(fetchMock.mock.calls[1]?.[1]?.body).toBe(fetchMock.mock.calls[0]?.[1]?.body);
  });

  it('should reject with the 401 when the repeated operation also fails with it', async () => {
    fetchMock.mockImplementation(async () => json(expired));
    const onUnauthorized = vi.fn(() => true);

    const error = await failureOf(createClient({ onUnauthorized }).query({ query, variables }));

    expect(error).toMatchObject({ status: 401, code: 'TOKEN_EXPIRED' });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([['returns false', () => false], ['is not set', undefined]])('should not repeat the operation when it %s', async (_case, onUnauthorized) => {
    fetchMock.mockImplementation(async () => json(expired));

    const error = await failureOf(createClient(onUnauthorized && { onUnauthorized }).query({ query, variables }));

    expect(error.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should not be called for other errors', async () => {
    fetchMock.mockResolvedValue(json({ errors: [{ message: 'No', extensions: { code: 'FORBIDDEN', status: 403 } }] }));
    const onUnauthorized = vi.fn(() => true);

    await failureOf(createClient({ onUnauthorized }).query({ query, variables }));

    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('should reject with the error that it throws', async () => {
    fetchMock.mockImplementation(async () => json(expired));
    const failure = new Error('No connection');

    await expect(createClient({ onUnauthorized: () => Promise.reject(failure) }).query({ query, variables })).rejects.toBe(failure);
  });
});
