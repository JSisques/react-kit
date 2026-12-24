---
title: HTTP client — flows
owner: JSisques
sources:
  - src/http/create-http-client.ts
  - src/http/network-error.ts
  - src/http/parse-json.ts
verified: 69ef31c
status: current
---

# Flows

## A request

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant H as HTTP client
    participant B as Backend
    App->>H: get, post, graphql...
    H->>H: create the correlation id
    H->>App: headers()
    App-->>H: application headers
    H->>B: fetch
    alt successful response
        B-->>H: 2xx
        H-->>App: the data, or undefined without a body
    else error response
        B-->>H: 4xx, 5xx, or 200 with GraphQL errors
        H-->>App: rejects with its ProblemDetailsError
    else no response
        H-->>App: rejects with NETWORK_ERROR, status 0
    else the signal cancels it
        H-->>App: rejects with the reason of the signal
    end
```

- If the application returns a header that the client also sets, the one of the client wins.
- A connection that drops while the body is read is also a `NETWORK_ERROR`.
- GraphQL rejects with any error in the response, even with partial data.

## A 401

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant H as HTTP client
    participant B as Backend
    H->>B: request
    B-->>H: 401
    H->>App: onUnauthorized()
    alt returns true
        H->>App: headers(), again
        H->>B: the same request, with the new headers
        B-->>H: any response
        H-->>App: its result, also if it is another 401
    else returns false or is not set
        H-->>App: rejects with the 401
    else throws
        H-->>App: rejects with that error
    end
```

The repeated request keeps its correlation id and its idempotency key. The 401 can also come inside a GraphQL response with status 200.

A request repeats only once, and only after a 401. Repeating after a network error or a 5xx is the work of [`/query`](../query/README.md). The client sets no time limit: the application passes a `signal`.
