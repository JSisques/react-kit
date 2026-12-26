# Roadmap

What is pending in the kit. The decisions behind it are in the [ADRs](docs/decisions/README.md).

When a piece is planned, add it to a release with its issue. When its release is on npm, remove it from here.

## Release 0.2.0

| Piece | Issue |
|---|---|
| `/axios` and `/apollo`: their failures as `ProblemDetailsError`, and the repetition of a 401 ([ADR-0016](docs/decisions/0016-the-kit-ships-adapters-for-axios-and-apollo.md)) | [#22](https://github.com/JSisques/react-kit/issues/22) |
| `/i18n`: the texts of the common errors in Spanish and English, on i18next ([ADR-0017](docs/decisions/0017-i18next-translates-the-errors-by-their-code.md)) | [#23](https://github.com/JSisques/react-kit/issues/23) |

## Release 0.3.0

| Piece | Issue |
|---|---|
| `/theme`: the light or dark theme, from the system or chosen by the user ([ADR-0020](docs/decisions/0020-the-theme-is-a-class-that-the-kit-puts-in-html.md)) | [#45](https://github.com/JSisques/react-kit/issues/45) |
| `/trpc`: a tRPC client whose failures are a `ProblemDetailsError`, and the repetition of a 401 ([ADR-0021](docs/decisions/0021-trpc-gets-a-client-not-a-link.md)) | [#49](https://github.com/JSisques/react-kit/issues/49) |

## In other repositories

| Piece | Issue |
|---|---|
| `@jsisques/ui-kit`: the UI components, with themes ([ADR-0018](docs/decisions/0018-the-ui-components-live-in-their-own-package.md)) | [ui-kit](https://github.com/JSisques/ui-kit) |
| A React application in scaffold, which tries the modules | [scaffold#26](https://github.com/JSisques/scaffold/issues/26) |

## Out of scope for now

Left out on purpose and kept here so they are not lost. Each one has an issue in the milestone [Later](https://github.com/JSisques/react-kit/milestone/2), but none is planned: it needs a project that asks for it and its own decisions first.

| Piece | Why it is out | What to do meanwhile | Issue |
|---|---|---|---|
| Next.js, SSR and Server Components | They add hydration, `'use client'` directives and tests on the server ([ADR-0004](docs/decisions/0004-the-kit-supports-react-19-on-the-client-only.md)) | Use the kit in client components only, without support | [#20](https://github.com/JSisques/react-kit/issues/20) |
| A wrapper of zustand | It would add nothing to `create()` ([ADR-0002](docs/decisions/0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md)) | Use zustand directly | [#24](https://github.com/JSisques/react-kit/issues/24), closed as not planned |
| Command and query buses | TanStack Query already handles cache, states and cancellation ([ADR-0002](docs/decisions/0002-hooks-and-use-cases-with-tanstack-query-and-zustand.md)), and without use cases they have nothing to send ([ADR-0019](docs/decisions/0019-hooks-call-the-api-without-use-cases.md)) | Call the api from the hook | [#25](https://github.com/JSisques/react-kit/issues/25), closed as not planned |
