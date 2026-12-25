import { ProblemDetailsError, UNKNOWN_ERROR_CODE } from '@jsisques/ddd-kit/presentation';
import type { TFunction } from 'i18next';

/** The `t` of i18next, of any namespace. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the only argument that accepts every namespace
type Translate = TFunction<any, any>;

/**
 * The text of the code or, without one, the generic text. `usedKey` says which one it is.
 * The code comes from the server, so it is a whole key: its `.` or `:` have no meaning, and `t` cannot type it.
 */
function lookUp(t: Translate, code: string): { res: string; usedKey: string | undefined } {
  const options = { ns: 'errors', keyPrefix: '', keySeparator: false, nsSeparator: false, returnDetails: true };
  const translate = t as unknown as (keys: string[], options: object) => { res?: string; usedKey?: string };
  // Before `init`, `t` returns an empty string, without details.
  const { res = '', usedKey } = translate([code, UNKNOWN_ERROR_CODE], options);
  return { res, usedKey };
}

/**
 * The text of an error by its `code`, from the namespace `errors`. Without a text for the code, or for an error
 * that is not a `ProblemDetailsError`, it is the generic text of `UNKNOWN_ERROR`.
 */
export function translateError(t: Translate, error: unknown): string {
  return lookUp(t, error instanceof ProblemDetailsError ? error.code : UNKNOWN_ERROR_CODE).res;
}

// ddd-kit 0.5 does not declare the `code` of an issue.
function translateIssue(t: Translate, { code, detail }: { code?: string; detail: string }): string {
  if (!code) return detail;
  // The detail is not the default value of `t`, which would interpolate it.
  const { res, usedKey } = lookUp(t, code);
  return usedKey === code ? res : detail;
}

/**
 * Translates the problems of a `ProblemDetailsError` by their `code`, to show them in a form with
 * `setServerErrors`. A problem without a text keeps the one of the server. Any other error is returned as it is.
 */
export function translateIssues(t: Translate, error: unknown): unknown {
  if (!(error instanceof ProblemDetailsError)) return error;
  const { type, title, status, detail, instance, code, issues } = error;
  return new ProblemDetailsError({
    type,
    title,
    status,
    detail,
    instance,
    code,
    issues: issues.map((issue) => ({ ...issue, detail: translateIssue(t, issue) })),
  });
}
