import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { QueryClient } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { createSession, type ISessionPort } from '../../src/session/index.js';

interface ITokens {
  readonly accessToken: string;
  readonly refreshToken: string;
}

/** A session whose port keeps the refresh token in the secure storage of the device, as the README shows. */
function openApp(stored: string | null = null) {
  const storage = { token: stored };
  const server = {
    signIn: vi.fn(async (): Promise<ITokens> => ({ accessToken: 'access-1', refreshToken: 'refresh-1' })),
    refresh: vi.fn<(refreshToken: string | null) => Promise<ITokens>>().mockResolvedValue({ accessToken: 'access-2', refreshToken: 'refresh-2' }),
    signOut: vi.fn<(refreshToken: string | null) => Promise<void>>().mockResolvedValue(undefined),
  };
  const save = async ({ accessToken, refreshToken }: ITokens) => {
    storage.token = refreshToken;
    return { accessToken };
  };
  const port: ISessionPort<void> = {
    signIn: async () => save(await server.signIn()),
    refresh: async () => save(await server.refresh(storage.token)),
    signOut: async () => {
      const { token } = storage;
      storage.token = null;
      await server.signOut(token);
    },
  };
  const session = createSession({ port, queryClient: new QueryClient() });
  return { storage, server, session, state: () => session.store.getState() };
}

it('should sign in and out', async () => {
  const { storage, server, session, state } = openApp();

  await session.signIn();
  expect(state()).toEqual({ status: 'signed-in', accessToken: 'access-1' });
  expect(storage.token).toBe('refresh-1');

  await session.signOut();
  expect(state()).toEqual({ status: 'signed-out', accessToken: null });
  expect(storage.token).toBeNull();
  expect(server.signOut).toHaveBeenCalledExactlyOnceWith('refresh-1');
});

it('should restore the session with the stored token', async () => {
  const { server, session, state } = openApp('refresh-1');

  expect(await session.refresh()).toBe(true);

  expect(server.refresh).toHaveBeenCalledExactlyOnceWith('refresh-1');
  expect(state()).toEqual({ status: 'signed-in', accessToken: 'access-2' });
});

it('should be signed out when the server rejects a refresh without a token', async () => {
  const { server, session, state } = openApp();
  server.refresh.mockRejectedValue(new ProblemDetailsError({ type: 'about:blank', code: 'ERROR', title: 'Error', status: 401, detail: '' }));

  expect(await session.refresh()).toBe(false);

  expect(state()).toEqual({ status: 'signed-out', accessToken: null });
});

it('should not leave a token stored when the user signs out during a refresh', async () => {
  const { storage, server, session, state } = openApp('refresh-1');
  let answer!: (tokens: ITokens) => void;
  server.refresh.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  const refreshing = session.refresh();
  await vi.waitFor(() => expect(server.refresh).toHaveBeenCalled());

  const signingOut = session.signOut();
  answer({ accessToken: 'access-2', refreshToken: 'refresh-2' });
  await Promise.all([refreshing, signingOut]);

  expect(state()).toEqual({ status: 'signed-out', accessToken: null });
  expect(storage.token).toBeNull();
  expect(server.signOut).toHaveBeenCalledExactlyOnceWith('refresh-2');
});
