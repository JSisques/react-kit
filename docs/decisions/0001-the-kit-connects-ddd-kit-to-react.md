---
title: "ADR-0001: The kit connects ddd-kit to React"
owner: JSisques
sources:
  - src/*/index.ts
verified: 69ef31c
status: current
---

# ADR-0001: The kit connects ddd-kit to React

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

| What | Decision |
|---|---|
| Purpose | The kit ships the React code that applications repeat: hooks, providers and the adapters of client libraries |
| Relation to ddd-kit | It complements [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit), mainly its `presentation` layer. Contracts and framework-free logic stay there; this kit does not define them again |
| Direction | `react-kit` depends on `ddd-kit`, never the other way round |
| Not in the kit | UI components and anything that knows about one product |
| Origin | It replaces [`sisques-labs/react-kit`](https://github.com/sisques-labs/react-kit) |

## Context

[ADR-0009 of ddd-kit](https://github.com/JSisques/ddd-kit/blob/main/docs/decisions/0009-presentation-ships-errors-pagination-and-request-state.md) leaves the connection to React to each application, so every one would write the same code. [`nestjs-kit`](https://github.com/JSisques/nestjs-kit) already solves this for the backend.

The old kit, `@sisques-labs/react-kit` 1.0.0, also ships UI components, Next.js code and axios and Apollo clients, and does not use ddd-kit. `gardenia-web`, the application it was extracted from, never adopted it.

## Consequences

- When a module needs a contract that ddd-kit lacks, the contract is added to ddd-kit first. `/list-state` waits for [ddd-kit#449](https://github.com/JSisques/ddd-kit/issues/449).
- A change in ddd-kit can force a release of this kit.
- Whoever uses the UI or Next.js parts of the old kit finds no replacement here.
