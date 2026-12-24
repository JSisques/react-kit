import { type ProblemDetailsError, toProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig, isAxiosError, isCancel } from 'axios';
import { toNetworkError } from '../http/network-error.js';

export interface IAxiosProblemDetailsOptions {
  /**
   * Called when a request fails with 401. When it returns `true`, for example after refreshing the access
   * token, the request is repeated once. An error thrown here reaches the caller instead of the 401.
   */
  readonly onUnauthorized?: () => boolean | Promise<boolean>;
}

/** axios keeps the unknown keys of a config, so the mark survives until the repeated request fails. */
interface IMarkedConfig extends InternalAxiosRequestConfig {
  isRepeated?: boolean;
}

/**
 * Makes every request of an axios instance reject with a `ProblemDetailsError` when it fails. Call it after
 * adding the response interceptors of the application: a repeated request goes through all of them, and then
 * through the ones added later again.
 */
export function addProblemDetails(instance: AxiosInstance, options: IAxiosProblemDetailsOptions = {}): void {
  instance.interceptors.response.use(undefined, async (error: unknown) => {
    if (!isAxiosError(error)) throw error;
    const config: IMarkedConfig | undefined = error.config;
    if (isCancel(error)) throw (config?.signal as AbortSignal | undefined)?.reason ?? error;

    const problem = toProblem(error);
    if (problem.status !== 401 || !config || config.isRepeated || !(await options.onUnauthorized?.())) throw problem;
    const repeated: IMarkedConfig = { ...config, isRepeated: true };
    return instance.request(repeated);
  });
}

function toProblem(error: AxiosError): ProblemDetailsError {
  if (error.response) return toProblemDetailsError(error.response.data, error.response.status);
  // Not the error of axios: it holds the headers and the body of the request, which would end up in the logs.
  return toNetworkError(new Error([error.code, error.message].filter(Boolean).join(': ')));
}
