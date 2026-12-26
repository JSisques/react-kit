---
title: "ADR-0019: Hooks call the api without use cases"
owner: JSisques
sources: # none: this decision is about the code of the application
verified: 6f738ca
status: current
---

# ADR-0019: Hooks call the api without use cases

- **Status:** Accepted
- **Date:** 2026-12-26

## Decision

A component calls a hook, and the hook calls the api through a function of its context. This replaces the part of [ADR-0002](0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md) that put a use case and a port between them.

| Piece | What it does |
|---|---|
| Hook | Connects the function to TanStack Query, and holds the logic of the screen |
| Function of the api | Receives the client and the data, and sends one request |
| `/composition` | Gives the hooks the client and the logger |

The owner of each kind of state does not change. The `port` of `/session` does not change either: it is a contract of the kit, not a layer of the application.

## Context

In the first application that followed ADR-0002 ([scaffold#77](https://github.com/JSisques/scaffold/issues/77)), the use cases only forwarded the call. The business rules live in the api, so a frontend no longer has the layers of DDD ([eslint-config#102](https://github.com/JSisques/eslint-config/issues/102)).

A use case only when there is logic was also considered. The logic of a screen fits in a hook, and a second way to do the same needs a rule to choose.

## Consequences

- A test or a story replaces the client in the provider, not one dependency for each operation.
- The functions of the api depend on the client: changing `/http` for axios or Apollo changes them.
- The command and query buses of ddd-kit have nothing to send in the browser.
- No export of the kit changes.
