---
title: Errors
owner: JSisques
sources:
  - src/errors/*.ts
  - src/errors/*.tsx
verified: 69ef31c
status: current
---

# Errors

Logs the errors of React with the `ILogger` of the application, and shows a fallback in place of the part that failed. Its API and an example are in the [README](../../../README.md#errors).

## Components (C4 level 3)

```mermaid
flowchart TB
    react["React"]
    subgraph errors["/errors"]
        boundary["ErrorBoundary"]
        handlers["createRootErrorHandlers"]
        log["logError"]
    end
    fallback["Fallback<br/>(application)"]
    logger["ILogger<br/>(application)"]
    react -->|"Render error below the boundary"| boundary
    react -->|"Uncaught or recoverable error"| handlers
    boundary -->|"Shows"| fallback
    boundary -->|"Passes the error"| log
    handlers -->|"Passes the error"| log
    log -->|"Writes the entry"| logger
```

| Component | Responsibility | Code |
|---|---|---|
| `ErrorBoundary` | Shows the fallback, logs the error and renders again on `retry` | `src/errors/error-boundary.tsx` |
| `createRootErrorHandlers` | Gives `createRoot` the handlers for what no boundary catches | `src/errors/create-root-error-handlers.ts` |
| `logError` | Builds the entry of the log. It is internal | `src/errors/log-error.ts` |

## Retry

```mermaid
sequenceDiagram
    actor U as User
    participant F as Fallback
    participant B as ErrorBoundary
    participant C as Children
    C-->>B: throws while it renders
    B->>F: show, with error and retry
    B->>B: log the error
    U->>F: retries
    F->>B: retry()
    B->>B: onReset(), if it is set
    B->>C: render again
```

In React Native, only `ErrorBoundary` applies: React Native creates the root itself, so `createRootErrorHandlers` is for the browser ([README](../../../README.md#react-native)).

If the children fail again, the cycle starts over. A query also needs `onReset` to run again: see the [README](../../../README.md#errors).

## Depends on / used by

- Uses: React, and `ILogger` and `ProblemDetailsError` of ddd-kit. It does not import TanStack Query.
- Used by: the application, in `createRoot` and around its screens.

## See also

[Error catalog](../../operations/errors.md), with the messages and levels · ADR: [0011](../../decisions/0011-errors-are-logged-inside-and-outside-the-boundary.md)
