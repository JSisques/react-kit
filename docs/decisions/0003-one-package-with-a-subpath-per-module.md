---
title: "ADR-0003: One package with a subpath per module"
owner: JSisques
sources:
  - package.json
  - src/index.ts
verified: 69ef31c
status: current
---

# ADR-0003: One package with a subpath per module

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

| What | Decision |
|---|---|
| Package | A single package, `@jsisques/react-kit`, with one version and one changelog |
| Modules | Each module is a subpath export (`@jsisques/react-kit/query`) and a folder in `src/` |
| Third-party libraries | Optional peer dependencies, imported only by the module that needs them |
| `@jsisques/ddd-kit`, `react` | Required peer dependencies |

## Context

`nestjs-kit` and ddd-kit already work this way ([ADR-0003 of nestjs-kit](https://github.com/JSisques/nestjs-kit/blob/main/docs/decisions/0003-one-package-with-a-subpath-per-module.md)).

ddd-kit is a peer because the application and the kit must share one copy: `instanceof ProblemDetailsError` breaks with two. React, TanStack Query and zustand need a single copy too.

## Consequences

- An application that uses only `/http` does not install TanStack Query.
- The root entry point must not re-export a module with optional peers.
- A breaking change in one module bumps the version for everyone.
