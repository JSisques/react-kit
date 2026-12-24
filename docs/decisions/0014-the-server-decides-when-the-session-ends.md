---
title: "ADR-0014: The server decides when the session ends"
owner: JSisques
sources:
  - src/session/create-session.ts
  - src/http/create-http-client.ts
verified: 69ef31c
status: current
---

# ADR-0014: The server decides when the session ends

- **Status:** Accepted
- **Date:** 2026-12-24

## Decision

| What | Decision |
|---|---|
| Port | The application implements `signIn(credentials)`, `refresh()` and `signOut()`. The first two return only the access token |
| Failed refresh | A 4xx closes the session. No response, a 5xx or any other error rejects and leaves the session as it was |
| Several tabs | The requests that change the cookie go one at a time, with Web Locks. When one tab closes the session, a `BroadcastChannel` closes it in all of them |
| Sign in | It ends the previous session, also in the other tabs |
| Sign out | The session closes in the browser first, and then the server is told |
| Where the API is | On the origin of the page or on another origin of the same site. `/http` has a `credentials` option for the second case |

The backend protects the endpoints that use the cookie against CSRF:

| Rule | Why |
|---|---|
| Cookie with `HttpOnly`, `Secure`, `SameSite=Strict` and the `Path` of the session endpoints | Another site cannot make the browser send it, and the other endpoints never receive it |
| Accept only `POST` | A link or an image cannot start a refresh |
| Reject an `Origin` that is not in the list of the application | `SameSite` does not stop another subdomain of the same site |

## Context

The user is data of the server, so TanStack Query loads it and the store does not copy it ([ADR-0002](0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md)).

A connection that drops for a second says nothing about the refresh token. Closing the session would send the user to sign in with a cookie that still works.

A backend that rotates the refresh token takes a repeated one as stolen. Two tabs that refresh at the same time would send the same one.

## Consequences

- While the server does not answer at the start, the state stays in `restoring`. The application shows the error and calls `refresh` again.
- Each tab refreshes its own access token. It never travels between tabs.
- Signing in closes the session of the other tabs, even for the same user. They have to load the page again.
- A failed sign in over an open session leaves the tab signed out, because the screens of the previous user are removed before the request.
- If the server fails on sign out, its cookie may still work, and loading the page would restore the session. `signOut` rejects so the application can warn or repeat it.
- A 401 that arrives after the refresh has finished causes another refresh.
- A request that gets its 401 after another user has signed in is repeated with the session of that user. `/http` does not tell `onUnauthorized` which token the request used.
- The server learns about a sign out only when the session request before it ends. If the page closes first, the cookie still works.
- One session request that hangs stops those of every tab. The port sets the time limit.
- A 408 or a 429 of the refresh endpoint also closes the session.
- Without Web Locks, in a page without HTTPS, the tabs do not wait for each other.
- Two applications on the same origin share the lock and the notices.
- An API on another site needs third-party cookies, which browsers block. It is not supported.
