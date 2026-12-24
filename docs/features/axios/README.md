---
title: Axios adapter
owner: JSisques
sources:
  - src/axios/*.ts
  - src/http/network-error.ts
  - src/http/parse-json.ts
verified: f2d838a
status: current
---

# Axios adapter

For an application that uses axios instead of [`/http`](../http/README.md). It is one function, `addProblemDetails`, that makes the failed requests of an instance reject with a `ProblemDetailsError`, and can repeat a request after a 401. The application creates the instance and adds its headers. Its API and an example are in the [README](../../../README.md#axios-and-apollo).

## Components (C4 level 3)

```mermaid
flowchart TB
    app["Application"]
    instance["axios instance<br/>(application)"]
    subgraph adapter["/axios"]
        add["addProblemDetails"]
        save["Request interceptor"]
        fail["Response interceptor"]
        read["toProblem, readBody"]
    end
    shared["toNetworkError, parseJson<br/>(files of /http)"]
    ddd["toProblemDetailsError<br/>(ddd-kit)"]
    app -->|"Calls once per instance"| add
    add -->|"Adds"| save
    add -->|"Adds"| fail
    save -->|"Saves a copy of the request"| instance
    instance -->|"Failed request"| fail
    fail -->|"Builds the error with"| read
    read -->|"No response, or a body as text"| shared
    read -->|"Response"| ddd
    fail -->|"Repeats after a 401"| instance
```

| Component | Responsibility | Code |
|---|---|---|
| `addProblemDetails` | Adds the two interceptors to the instance | `src/axios/add-problem-details.ts` |
| Request interceptor | Saves the request as it was before the other request interceptors, with its own copy of the headers, `data` and `params` | `addProblemDetails` |
| Response interceptor | Turns the failure into an error, and repeats the request once after a 401 | `addProblemDetails` |
| `toProblem`, `readBody` | Read the error of a response, also when `responseType` is `blob`, `arraybuffer` or `text` | `src/axios/add-problem-details.ts` |

## A 401

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant X as axios instance
    participant A as Adapter
    participant B as Backend
    App->>X: request
    X->>A: save a copy of the request
    X->>X: request interceptors of the application
    X->>B: send
    B-->>X: 401
    X->>X: response interceptors of the application
    X->>A: the error
    A->>App: onUnauthorized()
    alt returns true
        A->>X: send the saved copy
        X->>X: request interceptors, again
        X->>B: send
        B-->>X: any response
        X->>X: response interceptors, again
        X-->>App: its result, also if it is another 401
    else returns false or is not set
        A-->>App: rejects with the 401
    else throws
        A-->>App: rejects with that error
    end
```

- The repeated request runs the request interceptors once, so they can add the new access token.
- A request is repeated once at most.
- The request of another instance that fails inside an interceptor is not repeated.
- Requests that fail at the same time each call `onUnauthorized`. `refresh` of [`/session`](../session/README.md) makes them share one refresh.

## Failures

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant A as Adapter
    participant B as Backend
    App->>B: request, through axios
    alt error response
        B-->>A: status that axios rejects
        A-->>App: rejects with its ProblemDetailsError
    else no response
        A-->>App: rejects with NETWORK_ERROR, status 0
    else the request is cancelled
        A-->>App: rejects with the reason of the signal
    else an error that is not from axios
        A-->>App: rejects with the same error
    end
```

- A network error has as `cause` a new error with only the code and the message of axios. The error of axios holds the headers and the body of the request, which must not reach the logs.
- Every axios error without a response is a network error. A timeout of axios is one of them.
- A cancelled request without a `signal` rejects with the error of axios.

## Known limits

| Limit | Why |
|---|---|
| Add the interceptors of the application first | A request interceptor added later runs before the copy is saved, so it runs twice on a repeated request. A response interceptor added later receives the `ProblemDetailsError` |
| In `data` and `params`, an interceptor can change in place only plain objects and arrays | Any other value, such as a `FormData`, a `Map` or an instance of a class, is not copied, so the change would be applied twice. Assign a new one instead |
| A successful status never fails | A 200 that is not JSON reaches the application as text |
| GraphQL errors are not read | The body is read as problem details only. An error response of GraphQL becomes `UNKNOWN_ERROR` |
| No `x-correlation-id` or `idempotency-key` | The adapter adds no headers |
| React Native | Not tested there ([README](../../../README.md#react-native)) |

## Depends on / used by

- Uses: `axios`, `toProblemDetailsError` of ddd-kit, and `toNetworkError` and `parseJson`, two files of `src/http/`.
- Used by: the application. [`/session`](../session/README.md) connects through `onUnauthorized`, without importing this module.

## See also

[Error catalog](../../operations/errors.md) · ADRs: [0016](../../decisions/0016-the-kit-ships-adapters-for-axios-and-apollo.md), [0008](../../decisions/0008-how-http-reports-failures-and-repeats-a-401.md)
