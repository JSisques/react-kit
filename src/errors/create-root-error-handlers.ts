import type { ILogger } from '@jsisques/ddd-kit/application';
import { logError } from './log-error.js';

/** What React says about the error. Declared here because the kit does not depend on react-dom. */
export interface IRootErrorInfo {
  readonly componentStack?: string | undefined;
}

export interface IRootErrorHandlers {
  readonly onUncaughtError: (error: unknown, errorInfo: IRootErrorInfo) => void;
  readonly onRecoverableError: (error: unknown, errorInfo: IRootErrorInfo) => void;
}

/**
 * Creates the options of `createRoot` that log the errors outside an `ErrorBoundary`. There is no
 * `onCaughtError`, because the boundary already logs what it catches. Defining `onUncaughtError` replaces
 * the report of React on the console, so the logger must write the entry somewhere.
 */
export function createRootErrorHandlers(logger: ILogger): IRootErrorHandlers {
  return {
    onUncaughtError: (error, { componentStack }) => {
      logError(logger, 'error', 'An error was not caught by any error boundary', error, componentStack);
    },
    onRecoverableError: (error, { componentStack }) => {
      logError(logger, 'warn', 'React recovered from an error', error, componentStack);
    },
  };
}
