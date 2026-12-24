---
title: Apollo adapter
owner: JSisques
sources:
  - src/apollo/*.ts
  - src/http/network-error.ts
  - src/http/parse-json.ts
verified: 69ef31c
status: current
---

# Apollo adapter

For an application that uses Apollo Client instead of [`/http`](../http/README.md). It is one function, `createProblemDetailsLink`, that returns a link. With it, failed operations reject with a `ProblemDetailsError`, and an operation can be repeated after a 401. The application creates the client, adds the access token and turns the cache off. Its API and an example are in the [README](../../../README.md#axios-and-apollo).

## Components (C4 level 3)

```mermaid
flowchart TB
    client["ApolloClient<br/>(application)"]
    subgraph adapter["/apollo"]
        link["createProblemDetailsLink"]
        read["toProblem"]
    end
    next["Next links: access token, HttpLink<br/>(application)"]
    shared["toNetworkError, parseJson<br/>(files of /http)"]
    ddd["toProblemDetailsErrorFromGraphQL<br/>(ddd-kit)"]
    client -->|"Operation"| link
    link -->|"Forwards, and forwards again after a 401"| next
    next -->|"Result or error"| link
    link -->|"Builds the error with"| read
    read -->|"No response, or a body as text"| shared
    read -->|"Server response"| ddd
    link -->|"Result with errors"| ddd
```

| Component | Responsibility | Code |
|---|---|---|
| `createProblemDetailsLink` | Fails a result that has errors, and repeats the operation once after a 401 | `src/apollo/create-problem-details-link.ts` |
| `toProblem` | Chooses what each error of the next links becomes | `src/apollo/create-problem-details-link.ts` |

The link goes before the link that adds the access token. The links after it run again on a repeated operation, and the links before it run once.

## A 401

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant L as Adapter link
    participant N as Next links
    participant B as Backend
    App->>L: query or mutate
    L->>N: forward
    N->>B: with the access token
    B-->>N: 401, or an error with status 401
    N-->>L: the failure
    L->>App: onUnauthorized()
    alt returns true
        L->>N: forward the same operation
        N->>B: with the new access token
        B-->>N: any response
        N-->>L: the result
        L-->>App: its result, also if it is another 401
    else returns false or is not set
        L-->>App: rejects with the 401
    else throws
        L-->>App: rejects with that error
    end
```

- An operation is repeated once at most. The whole operation is sent again, also when the first answer had partial data.
- Operations that fail at the same time each call `onUnauthorized`. `refresh` of [`/session`](../session/README.md) makes them share one refresh.

## Failures

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant L as Adapter link
    participant B as Backend
    App->>B: operation, through the link
    alt a result with errors
        B-->>L: any status, with errors
        L-->>App: rejects with the ProblemDetailsError of the first error
    else error response, or a body that is not JSON
        B-->>L: ServerError or ServerParseError
        L-->>App: rejects with a ProblemDetailsError
    else the signal cancels it
        L-->>App: rejects with the reason of the signal
    else a TypeError
        L-->>App: rejects with NETWORK_ERROR, status 0
    else any other error
        L-->>App: rejects with the same error
    end
```

- Any error in the response rejects, even with partial data.
- The status comes from `extensions.status` of the first error when it is from 400 to 599. If not, it is the status of the response, which can be 200.
- A network error keeps the `TypeError` as `cause`.
- The adapter knows that an operation was cancelled only through `context.fetchOptions.signal`.

## Known limits

| Limit | Why |
|---|---|
| Every `TypeError` is a network error | The code does not check if a response arrived. A `TypeError` thrown by a later link also becomes `NETWORK_ERROR` |
| The cache of Apollo stays on unless the application turns it off | The link does not change `fetchPolicy` ([ADR-0016](../../decisions/0016-the-kit-ships-adapters-for-axios-and-apollo.md)) |
| Apollo Client 4 or later | The peer range in `package.json` |
| No `x-correlation-id` or `idempotency-key` | The link adds no headers |
| React Native | Not tested there ([README](../../../README.md#react-native)) |

## Depends on / used by

- Uses: `@apollo/client`, `rxjs`, `toProblemDetailsErrorFromGraphQL` of ddd-kit, and `toNetworkError` and `parseJson`, two files of `src/http/`.
- Used by: the application. [`/session`](../session/README.md) connects through `onUnauthorized`, without importing this module.

## See also

[Error catalog](../../operations/errors.md) · ADRs: [0016](../../decisions/0016-the-kit-ships-adapters-for-axios-and-apollo.md), [0008](../../decisions/0008-how-http-reports-failures-and-repeats-a-401.md)
