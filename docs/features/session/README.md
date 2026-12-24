---
title: Session
owner: JSisques
sources:
  - src/session/*.ts
verified: 69ef31c
status: current
---

# Session

Keeps the session of the user: it restores it when the application starts, renews the access token and signs out, in every tab of a browser. Its API and an example are in the [README](../../../README.md#session).

## Components (C4 level 3)

```mermaid
flowchart TB
    app["Application"]
    subgraph session["/session"]
        create["createSession"]
        store["Session store"]
        lock["oneAtATime"]
    end
    port["ISessionPort<br/>(application)"]
    cache["QueryClient<br/>(TanStack Query)"]
    channel["BroadcastChannel<br/>(browser, optional)"]
    locks["Web Locks<br/>(browser, optional)"]
    app -->|"signIn, refresh, signOut"| create
    app -->|"Reads status and token"| store
    create -->|"Writes the state"| store
    create -->|"Empties on close"| cache
    create -->|"Tells and hears that it closed, if it exists"| channel
    create -->|"Runs each request in"| lock
    lock -->|"Waits for its turn, if they exist"| locks
    lock -->|"Calls"| port
```

| Component | Responsibility | Code |
|---|---|---|
| `createSession` | Joins the parts and gives `signIn`, `refresh` and `signOut` | `src/session/create-session.ts` |
| Session store | Holds the `status` and the access token. The application only reads it | `createSession`, with `zustand/vanilla` |
| `closeHere`, `closeEverywhere` | Close the session in this tab, or in all of them | `src/session/create-session.ts` |
| `createQueue` (`oneAtATime`) | Makes each session request wait for the one before: in all the tabs with Web Locks, and only in this session, with a queue in memory, without them | `src/session/create-session.ts` |
| `isRejection` | Tells a 4xx, which closes the session, from a temporary failure | `src/session/create-session.ts` |

The lock and the channel share the name `@jsisques/react-kit/session`, so two applications on the same origin share them too.

## Where the browser APIs are missing

| Missing | Where | What happens |
|---|---|---|
| `BroadcastChannel` | React Native | Nothing is told to other tabs. There is only one |
| Web Locks | React Native, a page without HTTPS, the DOM of test runners | The requests of one session wait for each other in memory. Different tabs do not |

## React Native

The application is like a single tab. The kit never sees the refresh token: the port of the application reads it, saves it and deletes it in the secure storage of the device. The [README](../../../README.md#the-refresh-token) has a port that does it, and `tests/react-native/session.spec.ts` tests a port of the same shape ([ADR-0015](../../decisions/0015-the-kit-supports-react-native.md)).

## Depends on / used by

- Uses: `ProblemDetailsError` of ddd-kit, `clear` of a `QueryClient`, zustand, and the port that the application implements.
- Used by: the application, which passes `refresh` to `onUnauthorized` of [`/http`](../http/README.md) and reads the access token in `headers`.

## See also

[States](states.md) · [Flows](flows.md) · [Authentication](../../security/auth.md) · ADRs: [0007](../../decisions/0007-the-access-token-stays-in-memory.md), [0014](../../decisions/0014-the-server-decides-when-the-session-ends.md), [0015](../../decisions/0015-the-kit-supports-react-native.md)
