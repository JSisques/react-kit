---
title: "ADR-0016: The kit ships adapters for axios and Apollo"
owner: JSisques
sources:
  - package.json
  - src/axios/*.ts
  - src/apollo/*.ts
verified: 69ef31c
status: current
---

# ADR-0016: The kit ships adapters for axios and Apollo

- **Status:** Accepted
- **Date:** 2026-12-24

## Decision

`/http` stays the client that the kit recommends. For the applications that use axios or Apollo, the kit ships one adapter for each. This replaces the consequence of [ADR-0006](0006-one-fetch-client-for-rest-and-graphql.md) that left them to the application.

| Case | Decision |
|---|---|
| Where they go | `/axios` and `/apollo`, so each library is an optional peer ([ADR-0003](0003-one-package-with-a-subpath-per-module.md)) |
| What they do | Turn failures into `ProblemDetailsError`, and repeat a request once after a 401 if `onUnauthorized` returns `true`, as in [ADR-0008](0008-how-http-reports-failures-and-repeats-a-401.md) |
| What stays in the application | Creating the client, and adding the access token and any other header |
| The cache of Apollo | The application turns it off with `fetchPolicy: 'no-cache'`. The kit documents it and does not enforce it |

## Context

The kit sets how new projects are built, and some of them will use axios or Apollo. Without `onUnauthorized`, each of them would write again the part that connects its client to `/session`.

Apollo Client 4 gives the error of a link to the caller unchanged. Version 3 wraps it in an `ApolloError`, so it is not supported.

## Consequences

- The rule that repeats a 401 is in three places: `/http`, `/axios` and `/apollo`. A change in one has to reach the others.
- In axios, a repeated request starts again from the original one: the request interceptors run on it once, and the response interceptors run again. Those of the application, of both kinds, are added before the adapter.
- The axios adapter repeats only requests of its own instance, not the one of another instance that fails inside an interceptor.
- In Apollo, only a `TypeError` without a response, which is how `fetch` fails, is a network error. Other errors of a link reach the caller unchanged.
- An axios network error has as its `cause` an error with only the message and the code. The original one holds the headers and the body of the request, such as the access token or a password, and it would reach the logs.
- The kit does not stop an application from using the cache of Apollo next to the one of TanStack Query.
