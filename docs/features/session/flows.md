---
title: Session — flows
owner: JSisques
sources:
  - src/session/create-session.ts
  - src/http/create-http-client.ts
verified: 69ef31c
status: current
---

# Flows

In these diagrams the refresh token is in a cookie, as in the browser. In React Native the port sends it from the secure storage of the device, and there are no other tabs. "Lock" is Web Locks or, without them, a queue in the memory of the session.

## Restore the session when the application starts

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant S as Session
    participant L as Lock
    participant B as Backend
    App->>S: refresh()
    Note over S: status is restoring
    S->>L: wait for the request before
    L-->>S: turn
    S->>B: port.refresh(), with the cookie
    alt the token is valid
        B-->>S: accessToken
        S-->>App: true, signed-in
    else 4xx
        B-->>S: rejection
        S->>S: close in every tab
        S-->>App: false, signed-out
    else no response or 5xx
        S-->>App: rejects, still restoring
        Note over App: shows the error and can call refresh() again
    end
```

## Renew the token after several 401s

Calls to `refresh` at the same time share one request, and each failed request is repeated once.

```mermaid
sequenceDiagram
    autonumber
    participant A as Request A
    participant C as Request C
    participant S as Session
    participant B as Backend
    A->>B: with the expired token
    C->>B: with the expired token
    B-->>A: 401
    A->>S: onUnauthorized = refresh()
    B-->>C: 401
    C->>S: onUnauthorized = refresh()
    S->>B: one port.refresh()
    alt works
        B-->>S: new accessToken
        S-->>A: true
        S-->>C: true
        A->>B: repeats with the new token
        C->>B: repeats with the new token
    else 4xx
        S->>S: close in every tab
        S-->>A: false, the caller gets the 401
        S-->>C: false, the caller gets the 401
    else no response or 5xx
        S-->>A: rejects, the caller gets this error
        S-->>C: rejects, the caller gets this error
    end
```

A 401 that arrives when the refresh has already finished causes another one.

## Sign in

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant S as Session
    participant B as Backend
    participant T as Other tabs
    App->>S: signIn(credentials)
    S->>S: wait for the lock
    opt this tab was signed in
        S->>S: close here and empty the cache
    end
    S->>B: port.signIn(credentials)
    alt works
        B-->>S: accessToken, and a new refresh token
        S->>T: closed
        T->>T: close and empty the cache
        S->>S: empty the cache and open the session
        S-->>App: resolves
    else fails
        B-->>S: error
        S-->>App: rejects, and the other tabs stay as they were
    end
```

## Sign out

The session closes in the browser before the server is told.

```mermaid
sequenceDiagram
    autonumber
    participant App as Application
    participant S as Session
    participant T as Other tabs
    participant B as Backend
    App->>S: signOut()
    S->>S: close here and empty the cache
    S->>T: closed
    S->>S: wait for the lock
    S->>B: port.signOut()
    S->>T: closed again
    alt works
        S-->>App: resolves
    else fails
        S-->>App: rejects, the refresh token may still work
    end
```

It closes twice because a sign in that was already waiting for the server may have opened a session in between.

## A refresh that arrives late

`closeHere` adds one to `generation`. A refresh compares it before and after its request: if it changed, the answer is dropped and `refresh` returns `false`. That is how a slow refresh cannot reopen a session that the user closed.

## Limits

- **Time:** the session sets no time limit. With Web Locks, a port that hangs stops the session requests of every tab. Without them, it stops the later requests of that session.
- **Web Locks:** React Native and a page without HTTPS do not have them. The requests of one session still wait for each other, in a queue in memory. A request that fails does not stop the next one. Different tabs do not wait for each other.
