---
title: Session — states
owner: JSisques
sources:
  - src/session/create-session.ts
verified: 69ef31c
status: current
---

# States

## Session

Each tab has its own state (`SessionState`). A React Native application has one.

```mermaid
stateDiagram-v2
    state "signed-in" as signedIn
    state "signed-out" as signedOut
    [*] --> restoring
    restoring --> signedIn: refresh or sign in works
    restoring --> signedOut: 4xx on refresh, sign out or notice
    signedIn --> signedIn: token renewed
    signedIn --> signedOut: 4xx on refresh, sign out, new sign in or notice
    signedOut --> signedIn: sign in works
```

"Notice" is the message `closed` of another tab. Without `BroadcastChannel`, as in React Native, there are no notices.

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| None | `restoring` | `createSession` | None | `createStore` |
| `restoring` | `signed-in` | `refresh` works | The session has not closed since the refresh started | `runRefresh`, `open` |
| `signed-in` | `signed-in` | `refresh` works, with a new token | The same | `runRefresh`, `open` |
| `restoring`, `signed-in` | `signed-out` | The server answers the refresh with a 4xx | The same | `runRefresh`, `closeEverywhere` |
| `restoring`, `signed-in` | `signed-out` | `signOut`, before the request | None | `signOut`, `closeEverywhere` |
| `restoring`, `signed-in` | `signed-out` | Another tab signs in, signs out or gets a 4xx on refresh | None | `channel.onmessage`, `closeHere` |
| `signed-in` | `signed-out` | `signIn`, before the request | None | `signIn`, `closeHere` |
| `restoring`, `signed-out` | `signed-in` | `signIn` works | None | `signIn`, `open` |

A sign in that works from `restoring` passes through `signed-out` for a moment, because `closeEverywhere` runs before `open`.

## What does not change the state

| Case | State |
|---|---|
| The refresh gets no response or a 5xx | Stays the same, `restoring` included |
| `refresh` when signed out | Stays `signed-out`. It returns `false` without calling the server |
| `signIn` fails from `restoring` or `signed-out` | Stays the same |

## Findings

The code matches [ADR-0014](../../decisions/0014-the-server-decides-when-the-session-ends.md). Two effects are easy to miss:

- A tab leaves `signed-out` only with its own `signIn`. When another tab signs in, this one stays signed out until its page loads again.
- Nothing ends `restoring` by time. If the server does not answer, the application shows the error and calls `refresh` again.
