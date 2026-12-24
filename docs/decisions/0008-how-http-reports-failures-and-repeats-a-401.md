---
title: "ADR-0008: How /http reports failures and repeats a 401"
owner: JSisques
sources:
  - src/http/*.ts
verified: 69ef31c
status: current
---

# ADR-0008: How /http reports failures and repeats a 401

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

| Case | Decision |
|---|---|
| No response arrives | `ProblemDetailsError` with `status` 0, `code` `NETWORK_ERROR` and the original error in `cause` |
| The request is cancelled | It rejects with the reason of the `AbortSignal`, never with a `ProblemDetailsError` |
| Type of a response | The application passes it. The client does not validate the body |
| A 401 | The client calls `onUnauthorized`. If it returns `true`, the request is repeated once, with new application headers and the same correlation id and idempotency key |

## Context

With one error type, `/query` can type its errors as `ProblemDetailsError` without a cast.

GraphQL can answer 200 with a 401 inside `errors`. The client already reads that body, while a wrapper of `fetch` in `/session` would have to read it a second time.

## Consequences

- `status` 0 is not an HTTP status. Code that compares statuses has to count on it.
- A response that does not match its type fails later, where it is used. An optional Standard Schema can be added without breaking the API.
- `onUnauthorized` also runs for the 401 of a sign in or a refresh, so those requests need a client without it.
- `/session` is the one that joins several 401s in one refresh.
