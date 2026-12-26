---
title: "ADR-0002: Hooks and use cases, with TanStack Query and zustand"
owner: JSisques
sources:
  - src/*/index.ts
verified: 69ef31c
status: current
---

# ADR-0002: Hooks and use cases, with TanStack Query and zustand

- **Status:** Accepted. [ADR-0019](0019-hooks-call-the-api-without-use-cases.md) replaces the use cases and ports between the hook and the api. The owner of each kind of state does not change
- **Date:** 2026-12-23

## Decision

A component calls a hook, the hook runs a use case, and the use case uses a port. The kit does not bring the command and query buses of ddd-kit to the browser.

| State | Owner |
|---|---|
| Data of the server | TanStack Query, never copied to a store |
| Shared client state | zustand |
| Filters, sorts and page of a list | The URL |
| Forms | react-hook-form |
| Ports and use cases | A React context |

The kit does not wrap zustand. It uses it only where a module ships a store, such as `/session`.

## Context

On the server, a bus gives one place for transactions, logs and metrics. In the browser, TanStack Query already handles cache, loading states, retries and cancellation, so a bus would add a layer without a use.

The in-memory buses are also exported from `@jsisques/ddd-kit/infrastructure`, which imports `node:async_hooks`, a module that browsers do not have.

## Consequences

- The kit is not symmetrical with `nestjs-kit`, which does use the buses.
- `RequestState` of ddd-kit is not used for data that TanStack Query loads, because the library has its own states.
