---
title: Error catalog
owner: JSisques
sources:
  - src/**/*.ts
  - src/**/*.tsx
verified: f2d838a
status: current
---

# Error catalog

What each module rejects or throws, and what the application can do.

## Failed requests

`/http`, [`/axios`](../features/axios/README.md), [`/apollo`](../features/apollo/README.md) and [`/trpc`](../features/trpc/README.md) reject with a `ProblemDetailsError`, so `status` and `code` tell the cases apart.

| `code` | `status` | Cause | Repeated by `/query` | Raised in |
|---|---|---|---|---|
| `NETWORK_ERROR` | 0 | No complete response arrived: no connection, DNS or CORS. See `cause` below | Yes | `src/http/network-error.ts:toNetworkError` |
| `UNKNOWN_ERROR` | The one of the response | An error without a readable `code`, such as the HTML page of a proxy | Only on a 5xx | `readRest` and `readGraphQL` of `/http`, `toProblem` of `/axios` and `/apollo`, ddd-kit for `/trpc` |
| `UNKNOWN_ERROR` | 2xx | A successful response that is not JSON (`/http`, `/apollo`), or a GraphQL one without `data` or `errors` (`/http`). In `/trpc`, a successful response that is not of tRPC, without a readable `code` | No | `/http`, `/apollo` and `/trpc` |
| The one of the server | 4xx | The server rejected the request | No, not even 408 or 429 | The same |
| The one of the server | 5xx | The server failed | Yes | The same |
| The one of the server | 2xx | A GraphQL error with a `code` and without its own status, in a successful response | No | `/http` and `/apollo` |

"Yes" means up to three repeats, only for queries and only with the defaults of `createQueryClient`. Mutations are not repeated. `ProblemDetailsError.status` can come from the body, so a GraphQL response with HTTP status 200 can have an error with status 401.

| Client | `cause` of a network error | Other differences |
|---|---|---|
| `/http` | The original error | |
| `/axios` | A new error with only the code and the message of axios | Includes every axios error without a response, such as a timeout. A 200 that is not JSON does not fail |
| `/apollo` | The `TypeError` | Every `TypeError` without a server error counts, also one of a later link |
| `/trpc` | The error of `fetch` | Needs `httpLinkOptions`. Without it, the error of `fetch` reaches the caller |

These cases do not reject with a `ProblemDetailsError`:

| Case | What the request rejects with |
|---|---|
| The `signal` cancels the request | The reason of the signal, an `AbortError` by default. `/apollo` reads the signal of `context.fetchOptions`. A `/trpc` call in a batch can still resolve |
| An axios request is cancelled without a `signal` | The error of axios |
| `headers` or `onUnauthorized` of the application fails | The same error |
| `/axios` gets an error that is not from axios | The same error |
| `/apollo` gets another error from a later link | The same error |
| `/trpc` gets an error that is not from tRPC, the server or the network | The same error |
| `/trpc`, an error inside a value that is still streaming | A `TRPCClientError` |

A `/trpc` backend without `trpcErrorFormatter` of ddd-kit gives `UNKNOWN_ERROR`, with the right status.

## Session

| Call | Failure | Result |
|---|---|---|
| `refresh` | 4xx, 408 and 429 included | Returns `false` and closes the session in every tab. React Native has only one |
| `refresh` | Anything else | Rejects with the error, and the session stays as it was. Call it again to retry |
| `signIn` | Any | Rejects with the error. If this tab had a session, it is already closed |
| `signOut` | Any | Rejects with the error. The session is closed here, but the refresh token may still work |

## Render errors

| Where it fails | Level | Message | Written by |
|---|---|---|---|
| Below an `ErrorBoundary` | `error` | `A render error was caught by the error boundary` | `ErrorBoundary.componentDidCatch` |
| Outside every boundary (browser) | `error` | `An error was not caught by any error boundary` | `createRootErrorHandlers` |
| React recovers on its own (browser) | `warn` | `React recovered from an error` | `createRootErrorHandlers` |

## Errors of use

| Message | Cause | Fix |
|---|---|---|
| `The dependencies of "<name>" are missing. Render its provider above the component that uses them.` | The hook of `createComposition` runs outside its provider | Render the provider above the component |

## What the user sees

The kit renders no text. The `detail` of an error is the text of the server, or a text in English for `NETWORK_ERROR` and `UNKNOWN_ERROR`. [`/i18n`](../features/i18n/README.md) gives a text for the user by `code`.
