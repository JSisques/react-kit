---
title: "ADR-0010: How /query retries, invalidates and types errors"
owner: JSisques
sources:
  - src/query/*.ts
verified: f359cc9
status: current
---

# ADR-0010: How /query retries, invalidates and types errors

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

| What | Decision |
|---|---|
| Retries | A query is repeated up to three times when no response arrives or the server answers 5xx. No 4xx is repeated, not even 408 or 429 |
| Invalidation | A mutation declares its keys in `meta.invalidates`, and the client invalidates them when it succeeds. A query whose request was already on its way is invalidated again when it answers |
| Type of the error | `/query` registers `ProblemDetailsError` as the default error of TanStack Query |
| Previous page | `usePaginatedQuery` keeps it only while everything in the key before the last element stays the same |

## Context

`Retry-After` says when to repeat a 429, but `ProblemDetailsError` does not carry it. Repeating without it can make the problem worse.

Without a declaration, each mutation repeats the same `onSuccess`, and forgetting it leaves old data on the screen.

A request that is on its way read the server before the change. TanStack Query replaces it only when a component uses the query and it has data. Otherwise its answer marks the query as valid again. Cancelling it would reject the callers of `fetchQuery`, and would leave without data the queries that invalidating does not ask again, such as those with `staleTime: 'static'`.

The `keepPreviousData` of TanStack Query keeps the page for any change of key, so it would show the data of one tenant to another.

## Consequences

- Honoring `Retry-After` needs a change in ddd-kit first ([ADR-0001](0001-the-kit-connects-ddd-kit-to-react.md)).
- `meta.invalidates` does not know the result of the mutation. Keys that depend on it are invalidated in `onSuccess`.
- A list that loads for the first time during a mutation can show the old answer for a moment, until the second one arrives.
- If an `onSuccess` or `onSettled` throws, TanStack Query counts the mutation as failed and nothing is invalidated, even though the server saved the change.
- The type of the error is a convention: a bug inside a `queryFn` is also typed as `ProblemDetailsError`.
- Importing `/query` changes the default types of TanStack Query in the whole application, which cannot register others.
