---
title: List state — flows
owner: JSisques
sources:
  - src/list-state/use-list-state.ts
  - src/list-state/use-text-filter.ts
verified: 69ef31c
status: current
---

# Flows

## Two changes while the router navigates

A router may take some time to change the URL. A second change in the meantime must not undo the first one.

```mermaid
sequenceDiagram
    autonumber
    participant U as Screen
    participant L as useListState
    participant R as Router
    U->>L: setFilter(status)
    L->>L: apply it to the last query string
    L->>R: setQueryString with status
    Note over L: requestedCriteria is ahead of criteria
    U->>L: setSorts(createdAt)
    L->>L: apply it to the last query string, which has status
    L->>R: setQueryString with status and sort
    R-->>L: the URL changes
    L-->>U: criteria equals requestedCriteria
```

`target` keeps the last query string sent to the router. When the URL changes, for example because the user goes back, the next change starts from the URL again.

If the router blocks a navigation, the URL does not change and the next change includes the blocked one.

## A wrong parameter in the URL

1. `useListState` leaves it out of `criteria` and says why in `issues`.
2. The URL stays as it is.
3. The next change writes the URL without it.

## Typing in a text filter

```mermaid
sequenceDiagram
    autonumber
    actor P as User
    participant T as useTextFilter
    participant L as useListState
    P->>T: types a letter
    T-->>P: shows the text at once
    T->>T: start to wait, 300 ms by default
    P->>T: types another letter
    T->>T: start to wait again
    alt the text is different
        T->>L: setFilter
    else the text is empty
        T->>L: removeFilter
    else the text ends as it was
        T->>T: do nothing
    end
```

| What happens while it waits | Result |
|---|---|
| The filter changes from outside, such as when the user goes back | The input shows the new filter, and the text that was waiting is dropped |
| Another filter changes | The text keeps waiting, and both changes stay |
| The component goes away | Nothing is written |
