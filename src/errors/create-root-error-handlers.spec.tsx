import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRootErrorHandlers, ErrorBoundary } from './index.js';

const logger = { log: vi.fn() };
const error = new Error('boom');

function Broken(): ReactNode {
  throw error;
}

afterEach(() => {
  vi.restoreAllMocks();
  logger.log.mockReset();
});

// Without `act`, which would throw the uncaught error again instead of leaving it to the root.
async function renderInRoot(node: ReactNode) {
  const root = createRoot(document.createElement('div'), createRootErrorHandlers(logger));
  root.render(node);
  await vi.waitFor(() => expect(logger.log).toHaveBeenCalled());
  root.unmount();
}

describe('createRootErrorHandlers', () => {
  it('should log once an error that no boundary catches', async () => {
    await renderInRoot(<Broken />);

    expect(logger.log).toHaveBeenCalledExactlyOnceWith('error', 'An error was not caught by any error boundary', {
      error,
      errorMessage: 'boom',
      componentStack: expect.stringContaining('Broken'),
    });
  });

  it('should not log twice an error that the boundary catches', async () => {
    // The kit leaves `onCaughtError` to React, which reports on the console.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await renderInRoot(
      <ErrorBoundary logger={logger} fallback={() => null}>
        <Broken />
      </ErrorBoundary>,
    );

    expect(logger.log).toHaveBeenCalledTimes(1);
  });

  it('should log a recoverable error as a warning', () => {
    createRootErrorHandlers(logger).onRecoverableError(error, {});

    expect(logger.log).toHaveBeenCalledExactlyOnceWith('warn', 'React recovered from an error', { error, errorMessage: 'boom' });
  });
});
