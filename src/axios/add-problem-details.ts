import { type ProblemDetailsError, toProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { type AxiosError, AxiosHeaders, type AxiosInstance, type InternalAxiosRequestConfig, isAxiosError, isCancel } from 'axios';
import { toNetworkError } from '../http/network-error.js';
import { parseJson } from '../http/parse-json.js';

export interface IAxiosProblemDetailsOptions {
  /**
   * Called when a request fails with 401. When it returns `true`, for example after refreshing the access
   * token, the request is repeated once. An error thrown here reaches the caller instead of the 401.
   */
  readonly onUnauthorized?: () => boolean | Promise<boolean>;
}

/** axios keeps the unknown keys of a config, so these survive until the request fails. */
interface IMarkedConfig extends InternalAxiosRequestConfig {
  isRepeated?: boolean;
  /** The request before the request interceptors of the application and before axios serialised its body. */
  originalConfig?: InternalAxiosRequestConfig;
}

/**
 * Makes every request of an axios instance reject with a `ProblemDetailsError` when it fails. Call it after
 * adding the request and response interceptors of the application. A repeated request starts again from the
 * original one, so the request interceptors run on it once; the response interceptors run again. A `FormData`
 * or a `URLSearchParams` is not copied: an interceptor that needs to change it assigns a new one.
 */
export function addProblemDetails(instance: AxiosInstance, options: IAxiosProblemDetailsOptions = {}): void {
  // axios runs the request interceptors from the last one added, so this one sees the request before the others.
  instance.interceptors.request.use((config: IMarkedConfig) => {
    if (!config.isRepeated) {
      // Copied because the interceptors change them.
      const original: IMarkedConfig = {
        ...config,
        headers: new AxiosHeaders(config.headers),
        data: copy(config.data),
        params: copy(config.params),
      };
      // A config that is sent again by hand still has the copy of its first time.
      delete original.originalConfig;
      config.originalConfig = original;
    }
    return config;
  });

  instance.interceptors.response.use(undefined, async (error: unknown) => {
    if (!isAxiosError(error)) throw error;
    const config: IMarkedConfig | undefined = error.config;
    if (isCancel(error)) throw (config?.signal as AbortSignal | undefined)?.reason ?? error;

    const problem = await toProblem(error);
    // A repeated request has no `originalConfig`, and neither has the request of another instance.
    const original = config?.originalConfig;
    if (problem.status !== 401 || !original || !(await options.onUnauthorized?.())) throw problem;
    const repeated: IMarkedConfig = { ...original, isRepeated: true };
    return instance.request(repeated);
  });
}

/** Copies plain objects and arrays, at any depth. Any other value, such as a `FormData` or a `Date`, is the same one. */
function copy(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copy);
  if (typeof value !== 'object' || value === null) return value;
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]));
}

async function toProblem(error: AxiosError): Promise<ProblemDetailsError> {
  if (error.response) return toProblemDetailsError(await readBody(error.response.data, error.config), error.response.status);
  // Not the error of axios: it holds the headers and the body of the request, which would end up in the logs.
  return toNetworkError(new Error([error.code, error.message].filter(Boolean).join(': ')));
}

/** axios does not parse the body of these response types, not even when the request fails. */
async function readBody(data: unknown, config: InternalAxiosRequestConfig | undefined): Promise<unknown> {
  if (!['blob', 'arraybuffer', 'text'].includes(config?.responseType ?? '')) return data;
  return parseJson(await new Response(data as BodyInit).text());
}
