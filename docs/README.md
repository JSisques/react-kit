# @jsisques/react-kit — documentation

An npm library with the React hooks and providers that applications repeat, built on [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit). To use it in an application, start with the [README](../README.md) of the repository. These documents explain how it works inside.

## Start here

To work on the kit, run `pnpm install` and `pnpm check`.

- [Local setup](operations/local-setup.md): requirements, scripts and how to add a module
- [System context](architecture/c4-context.md): what surrounds the kit, and its modules
- [Glossary](glossary.md): what each term means here

## Modules

| Module | What it does | More |
|---|---|---|
| [http](features/http/README.md) | One client for REST and GraphQL | [Flows](features/http/flows.md) |
| [axios](features/axios/README.md) | Gives axios the errors and the 401 rule of the kit | |
| [apollo](features/apollo/README.md) | Gives Apollo Client the errors and the 401 rule of the kit | |
| [trpc](features/trpc/README.md) | A tRPC client with the errors and the 401 rule of the kit | |
| [composition](features/composition/README.md) | Gives the hooks the HTTP client and the logger | |
| [query](features/query/README.md) | Retries, keys and pages for TanStack Query | |
| [session](features/session/README.md) | Restores, renews and closes the session | [States](features/session/states.md), [flows](features/session/flows.md) |
| [errors](features/errors/README.md) | Logs the errors of React and shows a fallback | |
| [forms](features/forms/README.md) | Shows the errors of the server in a form | |
| [i18n](features/i18n/README.md) | Translates the errors by their code with i18next | |
| [theme](features/theme/README.md) | Shows the light or the dark theme. Only for the browser | |
| [list-state](features/list-state/README.md) | Keeps the state of a list in the URL, or in memory | [Flows](features/list-state/flows.md) |

## Security

- [Authentication](security/auth.md): where the tokens live, and what the backend has to do
- [Threat model](security/threat-model.md): risks, what covers them and what does not

## Operations

- [Error catalog](operations/errors.md): every failure, its cause and what is repeated
- [Release and publish](operations/release-and-publish.md): how a version reaches npm

## Decisions

The [list of ADRs](decisions/README.md) says why the kit is built this way. The [roadmap](../ROADMAP.md) says what is pending.

## Keeping this current

Each document, except this index and the list of ADRs, lists the code it describes (`sources`) and the commit where it was last checked (`verified`). When you change that code, update the document in the same pull request.

With the `architecture-docs` skill, `check` reports what is out of date and `update` corrects it.
