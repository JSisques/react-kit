# ADR-0012: Server errors go to the field with the same name

- **Status:** Accepted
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

- To know if a field is rendered, the kit reads `control._fields` and `control._names`, which react-hook-form does not document. The tests cover it on the lowest and the current version.
- A form with other names than the server sees its errors as form errors.
- The application translates the errors, if it needs to.
