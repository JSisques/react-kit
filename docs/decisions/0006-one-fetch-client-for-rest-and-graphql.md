---
title: "ADR-0006: One fetch client for REST and GraphQL"
owner: JSisques
sources:
  - src/http/*.ts
verified: 69ef31c
status: current
---

# ADR-0006: One fetch client for REST and GraphQL

- **Status:** Accepted. [ADR-0016](0016-the-kit-ships-adapters-for-axios-and-apollo.md) replaces the last consequence
- **Date:** 2026-12-23

## Decision

`/http` is one client built on `fetch` for both REST and GraphQL. It turns every failed response into the `ProblemDetailsError` of ddd-kit. The kit does not use axios or Apollo.

## Context

ddd-kit already reads the errors of both protocols, with `toProblemDetailsError` and `toProblemDetailsErrorFromGraphQL`.

`gardenia-web` uses axios for REST and Apollo for GraphQL. Apollo runs there with `network-only`, so its cache is skipped and TanStack Query is the one that works. That leaves two clients with the same authentication code, and a cache that nobody uses.

## Consequences

- TanStack Query is the only cache. There is no normalized cache as in Apollo: a mutation invalidates the queries it affects.
- GraphQL subscriptions are not covered.
- An application that keeps axios or Apollo writes its own adapter.
