---
title: "ADR-0009: The application builds its dependencies"
owner: JSisques
sources:
  - src/composition/create-composition.tsx
verified: 69ef31c
status: current
---

# ADR-0009: The application builds its dependencies

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

| What | Decision |
|---|---|
| Number of containers | `createComposition` creates one provider and one hook. The application calls it once, or once per bounded context |
| Construction | The application builds the dependencies and passes them to the provider. The kit does not create or dispose of them |

## Context

A small application needs one container, and a large one wants to see its boundaries. The same function covers both.

If the kit built the dependencies when the provider mounts, it would own their life cycle, and `StrictMode` would build them twice in development. If it built them on first use, a configuration error would appear when a screen opens and not when the application starts.

## Consequences

- A test replaces one dependency by spreading the others into a new object.
- Nothing stops an application from putting everything in one container.
- Dependencies that need data of React are built by the application with `useMemo`. A new object in each render makes every component that uses the hook render again.
