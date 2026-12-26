---
title: System context (C4 level 1)
owner: JSisques
sources:
  - package.json
  - src/*/index.ts
verified: 40b439b
status: current
---

# System context

`@jsisques/react-kit` is an npm library with the React code that applications repeat: HTTP errors, queries, session, forms and lists. It has no server or database of its own. It runs inside the application that installs it, in the browser or in React Native 0.87 or later.

```mermaid
flowchart LR
    user(["User of the application"])
    dev(["Application developer"])
    subgraph runtime["Browser or React Native"]
        app["Application<br/>Screens, hooks, router"]
        kit["<b>react-kit</b><br/>Hooks, providers and clients"]
        ddd["ddd-kit<br/>Contracts without a framework"]
        libs["Peer libraries<br/>React, TanStack Query,<br/>zustand, react-hook-form,<br/>axios, Apollo Client, RxJS,<br/>tRPC, i18next"]
    end
    api["Backend of the application<br/>(external)"]
    npm["npm registry<br/>(external)"]
    user -->|"Uses"| app
    dev -->|"Installs the kit"| npm
    app -->|"Imports a module"| kit
    kit -->|"Reads errors, criteria and ports"| ddd
    kit -->|"Builds on"| libs
    kit -->|"Sends REST and GraphQL with fetch"| api
    libs -->|"axios, Apollo or tRPC send their requests"| api
```

| Actor or system | Role | Integration |
|---|---|---|
| Application | Builds its HTTP client and logger, calls the api from its hooks, renders the interface and chooses the router | Imports the subpaths in `package.json:exports` |
| [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit) | Defines `ProblemDetailsError`, `Criteria`, `ILogger` and the pagination contracts | Required peer dependency |
| React | Hooks, context and error boundaries | Required peer dependency |
| React Native | The other place where the kit runs, with [some differences](../../README.md#react-native) | Not a peer dependency of the kit |
| TanStack Query, zustand, react-hook-form | Data of the server, the stores of the session and the theme, and forms | Optional peer dependencies, only for the modules that use them |
| axios, Apollo Client, RxJS | Clients of an application that does not use `/http` | Optional peer dependencies, only for `/axios` and `/apollo` |
| tRPC client and server | Calls of an application with a tRPC api | Optional peer dependencies, only for `/trpc` |
| i18next | Translates the texts of the application and of `/i18n` | Optional peer dependency, only for `/i18n` |
| Backend | Answers REST, GraphQL or tRPC, and decides when the refresh token ends | `fetch` from `src/http/create-http-client.ts`, or the axios, Apollo or tRPC client of the application |
| npm | Distributes the package | See [release and publish](../operations/release-and-publish.md) |

## Modules

The package is the only deployable, so there is no container diagram. Each module is a subpath, and its folder in `src/` has the same name.

`/axios`, `/apollo` and `/trpc` import files of `src/http/`: `network-error.ts` and `parse-json.ts`. They do not import the HTTP client. No other module imports from another one. The application joins them, for example by passing `session.refresh` to `onUnauthorized` of a client.

| Module | Peer libraries, besides React and ddd-kit | Document |
|---|---|---|
| `/http` | None | [http](../features/http/README.md) |
| `/composition` | None | [composition](../features/composition/README.md) |
| `/query` | TanStack Query | [query](../features/query/README.md) |
| `/session` | TanStack Query, zustand | [session](../features/session/README.md) |
| `/errors` | None | [errors](../features/errors/README.md) |
| `/forms` | react-hook-form | [forms](../features/forms/README.md) |
| `/i18n` | i18next | [i18n](../features/i18n/README.md) |
| `/theme` | zustand | [theme](../features/theme/README.md) |
| `/list-state` | None | [list-state](../features/list-state/README.md) |
| `/axios` | axios | [axios](../features/axios/README.md) |
| `/apollo` | Apollo Client, RxJS. The [README](../../README.md#axios-and-apollo) also asks for `graphql` | [apollo](../features/apollo/README.md) |
| `/trpc` | tRPC client and server | [trpc](../features/trpc/README.md) |

The root entry point, `src/index.ts`, exports nothing. Exporting a module there would force its optional peers on every application ([ADR-0003](../decisions/0003-one-package-with-a-subpath-per-module.md)).

## See also

- [ADR-0001](../decisions/0001-the-kit-connects-ddd-kit-to-react.md): what belongs in this kit and what stays in ddd-kit
- [ADR-0002](../decisions/0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md): who owns each kind of state
- [ADR-0004](../decisions/0004-the-kit-supports-react-19-on-the-client-only.md): why it supports React 19 on the client only
- [ADR-0015](../decisions/0015-the-kit-supports-react-native.md): React Native
- [ADR-0016](../decisions/0016-the-kit-ships-adapters-for-axios-and-apollo.md): the adapters for axios and Apollo
- [ADR-0017](../decisions/0017-i18next-translates-the-errors-by-their-code.md): the translation of the errors
- [ADR-0019](../decisions/0019-hooks-call-the-api-without-use-cases.md): how an application calls its api
- [ADR-0020](../decisions/0020-the-theme-is-a-class-that-the-kit-puts-in-html.md): the theme
- [ADR-0021](../decisions/0021-trpc-gets-a-client-not-a-link.md): the client for tRPC
