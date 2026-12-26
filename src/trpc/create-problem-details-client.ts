import { ProblemDetailsError, toProblemDetailsError, toProblemDetailsErrorFromTRPC } from '@jsisques/ddd-kit/presentation';
import {
  type CreateTRPCClientOptions,
  createTRPCClientProxy,
  type Operation,
  type TRPCClient,
  TRPCClientError,
  type TRPCLink,
  type TRPCRequestOptions,
  TRPCUntypedClient,
} from '@trpc/client';
import type { AnyRouter } from '@trpc/server';
import { observable, type Unsubscribable } from '@trpc/server/observable';
import { toNetworkError } from '../http/network-error.js';
import { requestOf, withRequest } from './request.js';

export interface IProblemDetailsClientOptions<TRouter extends AnyRouter> {
  /** The links of `createTRPCClient`. The options of the ones that use HTTP go through `httpLinkOptions`. */
  readonly links: CreateTRPCClientOptions<TRouter>['links'];
  /**
   * Called when a query or a mutation fails with 401, once for all the calls of a batch. When it returns `true`,
   * for example after refreshing the access token, each call is repeated once. An error thrown here reaches the
   * caller instead of the 401.
   */
  readonly onUnauthorized?: () => boolean | Promise<boolean>;
}

/**
 * Creates a tRPC client whose calls reject with a `ProblemDetailsError`. It is a client and not only a link
 * because tRPC puts any other error of a link inside a `TRPCClientError`.
 */
export function createProblemDetailsClient<TRouter extends AnyRouter>(options: IProblemDetailsClientOptions<TRouter>): TRPCClient<TRouter> {
  const links = [createProblemDetailsLink<TRouter>(options.onUnauthorized), ...options.links];
  return createTRPCClientProxy<TRouter>(new ProblemDetailsClient<TRouter>({ links }));
}

class ProblemDetailsClient<TRouter extends AnyRouter> extends TRPCUntypedClient<TRouter> {
  override query(path: string, input?: unknown, options?: TRPCRequestOptions): Promise<unknown> {
    return super.query(path, input, options).catch(rejectWithCause);
  }

  override mutation(path: string, input?: unknown, options?: TRPCRequestOptions): Promise<unknown> {
    return super.mutation(path, input, options).catch(rejectWithCause);
  }
}

function rejectWithCause(error: unknown): never {
  throw causeOf(error);
}

/** The error that tRPC put inside its own. */
function causeOf(error: unknown): unknown {
  return error instanceof TRPCClientError ? ((error.cause as unknown) ?? error) : error;
}

function createProblemDetailsLink<TRouter extends AnyRouter>(onUnauthorized: (() => boolean | Promise<boolean>) | undefined): TRPCLink<TRouter> {
  /** By response, so the calls of a batch share the answer also when they do not fail at the same time. */
  const renewals = new WeakMap<object, Promise<boolean>>();

  const renew = (error: unknown): Promise<boolean> => {
    const key = responseOf(error) ?? (causeOf(error) as object);
    const renewal = renewals.get(key) ?? Promise.resolve().then(() => onUnauthorized?.() ?? false);
    renewals.set(key, renewal);
    return renewal;
  };

  return () =>
    ({ op: original, next }) =>
      observable((observer) => {
        const op = { ...original, context: withRequest(original.context) };
        // The types of tRPC only let a link fail with its own error.
        const fail = observer.error as (error: unknown) => void;
        let subscription: Unsubscribable | undefined;
        let isClosed = false;

        const send = (isRepeated: boolean): void => {
          subscription = next(op).subscribe({
            next: (envelope) => {
              const { result } = envelope;
              if (result.type !== 'state' || !result.error) return observer.next(envelope);
              observer.next({ ...envelope, result: { ...result, error: toConnectionProblem(result.error, op) as never } });
            },
            complete: () => observer.complete(),
            error: (error) => {
              const problem = toProblem(error, op);
              const isUnauthorized = problem instanceof ProblemDetailsError && problem.status === 401;
              if (!isUnauthorized || isRepeated || op.type === 'subscription') return fail(problem);
              renew(error).then((isRenewed) => {
                if (isClosed) return;
                // A batch with other calls would send this one even if it is cancelled.
                if (op.signal?.aborted) fail(op.signal.reason);
                else if (isRenewed) send(true);
                else fail(problem);
              }, fail);
            },
          });
        };
        send(false);

        return () => {
          isClosed = true;
          subscription?.unsubscribe();
        };
      });
}

function toProblem(error: unknown, operation: Operation): unknown {
  if (operation.signal?.aborted) return operation.signal.reason;
  if (!(error instanceof TRPCClientError)) return error;
  const response = responseOf(error);
  if (error.shape) {
    // The status of a batch is not the one of each of its calls.
    const { httpStatus } = (error.data ?? {}) as { httpStatus?: number };
    return toProblemDetailsErrorFromTRPC({ error: error.shape }, httpStatus ?? response?.status ?? 500);
  }
  const cause = causeOf(error);
  if (cause instanceof ProblemDetailsError) return cause;
  if (response) {
    const problem = toProblemDetailsError(error.meta?.responseJSON, response.status);
    problem.cause = cause;
    return problem;
  }
  // The connection dropped in the middle of a stream. Before the request is sent, the error is of the application.
  if (cause instanceof TypeError && requestOf(operation.context)?.isSent) return toNetworkError(cause);
  return cause;
}

/** While a subscription reconnects, an error that does not come from the server is a lost connection. */
function toConnectionProblem(error: unknown, operation: Operation): unknown {
  const problem = toProblem(error, operation);
  return problem instanceof ProblemDetailsError ? problem : toNetworkError(problem);
}

function responseOf(error: unknown): Response | undefined {
  return error instanceof TRPCClientError ? (error.meta?.response as Response | undefined) : undefined;
}
