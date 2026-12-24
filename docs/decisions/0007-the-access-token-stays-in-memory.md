---
title: "ADR-0007: The access token stays in memory"
owner: JSisques
sources:
  - src/session/create-session.ts
verified: 69ef31c
status: current
---

# ADR-0007: The access token stays in memory

- **Status:** Accepted. [ADR-0015](0015-the-kit-supports-react-native.md) says where the refresh token goes in React Native
- **Date:** 2026-12-23

## Decision

| Token | Where it lives |
|---|---|
| Access token | In memory, in the store of `/session`. It is never persisted |
| Refresh token | In an `httpOnly` cookie that the backend sets. The kit never reads it |

## Context

Any script on the page can read `localStorage`, so one XSS would be enough to take a token stored there and use it elsewhere. A script cannot read an `httpOnly` cookie.

## Consequences

- Reloading the page loses the access token, so the application asks for a new one when it starts.
- The backend has to set the cookie and protect the refresh endpoint against CSRF.
- A backend that returns the refresh token in the body cannot use `/session` as it is.
- An XSS can still send requests while the page is open. This decision only stops it from taking the refresh token.
