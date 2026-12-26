---
title: Authentication
owner: JSisques
sources:
  - src/session/create-session.ts
  - src/http/create-http-client.ts
  - src/axios/add-problem-details.ts
  - src/apollo/create-problem-details-link.ts
  - src/trpc/create-problem-details-client.ts
verified: f2d838a
status: current
---

# Authentication

The kit keeps the session in the application, in the browser or in React Native. The backend signs the user in, checks every token and decides when the session ends. Authorization, such as roles and permissions, is not part of the kit.

In the browser:

```mermaid
sequenceDiagram
    participant App as Application
    participant S as /session
    participant B as Backend
    App->>S: signIn(credentials)
    S->>B: port.signIn(credentials)
    B-->>S: accessToken, and the refresh token in a cookie
    S->>S: keep the access token in memory
    App->>S: read the access token
    App->>B: request with the access token
```

In React Native, the backend returns the refresh token in the body, and the port of the application keeps it in the secure storage of the device ([README](../../README.md#the-refresh-token)).

[Session flows](../features/session/flows.md) has the refresh, the sign out and the failures.

## Where each token lives

| Token | Where it lives | Who can read it | When it goes away |
|---|---|---|---|
| Access token | The zustand store of `createSession`, in memory | Any script of the page that reaches the store | When the session closes or the page reloads |
| Refresh token, browser | An `HttpOnly` cookie that the backend sets | The backend | When the backend revokes it or it expires |
| Refresh token, React Native | The secure storage of the device, written by the port | The application and the backend. The kit never sees it | When the port deletes it, or the backend revokes it or it expires |

In React Native, the kit calls no method of the port when a refresh is rejected, so the rejected token stays stored unless the port deletes it. `signOut` of the port waits for the session request before it, so the token stays on the device until that request ends.

The kit never writes the access token to a storage, the console or the other tabs. `src/session/create-session.spec.tsx` has a test for this. [ADR-0007](../decisions/0007-the-access-token-stays-in-memory.md) says why, and [ADR-0015](../decisions/0015-the-kit-supports-react-native.md) covers React Native.

## What is enforced, and where

| Rule | Enforced by |
|---|---|
| A 4xx on refresh closes the session in every tab | `create-session.ts:runRefresh` |
| Closing the session empties the query cache | `create-session.ts:closeHere` |
| One session request at a time: in all the tabs with Web Locks, and only in this session, with a queue in memory, without them | `create-session.ts:createQueue` |
| A 401 repeats the request once at most | `create-http-client.ts:send`, `add-problem-details.ts`, `create-problem-details-link.ts`, `create-problem-details-client.ts` |
| Secure storage of the refresh token in React Native | The port of the application. The kit cannot check it |
| Cookie attributes, `POST` only and the check of `Origin` | The backend. The kit cannot check them. The full list is in [ADR-0014](../decisions/0014-the-server-decides-when-the-session-ends.md) |

`credentials` of `/http` is `same-origin` by default. A client for an API on another origin of the same site sets `include`. In React Native, cookies are sent unless it is `omit`.
