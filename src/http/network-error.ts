import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';

/** The `code` of the error thrown when no response arrived: no connection, DNS, CORS... Its `status` is 0. */
export const NETWORK_ERROR_CODE = 'NETWORK_ERROR';

export function toNetworkError(cause: unknown): ProblemDetailsError {
  const error = new ProblemDetailsError({
    type: 'about:blank',
    title: 'Network error',
    status: 0,
    detail: 'The server could not be reached.',
    code: NETWORK_ERROR_CODE,
  });
  error.cause = cause;
  return error;
}
