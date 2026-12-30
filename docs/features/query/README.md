---
title: Query
owner: JSisques
sources:
  - src/query/*.ts
verified: f359cc9
status: current
---

# Query

Sets up TanStack Query for the errors and pages of ddd-kit. Its API and an example are in the [README](../../../README.md#query).

## Components (C4 level 3)

```mermaid
flowchart TB
    app["Hooks of the application"]
    subgraph query["/query"]
        client["createQueryClient"]
        keys["createQueryKeys"]
        page["usePaginatedQuery"]
    end
    tanstack["TanStack Query"]
    ddd["toPageViewModel<br/>(ddd-kit)"]
    app -->|"Creates the client once"| client
    app -->|"Names each query"| keys
    app -->|"Loads a page"| page
    client -->|"Retries and invalidation"| tanstack
    page -->|"useQuery"| tanstack
    page -->|"Adds totalPages, hasNext..."| ddd
```

| Component | Responsibility | Code |
|---|---|---|
| `createQueryClient` | Decides which queries are repeated, and invalidates the keys that a mutation declares | `src/query/create-query-client.ts` |
| `createQueryKeys` | Builds the keys of a resource, with its scope | `src/query/create-query-keys.ts` |
| `usePaginatedQuery` | Loads a page and keeps the previous one meanwhile | `src/query/use-paginated-query.ts` |

## Invalidate after a mutation

```mermaid
sequenceDiagram
    participant M as Mutation
    participant C as QueryClient of the kit
    participant Q as Queries
    M->>C: succeeds, with meta.invalidates
    loop each key
        C->>Q: invalidate the queries that start with the key
        opt a request from before the change is still on its way
            Q-->>C: answers
            C->>Q: invalidate that query again
        end
    end
```

A request that was on its way read the server before the change, so its answer can be old:

| The query that is loading | What happens |
|---|---|
| A component uses it, and it has data | TanStack Query replaces the request. The data stays on the screen meanwhile |
| A component uses it, and it loads for the first time | The request ends, its answer shows, and the query is asked again |
| No component uses it | The request ends and the query is marked as old. It is not asked again until a component uses it |

If the `onSuccess` or `onSettled` of the mutation throws, TanStack Query counts it as failed and nothing is invalidated.

## Keep the previous page

`usePaginatedQuery` compares the two keys without their last element. If they are equal, only the criteria changed, so the previous page stays on the screen. If they differ, for example in the tenant, it is not shown.

That is why the criteria has to be the last element of the key, as in `keys.list(criteria)`.

The key of tRPC is `[path, { input, type }]`, so its input is the last element. The previous page is kept whenever only the input changes. If the input has the tenant, the page of another tenant shows while the new one loads.

## Options of another library

`usePaginatedQuery` takes the type of the key and of the error from its options: `PaginatedQueryOptions<TItem, TQueryKey, TError>`. So `usePaginatedQuery(trpc.orders.queryOptions({ page }))` works without a cast. The error of the result is always typed as `ProblemDetailsError`, which is true for the client of [`/trpc`](../trpc/README.md).

## Depends on / used by

- Uses: TanStack Query, and `ProblemDetailsError` and `toPageViewModel` of ddd-kit.
- Used by: the hooks of the application. [`/session`](../session/README.md) empties the client when the session closes.

Importing this module changes the default error type of TanStack Query in the whole application.

## See also

[Error catalog](../../operations/errors.md), with what is repeated · ADR: [0010](../../decisions/0010-how-query-retries-and-invalidates.md)
