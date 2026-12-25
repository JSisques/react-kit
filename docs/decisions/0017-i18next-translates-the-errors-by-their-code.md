---
title: "ADR-0017: i18next translates the errors by their code"
owner: JSisques
sources:
  - package.json
  - src/i18n/*.ts
verified: c54001c
status: current
---

# ADR-0017: i18next translates the errors by their code

- **Status:** Accepted
- **Date:** 2026-12-25

## Decision

`/i18n` ships the texts of the common errors in Spanish and English, and two functions that translate an error with the `t` of [i18next](https://www.i18next.com). This changes the consequence of [ADR-0012](0012-server-errors-go-to-the-field-with-the-same-name.md) that left the translation of the field errors to the application.

| Case | Decision |
|---|---|
| Library | i18next, an optional peer. The application creates its instance, and connects react-i18next if it uses it |
| Where the texts go | In the namespace `errors`, with the `code` as the key. The application spreads the texts of the kit and writes its own after them |
| Codes with a text | The general ones, and those of a value that a person writes, such as `INVALID_EMAIL` |
| Codes without a text | The ones for developers, such as `HANDLER_NOT_FOUND`, and the ones of the filters and pages of a URL |
| Error with an unknown code | A generic text, the one of `UNKNOWN_ERROR` |
| Problem of a field with an unknown code or without one | The `detail` of the server |

## Context

A hook of the kit would save one line in a component, and would add react-i18next as a peer. It would not work outside a component, such as in the `onError` of a mutation.

i18next looks for a key in every language of a namespace before the next namespace. With the texts of the kit in their own namespace, the fallback language of the application would win over the kit in the language of the user. In one namespace, the order is the application, the kit and the fallback language.

The `detail` of an error is in the language of the server and can have internal data, such as an identifier. The one of a field is different: it usually comes from a validation schema, and says what to correct. ddd-kit does not send the values of a rule, such as a minimum length, so only the `detail` has them.

## Consequences

- The namespace is always `errors`. An application that uses that name for something else has to move it.
- A field can show a text in the language of the server. The application avoids it with a text for that code.
- The problems of a request have a `code` from ddd-kit 0.6, on the server and in the application. With 0.5 they show the `detail`.
- A new code of ddd-kit shows the generic text until the kit or the application adds one.
- `/forms` does not know about i18next: it shows the texts of the error it receives, translated or not.
