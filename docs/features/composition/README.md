---
title: Composition
owner: JSisques
sources:
  - src/composition/*.ts
  - src/composition/*.tsx
verified: 6f738ca
status: current
---

# Composition

Gives the hooks of the application the HTTP client and the logger through a typed React context. It is one function, `createComposition`, in `src/composition/create-composition.tsx`. An example is in the [README](../../../README.md#composition).

## Components (C4 level 3)

```mermaid
flowchart LR
    start["Start of the application"]
    subgraph composition["Result of createComposition"]
        provider["Provider"]
        hook["useDependencies"]
    end
    apphook["Hook of the application"]
    apifn["Function of the api"]
    client["HTTP client"]
    start -->|"Builds the dependencies"| provider
    provider -->|"React context"| hook
    hook -->|"Typed dependencies"| apphook
    apphook -->|"Calls with the client"| apifn
    apifn -->|"Sends the request"| client
```

| Component | Responsibility |
|---|---|
| `Provider` | Shares the object that the application built. It does not create or dispose of anything |
| `useDependencies` | Returns that object, and throws outside its provider, with the name of the set in the message |

Each call to `createComposition` creates its own context, so an application can have one, or one per bounded context.

Pass the same object in every render. A new one makes every component that uses the hook render again.

## Depends on / used by

- Uses: only React.
- Used by: the application. A test replaces one dependency by passing another object to the provider.

## See also

ADRs: [0002](../../decisions/0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md), [0009](../../decisions/0009-the-application-builds-its-dependencies.md), [0019](../../decisions/0019-hooks-call-the-api-without-use-cases.md)
