---
title: tRPC adapter
owner: JSisques
sources:
  - src/trpc/*.ts
  - src/http/network-error.ts
  - src/http/parse-json.ts
verified: 40b439b
status: current
---

# tRPC adapter

For an application that calls its api with tRPC instead of [`/http`](../http/README.md). `createProblemDetailsClient` creates a tRPC client whose queries and mutations reject with a `ProblemDetailsError`, and repeats a call after a 401. `httpLinkOptions` prepares the options of the HTTP links. The application chooses the links and adds the access token. Its API and an example are in the [README](../../../README.md#trpc).

## Components (C4 level 3)

```mermaid
flowchart TB
    app["Application"]
    subgraph adapter["/trpc"]
        client["createProblemDetailsClient"]
        link["Its first link"]
        read["toProblem"]
        options["httpLinkOptions"]
    end
    next["Links of the application"]
    shared["toNetworkError, parseJson<br/>(files of /http)"]
    ddd["toProblemDetailsErrorFromTRPC,<br/>toProblemDetailsError, withClientHeaders<br/>(ddd-kit)"]
    app -->|"query, mutation, subscription"| client
    client -->|"Operation"| link
    link -->|"Forwards, and forwards again after a 401"| next
    link -->|"Builds the error with"| read
    next -->|"headers and fetch"| options
    read --> ddd
    read --> shared
    options --> ddd
    options --> shared
```

| Component | Responsibility | Code |
|---|---|---|
| `createProblemDetailsClient` | Puts the link of the kit first, and takes the cause out of the `TRPCClientError` | `src/trpc/create-problem-details-client.ts` |
| Its first link | Converts the errors, and repeats a query or a mutation once after a 401 | `src/trpc/create-problem-details-client.ts` |
| `toProblem` | Chooses what each error of the next links becomes | `src/trpc/create-problem-details-client.ts` |
| `httpLinkOptions` | Adds the correlation id, and converts a failure without a response of tRPC | `src/trpc/http-link-options.ts` |
| `withRequest`, `requestOf` | Keep the correlation id of a call in its context, so a repeated call has the same one | `src/trpc/request.ts` |

## A 401 with a batch

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant L as Adapter link
    participant N as Batch link
    participant B as Backend
    App->>L: two calls
    L->>N: forward both
    N->>B: one request, with one correlation id
    B-->>N: one response, with a 401 in each call
    N-->>L: two failures
    L->>App: onUnauthorized(), once for the response
    alt returns true
        L->>N: forward both again
        N->>B: one request, same correlation id, new access token
        B-->>N: any response
        N-->>L: the results
        L-->>App: each result, also if it is another 401
    else returns false or is not set
        L-->>App: both reject with the 401
    else throws
        L-->>App: both reject with that error
    end
```

- A call is repeated once at most. The calls of the batch that did not fail with 401 are not repeated.
- `onUnauthorized` is called once per HTTP response, also when the streamed calls of `httpBatchStreamLink` fail at different times. A call that fails after `onUnauthorized` answered is repeated on its own.
- With `httpLink`, each call has its own response, so each one calls `onUnauthorized`. `refresh` of [`/session`](../session/README.md) makes them share one refresh.
- A call that is cancelled while `onUnauthorized` runs is not repeated. It rejects with the reason of its signal.
- A subscription is never repeated.

## Failures

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant L as Adapter
    participant B as Backend
    App->>B: call, through the adapter
    alt the signal cancelled it
        L-->>App: rejects with the reason of the signal
    else an error of tRPC
        B-->>L: an error
        L-->>App: rejects with its ProblemDetailsError
    else a response that is not of tRPC
        B-->>L: HTML or another JSON
        L-->>App: rejects with the same error as /http
    else no complete response
        L-->>App: rejects with NETWORK_ERROR, status 0
    else any other error
        L-->>App: rejects with the same error
    end
```

- The status is the `httpStatus` of the error, because a batch has one status for several calls.
- The last three cases need `httpLinkOptions`.
- A subscription gives its errors to `onError`. While it reconnects, `onConnectionStateChange` gets a `ProblemDetailsError`, and an error that is not from the server is `NETWORK_ERROR`.

## Known limits

| Limit | Why |
|---|---|
| `useQuery(...).error` has the type `TRPCClientErrorLike` | `@trpc/tanstack-react-query` declares it. The value is a `ProblemDetailsError` ([ADR-0021](../../decisions/0021-trpc-gets-a-client-not-a-link.md)) |
| An error inside a value that is still streaming stays a `TRPCClientError` | It does not go through the link. It happens with a nested async iterable or promise of `httpBatchStreamLink` |
| With `httpBatchStreamLink`, a 200 that is neither of tRPC nor HTML can reject with another error | The stream is not read before tRPC does, so only the `Content-Type` of HTML is recognised |
| A cancelled call of a batch can still resolve | tRPC aborts the request only when all the calls of the batch are cancelled |
| No correlation id with `httpSubscriptionLink` and `wsLink` | They do not take `httpLinkOptions` |
| The previous page can be of another tenant | The key of tRPC ends with the input, so [`usePaginatedQuery`](../query/README.md#keep-the-previous-page) keeps the page when only the input changes |
| `code` is `UNKNOWN_ERROR` | The backend does not use `trpcErrorFormatter` of ddd-kit |
| `@trpc/client` 11.22.1 or later | The peer range in `package.json` |
| No `idempotency-key` | The module does not add it |
| React Native | Not tested there ([README](../../../README.md#react-native)) |

## Depends on / used by

- Uses: `@trpc/client`, `@trpc/server`, ddd-kit 0.8 or later, and `toNetworkError` and `parseJson`, two files of `src/http/`.
- Used by: the application. [`/session`](../session/README.md) connects through `onUnauthorized`, without importing this module.

## See also

[Error catalog](../../operations/errors.md) · ADRs: [0021](../../decisions/0021-trpc-gets-a-client-not-a-link.md), [0008](../../decisions/0008-how-http-reports-failures-and-repeats-a-401.md)
