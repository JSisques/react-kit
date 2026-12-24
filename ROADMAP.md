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
| 4 | `/errors`: error boundary with `ILogger` | [#5](https://github.com/JSisques/react-kit/issues/5) |
| 5 | `/forms`: field errors of the server | [#6](https://github.com/JSisques/react-kit/issues/6) |
| 6 | `/list-state`: `Criteria` in the URL | [#7](https://github.com/JSisques/react-kit/issues/7) |
| 7 | `/session`: zustand store, token refresh and sign out | [#4](https://github.com/JSisques/react-kit/issues/4) |
| 8 | A React application in scaffold, which tries the modules before the release | [scaffold#26](https://github.com/JSisques/scaffold/issues/26) |

## Out of scope for now

Left out on purpose and kept here so they are not lost. Each one has an issue in the milestone [Later](https://github.com/JSisques/react-kit/milestone/2), but none is planned: it needs a project that asks for it and its own decisions first.

| Piece | Why it is out | What to do meanwhile | Issue |
|---|---|---|---|
| UI components | Each project has its own design | The UI package of the project, such as the one in [scaffold](https://github.com/JSisques/scaffold) | [#19](https://github.com/JSisques/react-kit/issues/19) |
| Next.js, SSR and Server Components | They add hydration, `'use client'` directives and tests on the server ([ADR-0004](docs/decisions/0004-the-kit-supports-react-19-on-the-client-only.md)) | Use the kit in client components only, without support | [#20](https://github.com/JSisques/react-kit/issues/20) |
| React Native | It has no DOM, URL or `httpOnly` cookies, and needs its own tests | None | [#21](https://github.com/JSisques/react-kit/issues/21) |
| axios and Apollo adapters | `/http` covers REST and GraphQL with `fetch`, and TanStack Query is the only cache ([ADR-0006](docs/decisions/0006-one-fetch-client-for-rest-and-graphql.md)) | An adapter in the application that throws `ProblemDetailsError` | [#22](https://github.com/JSisques/react-kit/issues/22) |
| i18n | It needs its own module on i18next, with the texts of the common errors. Translating field errors also needs [ddd-kit#454](https://github.com/JSisques/ddd-kit/issues/454) | Translate in the application, by the `code` of the error | [#23](https://github.com/JSisques/react-kit/issues/23) |
| A wrapper of zustand | It would add nothing to `create()` ([ADR-0002](docs/decisions/0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md)) | Use zustand directly | [#24](https://github.com/JSisques/react-kit/issues/24) |
| Command and query buses | TanStack Query already handles cache, states and cancellation ([ADR-0002](docs/decisions/0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md)) | Call the use case from the hook | [#25](https://github.com/JSisques/react-kit/issues/25) |
