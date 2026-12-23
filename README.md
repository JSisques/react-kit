# @jsisques/react-kit

[![ci](https://github.com/JSisques/react-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/JSisques/react-kit/actions/workflows/ci.yml)
[![license](https://img.shields.io/github/license/JSisques/react-kit)](LICENSE)

React hooks and providers for the parts every application repeats: HTTP errors, queries, session, forms, lists. It complements [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit): ddd-kit defines the contracts without a framework, and this kit connects them to React.

> **Status:** not on npm yet, and no module is implemented. The [roadmap](ROADMAP.md) lists what comes first.

## Which kit does a piece belong to?

| The piece | Goes in |
|---|---|
| Works without a framework: a contract, a base class, a pure function | `ddd-kit` |
| Needs a React hook, context or provider | `react-kit` |
| Connects ddd-kit to the browser or to a library that React applications share (TanStack Query, react-hook-form...) | `react-kit`, in its own subpath |
| Buttons, tables, styles | The UI package of each project |
| Knows about one product | The application |

## How an application uses it

A component calls a hook, the hook runs a use case, and the use case uses a port. Each kind of state has one owner:

| State | Owner |
|---|---|
| Data of the server | TanStack Query, never copied to a store |
| Shared client state: session, preferences, interface | zustand |
| Filters, sorts and page of a list | The URL |
| Forms | react-hook-form |
| Ports and use cases | A React context |

## Modules

Each module is a subpath, so an application installs only the libraries of the modules it imports.

| Subpath | What it does | Release |
|---|---|---|
| `/http` | One `fetch` client for REST and GraphQL that turns failures into `ProblemDetailsError` | `0.1.0` |
| `/composition` | Gives components their ports and use cases through a typed context | `0.1.0` |
| `/query` | Query keys, retry policy, typed errors and pagination for TanStack Query | `0.1.0` |
| `/session` | Keeps the session in a zustand store, refreshes the access token and signs out | `0.1.0` |
| `/errors` | Error boundary that writes to the `ILogger` port | `0.1.0` |
| `/forms` | Shows the field errors of the server in react-hook-form | `0.1.0` |
| `/list-state` | Keeps the filters, sorts and page of a list in the URL as a `Criteria` | `0.1.0` |

## Requirements

- React 19, on the client
- An ESM project

## Documentation

- [Roadmap](ROADMAP.md): what is planned, and what is out of scope for now
- [Decisions](docs/decisions/README.md): why the kit is built this way
- [Local setup](docs/operations/local-setup.md) and [release and publish](docs/operations/release-and-publish.md)

## License

[MIT](LICENSE)
