---
title: "ADR-0021: tRPC gets a client, not a link"
owner: JSisques
sources:
  - package.json
  - src/trpc/*.ts
  - src/query/use-paginated-query.ts
verified: 40b439b
status: current
---

# ADR-0021: tRPC gets a client, not a link

- **Status:** Accepted
- **Date:** 2026-12-26

## Decision

`/trpc` has `createProblemDetailsClient<AppRouter>({ links, onUnauthorized })`, which the application uses instead of `createTRPCClient`. Its queries and mutations reject with a `ProblemDetailsError`.

| Case | Decision |
|---|---|
| How the error gets out | The client is a subclass of the public `TRPCUntypedClient` that takes the cause out of the `TRPCClientError` |
| Headers, correlation id and failures without a response of tRPC | `httpLinkOptions`, around the options of the HTTP links |
| A 401 | As in [ADR-0008](0008-how-http-reports-failures-and-repeats-a-401.md), with one call to `onUnauthorized` per HTTP response |
| The error of the server | Read with `toProblemDetailsErrorFromTRPC` of ddd-kit 0.8 |
| TanStack Query | The application uses `@trpc/tanstack-react-query`. The kit does not wrap it |
| Peers | `@trpc/client` and `@trpc/server` ^11.22.1, both optional |

## Context

The issue [#49](https://github.com/JSisques/react-kit/issues/49) proposed a link, as in Apollo. `TRPCUntypedClient` ends every query and mutation with `throw TRPCClientError.from(error)`, so whatever a link rejects with is put inside a `TRPCClientError`.

| Option | Why it was not chosen |
|---|---|
| Only a link | The caller would get a `TRPCClientError` |
| Keep the error of tRPC, and teach the rest of the kit to read `cause` | The types would be exact, but `createQueryClient`, `setServerErrors`, `translateError`, `logError` and every `instanceof ProblemDetailsError` of an application would change |
| A client of its own, as `createHttpClient` | It would repeat what `@trpc/client` already does, batches included |

11.22.1 is the first version where all the tests pass. `@trpc/client` itself requires `@trpc/server`.

## Consequences

- The rule that repeats a 401 is now in four places: `/http`, `/axios`, `/apollo` and `/trpc`. A change in one has to reach the others.
- `/trpc` needs ddd-kit 0.8 or later. The other modules still accept 0.5 or later.
- The backend needs `trpcErrorFormatter` of `@jsisques/ddd-kit/trpc`. Without it the `code` is `UNKNOWN_ERROR`.
- `useQuery(...).error` keeps the declared type `TRPCClientErrorLike`, while the value is a `ProblemDetailsError`. `instanceof` narrows it.
- `usePaginatedQuery` takes the type of the key and of the error of its options, so the options of tRPC fit without a cast.
- An application that uses `createTRPCClient` gets no conversion.
