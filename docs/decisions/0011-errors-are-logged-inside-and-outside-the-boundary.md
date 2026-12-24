---
title: "ADR-0011: Errors are logged inside and outside the boundary"
owner: JSisques
sources:
  - src/errors/*.ts
  - src/errors/*.tsx
verified: 69ef31c
status: current
---

# ADR-0011: Errors are logged inside and outside the boundary

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

| What | Decision |
|---|---|
| Errors outside the boundary | `createRootErrorHandlers` gives `createRoot` the handlers that log them too |
| Retry with TanStack Query | `ErrorBoundary` takes `onReset`, and the application connects it. `/errors` does not import TanStack Query |
| Errors inside the boundary | Only the boundary logs them. There is no `onCaughtError` |

## Context

A boundary does not see the errors of the components above it, and an application without one would log nothing.

An application that uses `/errors` may not use TanStack Query. `useQueryErrorResetBoundary` gives the function that `onReset` needs.

React calls `onCaughtError` for the errors that a boundary catches, so each one would be logged twice.

## Consequences

- The application has to pass the handlers to `createRoot` and connect `onReset`.
- Defining `onUncaughtError` and `onRecoverableError` replaces the console report of React.
- Errors caught by a boundary that is not the one of the kit are not logged.
