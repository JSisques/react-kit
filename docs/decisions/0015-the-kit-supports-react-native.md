---
title: "ADR-0015: The kit supports React Native"
owner: JSisques
sources:
  - package.json
  - vitest.config.ts
  - src/session/create-session.ts
  - src/list-state/use-memory-list-url.ts
  - tests/react-native/**
verified: 69ef31c
status: current
---

# ADR-0015: The kit supports React Native

- **Status:** Accepted
- **Date:** 2026-12-24

## Decision

The kit supports React Native 0.87 and later with the same subpaths as the browser. It replaces the part of [ADR-0004](0004-the-kit-supports-react-19-on-the-client-only.md) that left React Native out. Next.js, server rendering and Server Components stay out.

| What | Decision |
|---|---|
| Modules | All seven. Only `createRootErrorHandlers` of `/errors` is for the browser alone |
| Refresh token | The port of the application keeps it in the secure storage of the device. The kit never sees it |
| Several tabs | There are none. Without `BroadcastChannel` nothing is told to other tabs, and without Web Locks the requests of the session wait for each other in memory |
| State of a list | The screen, with `useMemoryListUrl` in the place of the URL |
| Tests | Their own suite, without a DOM and with the web APIs of React Native. Only the native side is fake |

## Context

React Native has no DOM, URL, tabs or `httpOnly` cookies. No project asks for it yet: the support is built ahead of its first user.

A port that stores the refresh token needs no change in the API of `/session`, so an application can choose its storage. The kit would need an API for that storage to do it itself.

React Native has its own `fetch`, `AbortSignal` and `URLSearchParams`, so the tests in the browser say nothing about them. Before 0.87, `AbortSignal` lacks `timeout` and `throwIfAborted`, which `/http` uses to cancel requests.

## Consequences

- Each application writes the port that reads, saves and deletes the refresh token.
- The application installs `crypto.getRandomValues`, which React Native does not have and ddd-kit needs for the correlation id.
- A list loses its filters, sorts and page when its screen unmounts, and has no history of changes.
- In a page without HTTPS, the requests of one tab now wait for each other. Those of different tabs still do not.
- The suite does not run on Hermes or on a device, and uses one version of React Native. Nothing checks the `fetch` that Expo installs.
- `react-native` and its Babel preset are development dependencies. An application on the web does not install them.
