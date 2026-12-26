import { toProblemDetailsError, withClientHeaders } from '@jsisques/ddd-kit/presentation';
import type { HTTPHeaders, Operation, TRPCFetch } from '@trpc/client';
import { toNetworkError } from '../http/network-error.js';
import { parseJson } from '../http/parse-json.js';
import { type IRequest, requestOf } from './request.js';

/** `httpLink` gives one operation to `headers`, and the links with batches a list. */
interface IHeadersArgument {
  readonly op?: Operation;
  readonly opList?: readonly Operation[];
}

/**
 * Prepares the options of `httpLink`, `httpBatchLink` or `httpBatchStreamLink`. Each request sends its correlation
 * id, and a failure without a response of tRPC becomes the same error as in `createHttpClient`.
 */
export function httpLinkOptions<TOptions extends object>(options: TOptions): TOptions {
  // The three links share the shape of these options, but not a type.
  const { headers, fetch: send = (url, init) => fetch(url, init) } = options as { headers?: unknown; fetch?: TRPCFetch };

  const ownHeaders = async (argument: IHeadersArgument): Promise<HTTPHeaders> => {
    const operations = argument.opList ?? (argument.op ? [argument.op] : []);
    const requests = operations.flatMap(({ context }) => requestOf(context) ?? []);
    for (const request of requests) request.isSent = false;
    const given = (await (typeof headers === 'function' ? headers(argument) : headers)) as HTTPHeaders | undefined;
    const result = addCorrelationId(given ?? {}, requests);
    for (const request of requests) request.isSent = true;
    return result;
  };

  const ownFetch: TRPCFetch = async (url, init) => {
    const orNetworkError = (error: unknown): never => {
      init?.signal?.throwIfAborted();
      throw toNetworkError(error);
    };
    const response = (await send(url, init).catch(orNetworkError)) as Response;
    const json = async (): Promise<unknown> => {
      const body = parseJson(await response.text().catch(orNetworkError));
      if (!isTRPCBody(body)) throw toProblemDetailsError(body, response.status);
      return body;
    };
    // `httpBatchStreamLink` does not read a 200 with `json`, so a page of a proxy has to fail here.
    if (response.headers.get('content-type')?.startsWith('text/html')) await json();
    // tRPC loses the status of a response that its `json` cannot read.
    return Object.assign(response, { json });
  };

  return { ...options, headers: ownHeaders, fetch: ownFetch };
}

function addCorrelationId(headers: HTTPHeaders, requests: readonly IRequest[]): HTTPHeaders {
  // A repeated call already has one. A batch is one request, so its calls share it.
  const correlationId = requests.find((request) => request.correlationId)?.correlationId;
  const own = new Headers(withClientHeaders({}, correlationId === undefined ? {} : { correlationId }));
  for (const request of requests) request.correlationId = own.get('x-correlation-id') ?? '';

  const entries = Symbol.iterator in headers ? [...(headers as Iterable<[string, string]>)] : Object.entries(headers);
  // In lower case, so the header of the kit replaces the one of the application.
  return { ...Object.fromEntries(entries.map(([name, value]) => [name.toLowerCase(), value])), ...Object.fromEntries(own) };
}

/** Whether the body is one response of tRPC, or a batch of them. */
function isTRPCBody(body: unknown): boolean {
  if (typeof body !== 'object' || body === null) return false;
  return Array.isArray(body) || 'result' in body || ('error' in body && typeof body.error === 'object');
}
