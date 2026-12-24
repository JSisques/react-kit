import { ServerError, ServerParseError } from '@apollo/client/errors';
import { ApolloLink } from '@apollo/client/link';
import { ProblemDetailsError, toProblemDetailsErrorFromGraphQL } from '@jsisques/ddd-kit/presentation';
import { catchError, from, map, type Observable, switchMap } from 'rxjs';
import { toNetworkError } from '../http/network-error.js';
import { parseJson } from '../http/parse-json.js';

export interface IProblemDetailsLinkOptions {
  /**
   * Called when an operation fails with 401. When it returns `true`, for example after refreshing the access
   * token, the operation is repeated once. An error thrown here reaches the caller instead of the 401.
   */
  readonly onUnauthorized?: () => boolean | Promise<boolean>;
}

/**
 * Creates the link that makes every operation fail with a `ProblemDetailsError`. Any error in the response
 * fails, even with partial data. A `TypeError` without a response is a network error, and the other errors of
 * the links after it pass unchanged. It goes before the link that adds the access token, so a repeated operation
 * reads the new one.
 */
export function createProblemDetailsLink(options: IProblemDetailsLinkOptions = {}): ApolloLink {
  return new ApolloLink((operation, forward) => {
    const attempt = (): Observable<ApolloLink.Result> =>
      forward(operation).pipe(
        map((result) => {
          if (!result.errors?.length) return result;
          const { response } = operation.getContext() as { response?: Response };
          throw toProblemDetailsErrorFromGraphQL(result, response?.status ?? 200);
        }),
        catchError((error: unknown) => {
          throw toProblem(error, operation);
        }),
      );

    return attempt().pipe(
      catchError((error: unknown) => {
        if (!(error instanceof ProblemDetailsError) || error.status !== 401) throw error;
        return from(Promise.resolve(options.onUnauthorized?.())).pipe(
          switchMap((isRenewed) => {
            if (!isRenewed) throw error;
            return attempt();
          }),
        );
      }),
    );
  });
}

function toProblem(error: unknown, operation: ApolloLink.Operation): unknown {
  if (error instanceof ProblemDetailsError) return error;
  if (ServerError.is(error) || ServerParseError.is(error)) {
    return toProblemDetailsErrorFromGraphQL(parseJson(error.bodyText), error.statusCode);
  }
  const { fetchOptions } = operation.getContext() as { fetchOptions?: RequestInit };
  if (fetchOptions?.signal?.aborted) return fetchOptions.signal.reason;
  // `fetch` rejects with a `TypeError` when there is no response. Any other error comes from a link.
  return error instanceof TypeError ? toNetworkError(error) : error;
}
