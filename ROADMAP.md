# Roadmap

What is pending in the kit. The decisions behind it are in the [ADRs](docs/decisions/README.md).

When a piece is planned, add it to a release with its issue. When its release is on npm, remove it from here.

## Release 0.1.0

Decided by [ADR-0005](docs/decisions/0005-release-0-1-0-ships-seven-modules.md). Built in this order:

| Order | Piece | Issue |
|---|---|---|
| 1 | `/http`: REST and GraphQL client with Problem Details | [#1](https://github.com/JSisques/react-kit/issues/1) |
| 2 | `/composition`: ports and use cases through a typed context | [#2](https://github.com/JSisques/react-kit/issues/2) |
| 3 | `/query`: keys, retries, typed errors and pagination | [#3](https://github.com/JSisques/react-kit/issues/3) |
| 4 | A React application in scaffold, which tries the first three modules before the rest are built | [scaffold#26](https://github.com/JSisques/scaffold/issues/26) |
| 5 | `/session`: zustand store, token refresh and sign out | [#4](https://github.com/JSisques/react-kit/issues/4) |
| 6 | `/errors`: error boundary with `ILogger` | [#5](https://github.com/JSisques/react-kit/issues/5) |
| 7 | `/forms`: field errors of the server | [#6](https://github.com/JSisques/react-kit/issues/6) |
| 8 | `/list-state`: `Criteria` in the URL. Waits for [ddd-kit#449](https://github.com/JSisques/ddd-kit/issues/449) | [#7](https://github.com/JSisques/react-kit/issues/7) |

## Out of scope for now

Left out on purpose and kept here so they are not lost. None has an issue: each one needs a project that asks for it and its own decisions first.

| Piece | Why it is out | What to do meanwhile |
|---|---|---|
| UI components | Each project has its own design | The UI package of the project, such as the one in [scaffold](https://github.com/JSisques/scaffold) |
| Next.js, SSR and Server Components | They add hydration, `'use client'` directives and tests on the server ([ADR-0004](docs/decisions/0004-the-kit-supports-react-19-on-the-client-only.md)) | Use the kit in client components only, without support |
| React Native | It has no DOM, URL or `httpOnly` cookies, and needs its own tests | None |
| axios and Apollo adapters | `/http` covers REST and GraphQL with `fetch`, and TanStack Query is the only cache ([ADR-0006](docs/decisions/0006-one-fetch-client-for-rest-and-graphql.md)) | An adapter in the application that throws `ProblemDetailsError` |
| i18n | Each project chooses its library and its texts | Translate in the application, by the `code` of the error |
| A wrapper of zustand | It would add nothing to `create()` ([ADR-0002](docs/decisions/0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md)) | Use zustand directly |
| Command and query buses | TanStack Query already handles cache, states and cancellation ([ADR-0002](docs/decisions/0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md)) | Call the use case from the hook |
