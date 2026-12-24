# Roadmap

What is pending in the kit. The decisions behind it are in the [ADRs](docs/decisions/README.md).

When a piece is planned, add it to a release with its issue. When its release is on npm, remove it from here.

## Release 0.2.0

| Piece | Issue |
|---|---|
| `/axios` and `/apollo`: their failures as `ProblemDetailsError`, and the repetition of a 401 ([ADR-0016](docs/decisions/0016-the-kit-ships-adapters-for-axios-and-apollo.md)) | [#22](https://github.com/JSisques/react-kit/issues/22) |

## In other repositories

| Piece | Issue |
|---|---|
| A React application in scaffold, which tries the modules | [scaffold#26](https://github.com/JSisques/scaffold/issues/26) |

## Out of scope for now

Left out on purpose and kept here so they are not lost. Each one has an issue in the milestone [Later](https://github.com/JSisques/react-kit/milestone/2), but none is planned: it needs a project that asks for it and its own decisions first.

| Piece | Why it is out | What to do meanwhile | Issue |
|---|---|---|---|
| UI components | Each project has its own design | The UI package of the project, such as the one in [scaffold](https://github.com/JSisques/scaffold) | [#19](https://github.com/JSisques/react-kit/issues/19) |
| Next.js, SSR and Server Components | They add hydration, `'use client'` directives and tests on the server ([ADR-0004](docs/decisions/0004-the-kit-supports-react-19-on-the-client-only.md)) | Use the kit in client components only, without support | [#20](https://github.com/JSisques/react-kit/issues/20) |
| i18n | It needs its own module on i18next, with the texts of the common errors. Translating field errors also needs [ddd-kit#454](https://github.com/JSisques/ddd-kit/issues/454) | Translate in the application, by the `code` of the error | [#23](https://github.com/JSisques/react-kit/issues/23) |
| A wrapper of zustand | It would add nothing to `create()` ([ADR-0002](docs/decisions/0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md)) | Use zustand directly | [#24](https://github.com/JSisques/react-kit/issues/24) |
| Command and query buses | TanStack Query already handles cache, states and cancellation ([ADR-0002](docs/decisions/0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md)) | Call the use case from the hook | [#25](https://github.com/JSisques/react-kit/issues/25) |
