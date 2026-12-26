/**
 * What the links of the kit know about one call. The object is the same when the call is repeated, and when
 * another link copies the context.
 */
export interface IRequest {
  correlationId?: string;
  /** Whether the headers were ready, so a later failure is not of the application. */
  isSent?: boolean;
}

const KEY = 'reactKitRequest';

/** Adds a new request to the context of an operation. */
export function withRequest(context: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const request: IRequest = {};
  return { ...context, [KEY]: request };
}

/** `undefined` when the client was not created with the kit. */
export function requestOf(context: Readonly<Record<string, unknown>>): IRequest | undefined {
  return context[KEY] as IRequest | undefined;
}
