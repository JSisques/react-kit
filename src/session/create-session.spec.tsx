import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { QueryClient, QueryClientProvider, QueryObserver, useQuery } from '@tanstack/react-query';
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from 'zustand';
import { createHttpClient } from '../http/index.js';
import { createSession, type ISessionPort } from './index.js';

interface ICredentials {
  readonly email: string;
}

const problem = (status: number) => new ProblemDetailsError({ type: 'about:blank', code: 'ERROR', title: 'Error', status, detail: 'Error' });
const signedIn = (accessToken: string) => ({ status: 'signed-in', accessToken });
const signedOut = { status: 'signed-out', accessToken: null };
const restoring = { status: 'restoring', accessToken: null };

/** A lock manager that runs the callbacks of each name one at a time, as the browser does between tabs. */
function fakeLocks() {
  const tails = new Map<string, Promise<unknown>>();
  return {
    request: <T,>(name: string, callback: () => Promise<T>): Promise<T> => {
      const result = (tails.get(name) ?? Promise.resolve()).then(callback);
      tails.set(
        name,
        result.catch(() => undefined),
      );
      return result;
    },
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** Two sessions of the same page talk as two tabs do: a `BroadcastChannel` reaches every other one. */
function openTab() {
  const port = {
    signIn: vi.fn<ISessionPort<ICredentials>['signIn']>().mockResolvedValue({ accessToken: 'signed-in' }),
    refresh: vi.fn<ISessionPort<ICredentials>['refresh']>().mockResolvedValue({ accessToken: 'refreshed' }),
    signOut: vi.fn<ISessionPort<ICredentials>['signOut']>().mockResolvedValue(undefined),
  };
  const queryClient = new QueryClient();
  const session = createSession({ port, queryClient });
  return { port, queryClient, session, state: () => session.store.getState() };
}

beforeEach(() => {
  vi.stubGlobal('navigator', { locks: fakeLocks() });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('restore', () => {
  it('should be restoring until the first refresh answers', async () => {
    const { session, state } = openTab();
    expect(state()).toEqual(restoring);

    expect(await session.refresh()).toBe(true);

    expect(state()).toEqual(signedIn('refreshed'));
  });

  it('should be signed out when the server rejects the refresh', async () => {
    const { port, session, state } = openTab();
    port.refresh.mockRejectedValue(problem(401));

    expect(await session.refresh()).toBe(false);

    expect(state()).toEqual(signedOut);
  });

  it.each([0, 503])('should stay restoring after a status %i, so the application can try again', async (status) => {
    const { port, session, state } = openTab();
    const error = problem(status);
    port.refresh.mockRejectedValueOnce(error);

    await expect(session.refresh()).rejects.toBe(error);
    expect(state()).toEqual(restoring);

    expect(await session.refresh()).toBe(true);
    expect(state()).toEqual(signedIn('refreshed'));
  });

  it('should render the component that reads the store', async () => {
    const { session } = openTab();
    const { result } = renderHook(() => useStore(session.store, (state) => state.status));
    expect(result.current).toBe('restoring');

    await act(() => session.refresh());

    expect(result.current).toBe('signed-in');
  });
});

describe('refresh', () => {
  it('should refresh once for several 401s and repeat each request once', async () => {
    const { port, session } = openTab();
    await session.signIn({ email: 'a@example.com' });
    const fetchMock = vi.fn<typeof fetch>(async (_url, init) => {
      const isRefreshed = new Headers(init?.headers).get('authorization') === 'Bearer refreshed';
      return new Response(JSON.stringify(isRefreshed ? {} : { code: 'EXPIRED', title: 'Expired', status: 401, detail: '' }), {
        status: isRefreshed ? 200 : 401,
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const api = createHttpClient({
      baseUrl: '',
      headers: () => ({ Authorization: `Bearer ${session.store.getState().accessToken}` }),
      onUnauthorized: session.refresh,
    });

    await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);

    expect(port.refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('should close the session and empty the query cache when the server rejects it', async () => {
    const { port, queryClient, session, state } = openTab();
    await session.signIn({ email: 'a@example.com' });
    queryClient.setQueryData(['orders'], ['private']);
    port.refresh.mockRejectedValue(problem(403));

    expect(await session.refresh()).toBe(false);

    expect(state()).toEqual(signedOut);
    expect(queryClient.getQueryData(['orders'])).toBeUndefined();
  });

  it('should keep the session when the failure is temporary', async () => {
    const { port, queryClient, session, state } = openTab();
    await session.signIn({ email: 'a@example.com' });
    queryClient.setQueryData(['orders'], ['private']);
    port.refresh.mockRejectedValue(problem(0));

    await expect(session.refresh()).rejects.toMatchObject({ status: 0 });

    expect(state()).toEqual(signedIn('signed-in'));
    expect(queryClient.getQueryData(['orders'])).toEqual(['private']);
  });

  it('should not call the server when signed out', async () => {
    const { port, session } = openTab();
    await session.signOut();

    expect(await session.refresh()).toBe(false);

    expect(port.refresh).not.toHaveBeenCalled();
  });

  it.each(['resolve', 'reject'] as const)('should ignore a refresh that answers after the session closes (%s)', async (outcome) => {
    const { port, session, state } = openTab();
    const answer = deferred<{ accessToken: string }>();
    port.refresh.mockReturnValueOnce(answer.promise);
    const refreshing = session.refresh();
    await vi.waitFor(() => expect(port.refresh).toHaveBeenCalled());

    const signingOut = session.signOut();
    const signingIn = session.signIn({ email: 'b@example.com' });
    if (outcome === 'resolve') answer.resolve({ accessToken: 'late' });
    else answer.reject(problem(401));

    expect(await refreshing).toBe(false);
    expect(state()).toEqual(signedOut);
    await Promise.all([signingOut, signingIn]);
    expect(state()).toEqual(signedIn('signed-in'));
    expect(await session.refresh()).toBe(true);
  });
});

describe('signIn', () => {
  it('should pass the credentials and open the session', async () => {
    const { port, session, state } = openTab();

    await session.signIn({ email: 'a@example.com' });

    expect(port.signIn).toHaveBeenCalledWith({ email: 'a@example.com' });
    expect(state()).toEqual(signedIn('signed-in'));
  });

  it('should reject and change nothing when it fails', async () => {
    const { port, session, state } = openTab();
    await session.signOut();
    const error = problem(401);
    port.signIn.mockRejectedValue(error);

    await expect(session.signIn({ email: 'a@example.com' })).rejects.toBe(error);

    expect(state()).toEqual(signedOut);
  });

  it('should close only this tab when it fails over an open session', async () => {
    const [tab, other] = [openTab(), openTab()];
    await tab.session.refresh();
    await other.session.refresh();
    tab.queryClient.setQueryData(['orders'], ['private']);
    tab.port.signIn.mockRejectedValue(problem(401));

    await expect(tab.session.signIn({ email: 'b@example.com' })).rejects.toMatchObject({ status: 401 });

    expect(tab.state()).toEqual(signedOut);
    expect(tab.queryClient.getQueryData(['orders'])).toBeUndefined();
    expect(other.state()).toEqual(signedIn('refreshed'));
  });

  it('should end the previous session here and in the other tabs', async () => {
    const [tab, other] = [openTab(), openTab()];
    await tab.session.refresh();
    await other.session.refresh();
    tab.queryClient.setQueryData(['orders'], ['private']);

    await tab.session.signIn({ email: 'b@example.com' });

    expect(tab.queryClient.getQueryData(['orders'])).toBeUndefined();
    await vi.waitFor(() => expect(other.state()).toEqual(signedOut));
    expect(tab.state()).toEqual(signedIn('signed-in'));
  });

  it('should not leave the data of the previous user on the screen', async () => {
    const { port, queryClient, session, state } = openTab();
    await session.refresh();
    function Home() {
      const { data } = useQuery({ queryKey: ['me'], queryFn: async () => `data of ${state().accessToken}` });
      return <p>{data}</p>;
    }
    function App() {
      return useStore(session.store, ({ status }) => status) === 'signed-in' ? <Home /> : null;
    }
    render(
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>,
    );
    await screen.findByText('data of refreshed');
    const answer = deferred<{ accessToken: string }>();
    port.signIn.mockReturnValue(answer.promise);

    let signingIn: Promise<void> | undefined;
    await act(async () => {
      signingIn = session.signIn({ email: 'b@example.com' });
      await vi.waitFor(() => expect(port.signIn).toHaveBeenCalled());
    });
    await act(async () => {
      answer.resolve({ accessToken: 'bob' });
      await signingIn;
    });

    await screen.findByText('data of bob');
  });

  it('should drop what a late mutation of the previous user wrote after the session closed', async () => {
    const { queryClient, session } = openTab();
    await session.refresh();
    await session.signOut();
    queryClient.setQueryData(['orders'], ['private']);

    await session.signIn({ email: 'b@example.com' });

    expect(queryClient.getQueryData(['orders'])).toBeUndefined();
  });
});

describe('signOut', () => {
  it.each(['the same tab', 'another tab'])('should win over a sign in that is waiting, from %s', async (where) => {
    const [tab, other] = [openTab(), openTab()];
    const answer = deferred<{ accessToken: string }>();
    tab.port.signIn.mockReturnValue(answer.promise);
    const signingIn = tab.session.signIn({ email: 'a@example.com' });
    await vi.waitFor(() => expect(tab.port.signIn).toHaveBeenCalled());

    const signingOut = (where === 'the same tab' ? tab : other).session.signOut();
    await vi.waitFor(() => expect(tab.state()).toEqual(signedOut));
    answer.resolve({ accessToken: 'late' });
    await Promise.all([signingIn, signingOut]);

    await vi.waitFor(() => expect(tab.state()).toEqual(signedOut));
  });

  it('should empty the query cache and drop the queries that are still loading', async () => {
    const { port, queryClient, session, state } = openTab();
    await session.refresh();
    queryClient.setQueryData(['orders'], ['private']);
    const answer = deferred<string>();
    const unsubscribe = new QueryObserver(queryClient, { queryKey: ['late'], queryFn: () => answer.promise }).subscribe(() => undefined);

    await session.signOut();
    answer.resolve('private');
    await answer.promise;

    expect(state()).toEqual(signedOut);
    expect(port.signOut).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
    unsubscribe();
  });

  it('should not cancel the queries of the sign in page when the server answers', async () => {
    const { port, queryClient, session } = openTab();
    await session.refresh();
    const answer = deferred<void>();
    port.signOut.mockReturnValue(answer.promise);

    const signingOut = session.signOut();
    queryClient.setQueryData(['public'], 'plans');
    answer.resolve();
    await signingOut;

    expect(queryClient.getQueryData(['public'])).toBe('plans');
  });

  it('should close the session here and reject when the server does not answer', async () => {
    const { port, session, state } = openTab();
    await session.refresh();
    port.signOut.mockRejectedValue(problem(0));

    await expect(session.signOut()).rejects.toMatchObject({ status: 0 });

    expect(state()).toEqual(signedOut);
  });
});

describe('several tabs', () => {
  it('should refresh one at a time', async () => {
    const [tab, other] = [openTab(), openTab()];
    const answer = deferred<{ accessToken: string }>();
    tab.port.refresh.mockReturnValue(answer.promise);

    const both = [tab.session.refresh(), other.session.refresh()];
    await vi.waitFor(() => expect(tab.port.refresh).toHaveBeenCalled());
    expect(other.port.refresh).not.toHaveBeenCalled();

    answer.resolve({ accessToken: 'first' });
    expect(await Promise.all(both)).toEqual([true, true]);
    expect(other.port.refresh).toHaveBeenCalledTimes(1);
  });

  it('should close the session and empty the cache in every tab', async () => {
    const [tab, other] = [openTab(), openTab()];
    await tab.session.refresh();
    await other.session.refresh();
    other.queryClient.setQueryData(['orders'], ['private']);

    await tab.session.signOut();

    await vi.waitFor(() => expect(other.state()).toEqual(signedOut));
    expect(other.queryClient.getQueryData(['orders'])).toBeUndefined();
    expect(other.port.signOut).not.toHaveBeenCalled();
  });

  it('should work where Web Locks do not exist', async () => {
    vi.stubGlobal('navigator', {});
    const { session, state } = openTab();

    await session.refresh();

    expect(state()).toEqual(signedIn('refreshed'));
  });

  it('should still send the requests of one session one at a time without Web Locks', async () => {
    vi.stubGlobal('navigator', {});
    const { port, session, state } = openTab();
    const answer = deferred<{ accessToken: string }>();
    port.refresh.mockReturnValue(answer.promise);
    const refreshing = session.refresh();
    await vi.waitFor(() => expect(port.refresh).toHaveBeenCalled());

    const signingOut = session.signOut();
    await Promise.resolve();
    expect(port.signOut).not.toHaveBeenCalled();

    answer.reject(problem(0));
    expect(await refreshing).toBe(false);
    await signingOut;
    expect(port.signOut).toHaveBeenCalledTimes(1);
    expect(state()).toEqual(signedOut);
  });

  it('should send the next request after one fails without Web Locks', async () => {
    vi.stubGlobal('navigator', {});
    const { port, session, state } = openTab();
    port.signIn.mockRejectedValueOnce(problem(0));

    const failed = session.signIn({ email: 'a@example.com' });
    const next = session.signIn({ email: 'b@example.com' });

    await expect(failed).rejects.toMatchObject({ status: 0 });
    await next;
    expect(state()).toEqual(signedIn('signed-in'));
  });

  it('should work where BroadcastChannel does not exist', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const { session, state } = openTab();

    await session.refresh();
    await session.signOut();

    expect(state()).toEqual(signedOut);
  });
});

it('should not write the token to a storage, the console or the other tabs', async () => {
  const consoles = (['log', 'info', 'debug', 'warn', 'error'] as const).map((level) => vi.spyOn(console, level));
  const post = vi.spyOn(BroadcastChannel.prototype, 'postMessage');
  const { port, session } = openTab();

  await session.refresh();
  await session.signIn({ email: 'a@example.com' });
  port.refresh.mockRejectedValue(problem(401));
  await session.refresh();

  expect(localStorage).toHaveLength(0);
  expect(sessionStorage).toHaveLength(0);
  for (const spy of consoles) expect(spy).not.toHaveBeenCalled();
  expect(post).toHaveBeenCalled();
  expect(JSON.stringify(post.mock.calls)).not.toMatch(/refreshed|signed-in/);
});
