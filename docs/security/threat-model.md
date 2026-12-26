---
title: Threat model (STRIDE)
owner: JSisques
sources:
  - src/session/create-session.ts
  - src/http/create-http-client.ts
  - src/axios/add-problem-details.ts
  - src/apollo/create-problem-details-link.ts
  - src/trpc/create-problem-details-client.ts
  - src/errors/log-error.ts
  - src/list-state/use-list-state.ts
  - .github/workflows/*.yml
  - renovate.json
verified: f2d838a
status: current
---

# Threat model

It covers the library and how it is published. Each application needs its own model for its backend and its screens.

```mermaid
flowchart LR
    other["Another site"]
    subgraph page["Origin of the application"]
        script["Scripts of the page"]
        kit["react-kit"]
        tab["Other tabs"]
    end
    api["Backend"]
    url["URL that someone shares"]
    log["Logs of the application"]
    npm["npm"]
    ci["GitHub Actions"]
    other -->|"Forged request"| api
    script -->|"Reads the store"| kit
    tab -->|"Lock and notices"| kit
    url -->|"Filters and sorts"| kit
    kit -->|"Tokens and data"| api
    kit -->|"Errors"| log
    ci -->|"Publishes"| npm
```

| Boundary | Threat (STRIDE) | Example | Mitigation in place | Gap or action |
|---|---|---|---|---|
| Script → session | Information disclosure | An XSS reads a token | The access token is only in memory, and the refresh token is in an `HttpOnly` cookie ([ADR-0007](../decisions/0007-the-access-token-stays-in-memory.md)) | An XSS can still read the access token from memory and send requests while the page is open. The application has to prevent the XSS |
| Device → session (React Native) | Information disclosure | The refresh token is read from the storage of the device | The kit never sees it. The port keeps it in secure storage ([ADR-0015](../decisions/0015-the-kit-supports-react-native.md)) | The kit cannot check where the port keeps it |
| Another site → backend | Spoofing | A forged request refreshes or signs out (CSRF) | None in the kit | The backend applies the rules of [ADR-0014](../decisions/0014-the-server-decides-when-the-session-ends.md) |
| Tab → backend | Denial of service | Two tabs send the same refresh token, and the server takes it as stolen | `createQueue` uses Web Locks | Without HTTPS there are no Web Locks. The requests of one tab wait for each other in memory, but the tabs do not wait for each other |
| Tab → tab | Denial of service | Another script of the origin sends `closed` or holds the lock | The message carries no token and can only close the session | Every application on one origin shares the lock and the channel. Use one origin per application |
| Tab → tab | Denial of service | A session request that hangs stops the next ones: in every tab with Web Locks, and in its own tab without them | None in the kit | The port sets a time limit, as the [README](../../README.md#session) shows |
| Previous user → next user | Information disclosure | The next user sees cached data | Closing the session, and signing in, empty the query cache | A mutation still running can write in the cache again with `setQueryData` |
| Previous user → next user | Elevation of privilege | A 401 of the previous user is repeated with the token of the next one | None | Known limit, accepted in [ADR-0014](../decisions/0014-the-server-decides-when-the-session-ends.md) |
| URL → list | Tampering | A link carries a field that is not allowed | `useListState` leaves out what the `fields` registry does not allow, and reports it in `issues` | The backend has to validate the criteria too |
| Backend → application | Tampering | A response does not have the expected shape | None. The type is trusted ([ADR-0008](../decisions/0008-how-http-reports-failures-and-repeats-a-401.md)) | The application validates what it cannot trust |
| Kit → logs | Information disclosure | An error with personal data reaches the logs | `logError` passes the whole `error`. A network error of `/axios` has no headers or body of the request in its `cause` | The `ILogger` of the application removes what must not be stored |
| CI → npm | Spoofing | A stolen npm token publishes a version | `publish.yml` publishes with OIDC, so it stores no npm token | None |
| Dependencies → CI | Tampering | A compromised action or tool changes the package | The lockfile is frozen, and CodeQL scans the code and the workflows. Actions are pinned to commits, and `publish.yml` pins the exact Node.js version, which fixes npm. Renovate merges two kinds of update on its own: minor and patch, after 3 days, and the lockfile. A person merges major and workflow updates ([release and publish](../operations/release-and-publish.md#dependency-updates)) | `publish.yml` runs tests and lint in the same job that can publish. The lockfile has only the one-day wait of pnpm |
