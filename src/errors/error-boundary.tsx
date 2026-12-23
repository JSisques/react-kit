import type { ILogger } from '@jsisques/ddd-kit/application';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { logError } from './log-error.js';

export interface IErrorFallbackProps {
  /** What was thrown. It is not always an `Error`. */
  readonly error: unknown;
  /** Calls `onReset` and renders the children again. */
  readonly retry: () => void;
}

export interface IErrorBoundaryProps {
  readonly logger: ILogger;
  readonly fallback: (props: IErrorFallbackProps) => ReactNode;
  /** Runs on retry, before the children render again. */
  readonly onReset?: () => void;
  readonly children?: ReactNode;
}

interface IErrorBoundaryState {
  /** A flag of its own, because `null` and `undefined` can be thrown too. */
  readonly hasError: boolean;
  readonly error: unknown;
}

const NO_ERROR: IErrorBoundaryState = { hasError: false, error: undefined };

/**
 * Shows the fallback when a component below it fails to render, and writes the error to the logger. React
 * boundaries do not catch the errors of event handlers or of promises.
 */
export class ErrorBoundary extends Component<IErrorBoundaryProps, IErrorBoundaryState> {
  override state = NO_ERROR;

  static getDerivedStateFromError(error: unknown): IErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: unknown, { componentStack }: ErrorInfo): void {
    logError(this.props.logger, 'error', 'A render error was caught by the error boundary', error, componentStack);
  }

  private readonly retry = (): void => {
    this.props.onReset?.();
    this.setState(NO_ERROR);
  };

  override render(): ReactNode {
    const { hasError, error } = this.state;
    return hasError ? this.props.fallback({ error, retry: this.retry }) : this.props.children;
  }
}
