---
title: Glossary
owner: JSisques
sources:
  - src/**/*.ts
  - src/**/*.tsx
verified: f2d838a
status: current
---

# Glossary

| Term | Meaning | Not to be confused with | In code |
|---|---|---|---|
| Access token | Authorizes each request. It lives only in memory | Refresh token | `SessionState.accessToken` |
| Refresh token | What the server uses to give a new access token. In the browser it travels in an `HttpOnly` cookie. In React Native the port keeps it in secure storage. The kit never sees it | Access token | None |
| Session port | The three requests that the application implements: sign in, refresh and sign out | The session, which calls them | `ISessionPort` |
| Restoring | The application has started and nobody knows yet if there is a session | Signed out | `SessionState.status` |
| Generation | Counter that changes when the session closes, so an older refresh cannot open it again | A version of the token | `generation` in `create-session.ts` |
| Adapter | `/axios`, `/apollo` or `/trpc`: connects a client of the application to `ProblemDetailsError` and to the repetition of a 401 | The adapter of the router, `IListUrl`, which the application writes | `addProblemDetails`, `createProblemDetailsLink`, `createProblemDetailsClient` |
| Dependencies | What the application builds and gives to its hooks: the HTTP client and the logger | npm dependencies | `createComposition` |
| Criteria | The filters, sorts and page of a list. ddd-kit defines it | The query string, which is its text form | `Criteria` of ddd-kit |
| Requested criteria | The criteria of the last change, ahead of the URL while the router navigates | `criteria`, which is what the URL says | `IListState.requestedCriteria` |
| Issue (list) | Why a wrong parameter of the URL was left out | An issue of a `ProblemDetailsError` | `IListState.issues` |
| Issue (error) | One problem of a request that the server rejected, with or without a field | An issue of the URL | `ProblemDetailsError.issues` of ddd-kit |
| Scope | What separates data that must not mix, such as the tenant. It goes in every query key | The params of a list | `createQueryKeys(resource, scope)` |
| Problem details | The format of the errors of a REST API (RFC 9457). The kit turns the failures of a request into its error class, with [some exceptions](operations/errors.md#failed-requests) | A network error, which has the same class and `status` 0 | `ProblemDetailsError` of ddd-kit |
| Correlation id | Identifies a request of `/http`, or of `/trpc` with `httpLinkOptions`. It stays the same when a 401 repeats the request. `/axios` and `/apollo` do not add it | Idempotency key | `x-correlation-id` |
| Idempotency key | Lets the server recognize a repeated command. It is sent only when the application gives one | Correlation id | `Idempotency-Key` |
| Preference (theme) | What the user chose: `light`, `dark` or `system` | The theme, which is what the page shows: `light` or `dark` | `IThemeState.preference` |
| Server error (form) | An error of the backend shown in the form, with type `server` | A validation error of react-hook-form | `setServerErrors` |
