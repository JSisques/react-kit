---
title: List state
owner: JSisques
sources:
  - src/list-state/*.ts
verified: 69ef31c
status: current
---

# List state

Keeps the filters, sorts and page of a list in the URL, as a `Criteria`. Reloading, sharing the link or going back shows the same list. Where there is no URL, as in React Native, `useMemoryListUrl` keeps them in the component. Its API and an example are in the [README](../../../README.md#list-state).

## Components (C4 level 3)

```mermaid
flowchart TB
    screen["List screen<br/>(application)"]
    router["Router adapter: IListUrl<br/>(application)"]
    subgraph list["/list-state"]
        state["useListState"]
        text["useTextFilter"]
        write["writeCriteria"]
        memory["useMemoryListUrl"]
    end
    ddd["Criteria and query string<br/>(ddd-kit)"]
    screen -->|"Reads the criteria and changes it"| state
    screen -->|"Text of an input"| text
    text -->|"setFilter, removeFilter"| state
    state -->|"Reads the query string"| ddd
    state -->|"New criteria"| write
    write -->|"Writes the criteria"| ddd
    state -->|"setQueryString"| router
    router -->|"queryString"| state
    screen -->|"Uses instead of a router"| memory
    memory -->|"IListUrl in memory"| state
```

| Component | Responsibility | Code |
|---|---|---|
| `useListState` | Reads the criteria of the URL and gives the functions that change it | `src/list-state/use-list-state.ts` |
| `writeCriteria` | Replaces the parameters of the criteria and keeps the others as they are | `src/list-state/use-list-state.ts` |
| `useTextFilter` | Waits until the user stops typing before it writes the filter | `src/list-state/use-text-filter.ts` |
| `useMemoryListUrl` | Gives an `IListUrl` that keeps the query string in React state | `src/list-state/use-memory-list-url.ts` |

## Depends on / used by

- Uses: `Criteria`, `queryStringToCriteria` and `criteriaToQueryString` of ddd-kit, and the router through `IListUrl`.
- Used by: the application, which can pass `criteria` to the key of a query in [`/query`](../query/README.md).

The parameters `filter[...]`, `sort`, `page` and `pageSize` belong to the list, so a URL holds the state of one list.

With `useMemoryListUrl`, the state is lost when the component that calls it unmounts. There is no history, so `replace` changes nothing, and each call keeps its own state ([ADR-0015](../../decisions/0015-the-kit-supports-react-native.md)).

## See also

[Flows](flows.md) · ADRs: [0013](../../decisions/0013-the-url-owns-the-state-of-a-list.md), [0015](../../decisions/0015-the-kit-supports-react-native.md)
