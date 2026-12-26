---
title: HTTP client
owner: JSisques
sources:
  - src/http/*.ts
verified: 69ef31c
status: current
---

# HTTP client

One `fetch` client for REST and GraphQL that turns failures into `ProblemDetailsError`. Its API and an example are in the [README](../../../README.md#http).

## Components (C4 level 3)

```mermaid
flowchart TB
    app["Application"]
    subgraph http["/http"]
        client["createHttpClient"]
        send["send"]
        rest["readRest"]
        gql["readGraphQL"]
        net["toNetworkError"]
        parse["parseJson"]
    end
    ddd["Error readers and client headers<br/>(ddd-kit)"]
    api["Backend<br/>(external)"]
    app -->|"get, post, graphql..."| client
    client -->|"Describes the request"| send
    send -->|"fetch"| api
    send -->|"REST response"| rest
    send -->|"GraphQL response"| gql
    send -->|"No response"| net
    send -->|"Adds the correlation id"| ddd
    rest -->|"Reads the error"| ddd
    gql -->|"Reads the error"| ddd
    rest -->|"Parses the body"| parse
    gql -->|"Parses the body"| parse
```

| Component | Responsibility | Code |
|---|---|---|
| `createHttpClient` | Gives the REST methods and `graphql` | `src/http/create-http-client.ts` |
| `send` | Builds the headers, calls `fetch` and repeats once after a 401 | `src/http/create-http-client.ts` |
| `readRest`, `readGraphQL` | Return the data of the response, or throw its error | `src/http/create-http-client.ts` |
| `toNetworkError` | Creates the error for when no response arrives | `src/http/network-error.ts` |
| `parseJson` | Parses a text, and gives `undefined` when it is not JSON | `src/http/parse-json.ts` |

## Depends on / used by

- Uses: `fetch`, and `withClientHeaders`, `toProblemDetailsError` and `toProblemDetailsErrorFromGraphQL` of ddd-kit.
- Used by: the functions of the api of the application, and the port of its session. [`/session`](../session/README.md) connects through `headers` and `onUnauthorized`, without importing this module. [`/axios`](../axios/README.md), [`/apollo`](../apollo/README.md) and [`/trpc`](../trpc/README.md) import `toNetworkError` and `parseJson`.

## See also

[Flows](flows.md) · [Error catalog](../../operations/errors.md) · ADRs: [0006](../../decisions/0006-one-fetch-client-for-rest-and-graphql.md), [0008](../../decisions/0008-how-http-reports-failures-and-repeats-a-401.md)
