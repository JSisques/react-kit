import type { ILogger, LogLevel } from '@jsisques/ddd-kit/application';
import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';

/** Writes the entry of an error of React. Fields without a value are left out. */
export function logError(logger: ILogger, level: LogLevel, message: string, error: unknown, componentStack: string | null | undefined): void {
  logger.log(level, message, {
    error,
    // `JSON.stringify` of an Error gives `{}`, so a logger that writes JSON would lose the message.
    ...(error instanceof Error && { errorMessage: error.message }),
    ...(error instanceof ProblemDetailsError && { code: error.code }),
    ...(componentStack && { componentStack }),
  });
}
