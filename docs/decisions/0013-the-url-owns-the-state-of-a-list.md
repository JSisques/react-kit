---
title: "ADR-0013: The URL owns the state of a list"
owner: JSisques
sources:
  - src/list-state/*.ts
verified: 69ef31c
status: current
---

# ADR-0013: The URL owns the state of a list

- **Status:** Accepted. [ADR-0015](0015-the-kit-supports-react-native.md) says what owns it in React Native
- **Date:** 2026-12-24

## Decision

| What | Decision |
|---|---|
| History | Every change adds an entry. `{ replace: true }` replaces the current one |
| Text filters | `useTextFilter` waits until the user stops typing, 300 ms by default |
| Page | Changing a filter, a sort or the size of the page goes back to page 1 |
| Wrong parameters | They are left out of the criteria, reported in `issues`, and removed from the URL by the next change |
| Router | The application passes the query string and the function that writes it |

## Context

With an entry per change, the back button undoes the last filter, sort or page. The wait of the text filters keeps it from adding an entry per letter.

Every application with a search box needs that wait. The input also has to follow the URL when the user goes back, and not lose letters while the router navigates, so the kit does it once.

ddd-kit owns the format of the query string and reads it without throwing ([ADR-0008 of ddd-kit](https://github.com/JSisques/ddd-kit/blob/main/docs/decisions/0008-criteria-in-the-query-string-uses-brackets.md)).

## Consequences

- The names `filter[...]`, `sort`, `page` and `pageSize` belong to the list, so a URL holds the state of one list.
- A change starts from the last one that was sent to the router, even if it is not in the URL yet. If the router blocks a navigation, the next change includes the blocked one.
- The peer range of ddd-kit starts at 0.5.0, the first version that reads a `Criteria` on the frontend.
