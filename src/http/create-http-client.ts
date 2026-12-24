import {
  type IClientHeadersOptions,
  ProblemDetailsError,
  toProblemDetailsError,
  toProblemDetailsErrorFromGraphQL,
  withClientHeaders,
} from '@jsisques/ddd-kit/presentation';
import { toNetworkError } from './network-error.js';

export interface IHttpClientOptions {
  /** Goes before every path, without a trailing slash. Empty when the API shares the origin of the page. */
  readonly baseUrl: string;
  /** The path of the GraphQL endpoint. `/graphql` by default. */
  readonly graphqlPath?: `/${string}`;
  /** Headers to add to each request, such as the access token. Called again when a request is repeated. */
  readonly headers?: () => Readonly<Record<string, string>> | Promise<Readonly<Record<string, string>>>;
  /**
   * Whether the browser sends and stores cookies, as in `fetch`: `same-origin` by default. A client that needs
   * them on another origin sets `include`, and the server has to allow it with CORS.
   */
  readonly credentials?: RequestCredentials;
  /**
   * Called when a request fails with 401. When it returns `true`, for example after refreshing the access
   * token, the request is repeated once. An error thrown here reaches the caller instead of the 401.
   */
  readonly onUnauthorized?: () => boolean | Promise<boolean>;
}

export interface IHttpRequestOptions extends IClientHeadersOptions {
  /** Cancels the request, which then rejects with the reason of the signal and not with a `ProblemDetailsError`. */
  readonly signal?: AbortSignal;
}

export interface IHttpBodyRequestOptions extends IHttpRequestOptions {
  /** Sent as JSON. */
  readonly body?: unknown;
}

export interface IGraphQLRequestOptions extends IHttpRequestOptions {
  readonly variables?: Readonly<Record<string, unknown>>;
}

/**
 * Every method rejects with a `ProblemDetailsError` when the request fails. The type of the response is
 * trusted, not validated. A REST response without a body, such as a 204, is `undefined`.
 */
export interface IHttpClient {
  get<T>(path: `/${string}`, options?: IHttpRequestOptions): Promise<T>;
  post<T>(path: `/${string}`, options?: IHttpBodyRequestOptions): Promise<T>;
  put<T>(path: `/${string}`, options?: IHttpBodyRequestOptions): Promise<T>;
  patch<T>(path: `/${string}`, options?: IHttpBodyRequestOptions): Promise<T>;
  delete<T>(path: `/${string}`, options?: IHttpBodyRequestOptions): Promise<T>;
  /** Runs a query or a mutation and returns its `data`. Any error in the response rejects, even with partial data. */
  graphql<T>(document: string, options?: IGraphQLRequestOptions): Promise<T>;
}

interface IRequest {
  readonly method: string;
  readonly path: `/${string}`;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  /** Returns the result of the response, or throws a `ProblemDetailsError`. */
  readonly read: (response: Response, text: string) => unknown;
}

const GRAPHQL_ACCEPT = 'application/graphql-response+json, application/json;q=0.9';

/** Creates the client of an API, for REST and GraphQL. */
export function createHttpClient(clientOptions: IHttpClientOptions): IHttpClient {
  async function send<T>(request: IRequest, options: IHttpRequestOptions): Promise<T> {
    const { signal } = options;
    const body = request.body === undefined ? null : JSON.stringify(request.body);
    // Built once, so a repeated request keeps its correlation id.
    const ownHeaders = withClientHeaders(
      { ...request.headers, ...(body === null ? {} : { 'Content-Type': 'application/json' }) },
      options,
    );

    const attempt = async (): Promise<T> => {
      const headers = new Headers(await clientOptions.headers?.());
      for (const [name, value] of Object.entries(ownHeaders)) headers.set(name, value);

      let response: Response;
      let text: string;
      try {
        response = await fetch(`${clientOptions.baseUrl}${request.path}`, {
          method: request.method,
          headers,
          body,
          credentials: clientOptions.credentials ?? 'same-origin',
          signal: signal ?? null,
        });
        text = await response.text();
      } catch (error) {
        signal?.throwIfAborted();
        throw toNetworkError(error);
      }
      return request.read(response, text) as T;
    };

    try {
      return await attempt();
    } catch (error) {
      const isUnauthorized = error instanceof ProblemDetailsError && error.status === 401;
      if (!isUnauthorized || !(await clientOptions.onUnauthorized?.())) throw error;
      return attempt();
    }
  }

  const rest =
    (method: string) =>
    <T>(path: `/${string}`, options: IHttpBodyRequestOptions = {}): Promise<T> =>
      send<T>({ method, path, body: options.body, read: readRest }, options);

  return {
    get: rest('GET'),
    post: rest('POST'),
    put: rest('PUT'),
    patch: rest('PATCH'),
    delete: rest('DELETE'),
    graphql: (document, options = {}) =>
      send(
        {
          method: 'POST',
          path: clientOptions.graphqlPath ?? '/graphql',
          body: { query: document, variables: options.variables },
          headers: { Accept: GRAPHQL_ACCEPT },
          read: readGraphQL,
        },
        options,
      ),
  };
}

function readRest(response: Response, text: string): unknown {
  const body = parseJson(text);
  if (response.ok && (body !== undefined || text === '')) return body;
  throw toProblemDetailsError(body, response.status);
}

function readGraphQL(response: Response, text: string): unknown {
  const body = parseJson(text) as { data?: unknown; errors?: unknown } | null | undefined;
  const hasErrors = Array.isArray(body?.errors) && body.errors.length > 0;
  if (response.ok && !hasErrors && body?.data) return body.data;
  throw toProblemDetailsErrorFromGraphQL(body, response.status);
}

/** `undefined` when the text is not JSON, such as the HTML page of a proxy. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
