---
title: I18n
owner: JSisques
sources:
  - src/i18n/*.ts
verified: c54001c
status: current
---

# I18n

Translates the errors by their `code` with i18next. It has the texts in Spanish and English (`es`, `en`) and two functions, `translateError` and `translateIssues`. An example is in the [README](../../../README.md#i18n).

## Which text is shown

```mermaid
flowchart TB
    error["translateError(t, error)"]
    known{"ProblemDetailsError<br/>with a text for its code?"}
    text["The text of the code"]
    generic["The text of UNKNOWN_ERROR"]
    issues["translateIssues(t, error),<br/>for each problem"]
    issueKnown{"Does its code<br/>have a text?"}
    detail["The detail of the server"]
    error --> known
    known -->|"Yes"| text
    known -->|"No"| generic
    issues --> issueKnown
    issueKnown -->|"Yes"| text
    issueKnown -->|"No"| detail
```

A code has a text when the namespace `errors` has it in the language of the user or, if not, in the fallback language. In each language, the application writes its texts over the ones of the kit when it creates i18next.

`translateIssues` returns a new `ProblemDetailsError` with the translated problems. The rest is the same, except `cause` and `stack`, so log the original one.

## Codes

| Codes | Text of the kit |
|---|---|
| Any request, such as `NETWORK_ERROR`, `FORBIDDEN` or `VERSION_CONFLICT` | Yes |
| A value that a person writes, such as `FIELD_IS_REQUIRED` or `INVALID_EMAIL` | Yes |
| For developers: `HANDLER_NOT_FOUND`, `HANDLER_ALREADY_REGISTERED`, `UNIT_OF_WORK_NOT_ACTIVE`, `MESSAGE_REJECTED`, `INVALID_BOOLEAN`, `INVALID_FILTER_FIELD`, `INVALID_JSON`, `INVALID_NUMERIC_RANGE`, `INVALID_UUID` and `INVALID_VECTOR` | No |
| The filters and pages of a URL, `CRITERIA_ISSUE_CODE` of ddd-kit | No |

`src/i18n/en.ts` has the whole list. `es.ts` does not compile if a key is missing.

## Depends on / used by

- Uses: `ProblemDetailsError` of ddd-kit, and the types of i18next. The application passes `t`, so the kit does not load the library.
- Used by: the application. The result of `translateIssues` goes to [`setServerErrors`](../forms/README.md), and neither module imports the other.

## See also

ADR: [0017](../../decisions/0017-i18next-translates-the-errors-by-their-code.md)
