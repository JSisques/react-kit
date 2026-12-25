---
title: "ADR-0012: Server errors go to the field with the same name"
owner: JSisques
sources:
  - src/forms/set-server-errors.ts
verified: 69ef31c
status: current
---

# ADR-0012: Server errors go to the field with the same name

- **Status:** Accepted. [ADR-0017](0017-i18next-translates-the-errors-by-their-code.md) changes the last consequence
- **Date:** 2026-12-23

## Decision

| What | Decision |
|---|---|
| Shape | `/forms` is one function, `setServerErrors`, not a hook |
| Field | An error goes to the rendered field with the same name, such as `items.0.sku`. There is no mapping |
| Other errors of the response | The rest go to `errors.root.server` |
| Text | The form shows the text of the server |

## Context

ddd-kit names nested fields and lists as react-hook-form does.

react-hook-form keeps an error set on a name that no input shows, so the user would not see it. A field of a hidden step or a removed input is in the same case.

Translating depends on the i18n library of each project.

## Consequences

- The kit uses `control._fields`, `control._names` and `control._formState`, which react-hook-form does not document: to know if a field is rendered, and to keep the errors of a list in an array, so they move with its items. The tests cover it on the lowest and the current version.
- The lowest version is 7.55, the first one that marks a `useFieldArray` with `rules` as removed when it leaves the screen.
- A form with other names than the server sees its errors as form errors.
- The application translates the errors, if it needs to.
