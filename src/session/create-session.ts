import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import type { QueryClient } from '@tanstack/react-query';
import { createStore, type StoreApi } from 'zustand/vanilla';

export interface ISessionTokens {
  readonly accessToken: string;
}

/**
 * The requests that the application implements. They must reject with a `ProblemDetailsError`, as `/http` does,
 * and use a client without `onUnauthorized`, or their own 401 would wait for itself. They need a time limit: each
 * one waits for the one before.
 */
export interface ISessionPort<TCredentials> {
  signIn(credentials: TCredentials): Promise<ISessionTokens>;
  /** Asks for a new access token. The browser sends the refresh token in its cookie. In React Native, the port reads it from the secure storage. */
  refresh(): Promise<ISessionTokens>;
  /** Makes the server revoke the refresh token and delete its cookie. In React Native, the port also deletes it from the secure storage. The access token is already gone. */
  signOut(): Promise<void>;
}

export type SessionState =
  | { readonly status: 'restoring'; readonly accessToken: null }
  | { readonly status: 'signed-in'; readonly accessToken: string }
  | { readonly status: 'signed-out'; readonly accessToken: null };

export interface ISessionOptions<TCredentials> {
  readonly port: ISessionPort<TCredentials>;
  /** Emptied when the session closes. */
  readonly queryClient: Pick<QueryClient, 'clear'>;
}

export interface ISession<TCredentials> {
  /** Read it with `useStore` of zustand in a component, and with `getState` outside. */
  readonly store: Pick<StoreApi<SessionState>, 'getState' | 'getInitialState' | 'subscribe'>;
  /**
   * Opens a session and ends the previous one, also in the other tabs. If this tab has a session, it closes
   * before the request, so it stays closed when the sign in fails.
   */
  readonly signIn: (credentials: TCredentials) => Promise<void>;
  /**
   * Gets a new access token: call it when the application starts, and pass it to `onUnauthorized` of `/http`.
   * Calls at the same time share one request. Returns `false` when there is no session, or when the server
   * rejects the refresh with a 4xx, which closes it. Any other failure rejects and changes nothing.
   */
  readonly refresh: () => Promise<boolean>;
  /** Closes the session in every tab at once, and then tells the server. Rejects when the server fails: its cookie may still work. */
  readonly signOut: () => Promise<void>;
}

/** Shared by the tabs of an origin, as the lock and as the channel. */
const NAME = '@jsisques/react-kit/session';

const SIGNED_OUT: SessionState = { status: 'signed-out', accessToken: null };

/** Creates the session of the application. Call it once, outside any component. */
export function createSession<TCredentials>({ port, queryClient }: ISessionOptions<TCredentials>): ISession<TCredentials> {
  const store = createStore<SessionState>(() => ({ status: 'restoring', accessToken: null }));
  // React Native has no tabs, nor this class.
  const channel = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel(NAME);
  const oneAtATime = createQueue();
  let refreshing: Promise<boolean> | undefined;
  /** Changes when the session closes, so a refresh that started before does not open it again. */
  let generation = 0;

  const open = ({ accessToken }: ISessionTokens) => store.setState({ status: 'signed-in', accessToken });

  const closeHere = () => {
    // Without a session there is nothing to close, and emptying the cache would cancel the queries of the sign in page.
    if (store.getState().status === 'signed-out') return;
    generation += 1;
    refreshing = undefined;
    store.setState(SIGNED_OUT);
    queryClient.clear();
  };

  const closeEverywhere = () => {
    closeHere();
    channel?.postMessage('closed');
  };

  if (channel) channel.onmessage = closeHere;

  async function runRefresh(): Promise<boolean> {
    const started = generation;
    try {
      return await oneAtATime(async () => {
        if (generation !== started) return false;
        try {
          const tokens = await port.refresh();
          if (generation !== started) return false;
          open(tokens);
          return true;
        } catch (error) {
          if (generation !== started) return false;
          if (!isRejection(error)) throw error;
          closeEverywhere();
          return false;
        }
      });
    } finally {
      if (generation === started) refreshing = undefined;
    }
  }

  return {
    store,
    signIn: (credentials) =>
      oneAtATime(async () => {
        // Before the request, so React has time to remove the screens of the previous user.
        if (store.getState().status === 'signed-in') closeHere();
        const tokens = await port.signIn(credentials);
        closeEverywhere();
        // Also when there was no session to close: a mutation of the previous user may have written after it closed.
        queryClient.clear();
        open(tokens);
      }),
    refresh: async () => {
      if (store.getState().status === 'signed-out') return false;
      refreshing ??= runRefresh();
      return refreshing;
    },
    signOut: () => {
      closeEverywhere();
      return oneAtATime(async () => {
        try {
          await port.signOut();
        } finally {
          // A sign in that was already waiting for the server may have opened a session, with the cookie just revoked.
          closeEverywhere();
        }
      });
    },
  };
}

/**
 * Every request that changes the refresh token waits for the one before, in any tab. Without it, two tabs could
 * send the same refresh token, and a server that rotates it would take the second one as stolen.
 */
function createQueue() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(request: () => Promise<T>): Promise<T> => {
    // Web Locks do not exist in React Native, in the DOM of the test runners, nor in a page without HTTPS. There
    // only the requests of this session wait for each other.
    const locks = navigator.locks as LockManager | null | undefined;
    if (locks) return locks.request(NAME, request);
    const result = last.then(request);
    last = result.catch(() => undefined);
    return result;
  };
}

/** The server answered that the refresh token is not valid. No response (status 0) or a 5xx says nothing about it. */
function isRejection(error: unknown): boolean {
  return error instanceof ProblemDetailsError && error.status >= 400 && error.status < 500;
}
