import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { QueryClient, QueryClientProvider, useQuery, useQueryErrorResetBoundary } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ReactNode, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary, type IErrorFallbackProps } from './index.js';

const logger = { log: vi.fn() };

function Fallback({ retry }: IErrorFallbackProps) {
  return (
    <button type="button" onClick={retry}>
      again
    </button>
  );
}

const fallback = (props: IErrorFallbackProps) => <Fallback {...props} />;

function Throw({ error }: { error: unknown }): ReactNode {
  throw error;
}

beforeEach(() => {
  // React also reports a caught error on the console.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  logger.log.mockReset();
});

describe('ErrorBoundary', () => {
  it.each([
    ['', ({ children }: { children: ReactNode }) => children],
    [' under StrictMode', StrictMode],
  ])('should show the fallback and log a render error once%s', (_, wrapper) => {
    const error = new Error('boom');

    render(
      <ErrorBoundary logger={logger} fallback={fallback}>
        <Throw error={error} />
      </ErrorBoundary>,
      { wrapper },
    );

    expect(screen.getByRole('button').textContent).toBe('again');
    expect(logger.log).toHaveBeenCalledExactlyOnceWith('error', 'A render error was caught by the error boundary', {
      error,
      errorMessage: 'boom',
      componentStack: expect.stringContaining('Throw'),
    });
  });

  it('should log the code of a ProblemDetailsError', () => {
    const error = new ProblemDetailsError({ type: 'about:blank', title: 'Error', status: 404, detail: 'No order', code: 'ORDER_NOT_FOUND' });

    render(
      <ErrorBoundary logger={logger} fallback={fallback}>
        <Throw error={error} />
      </ErrorBoundary>,
    );

    expect(logger.log.mock.calls[0]?.[2]).toHaveProperty('code', 'ORDER_NOT_FOUND');
  });

  it('should not log a code for a normal error', () => {
    render(
      <ErrorBoundary logger={logger} fallback={fallback}>
        <Throw error={Object.assign(new Error('boom'), { code: 'ENOENT' })} />
      </ErrorBoundary>,
    );

    expect(logger.log.mock.calls[0]?.[2]).not.toHaveProperty('code');
  });

  it('should render the children again on retry', () => {
    let broken = true;
    function Flaky() {
      if (broken) throw new Error('boom');
      return <p>content</p>;
    }
    render(
      <ErrorBoundary logger={logger} fallback={fallback}>
        <Flaky />
      </ErrorBoundary>,
    );

    broken = false;
    fireEvent.click(screen.getByRole('button'));

    expect(screen.getByRole('paragraph').textContent).toBe('content');
  });

  it('should call onReset before the children render again', () => {
    let broken = true;
    const calls: string[] = [];
    function Flaky() {
      if (broken) throw new Error('boom');
      calls.push('render');
      return <p>content</p>;
    }
    const onReset = () => {
      broken = false;
      calls.push('reset');
    };
    render(
      <ErrorBoundary logger={logger} onReset={onReset} fallback={fallback}>
        <Flaky />
      </ErrorBoundary>,
    );

    fireEvent.click(screen.getByRole('button'));

    expect(calls).toEqual(['reset', 'render']);
  });

  it('should let a query of TanStack Query run again on retry', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const queryFn = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue('content');
    function Content() {
      const { data } = useQuery({ queryKey: ['any'], queryFn, throwOnError: true });
      return <p>{String(data)}</p>;
    }
    function Screen() {
      const { reset } = useQueryErrorResetBoundary();
      return (
        <ErrorBoundary logger={logger} onReset={reset} fallback={fallback}>
          <Content />
        </ErrorBoundary>
      );
    }
    render(
      <QueryClientProvider client={client}>
        <Screen />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button'));

    expect(await screen.findByText('content')).toBeDefined();
    expect(queryFn).toHaveBeenCalledTimes(2);
  });

  it('should show the fallback for a thrown null', () => {
    render(
      <ErrorBoundary logger={logger} fallback={fallback}>
        <Throw error={null} />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('button').textContent).toBe('again');
  });
});
