---
title: Forms
owner: JSisques
sources:
  - src/forms/*.ts
verified: 69ef31c
status: current
---

# Forms

Shows the errors of the server in a form of react-hook-form. It is one function, `setServerErrors`, in `src/forms/set-server-errors.ts`. An example is in the [README](../../../README.md#forms).

## Where each error goes

```mermaid
flowchart TB
    start["setServerErrors(form, error)"]
    known{"ProblemDetailsError<br/>with issues?"}
    none["Returns false<br/>and changes nothing"]
    field{"Does it name<br/>a field?"}
    mounted{"Is the field<br/>rendered?"}
    list{"Is it a list of<br/>useFieldArray?"}
    root["errors.root.server"]
    listError["errors.LIST.root"]
    fieldError["errors.FIELD"]
    start --> known
    known -->|"No"| none
    known -->|"Yes, for each error"| field
    field -->|"No"| root
    field -->|"Yes"| mounted
    mounted -->|"No"| root
    mounted -->|"Yes"| list
    list -->|"Yes"| listError
    list -->|"No"| fieldError
```

Every error that is set has the type `server`. Several messages for one place are joined with a line break.

A list counts as rendered only when its `useFieldArray` has `rules`. Without them, its errors go to `errors.root.server`.

## Depends on / used by

- Uses: `ProblemDetailsError` of ddd-kit, which groups the errors by field, and react-hook-form.
- Used by: the `onError` of a mutation in the application. To translate the errors, it passes them first through [`translateIssues`](../i18n/README.md).

The function reads `control._fields`, `control._names` and `control._formState`, which react-hook-form does not document. An update of that library can break it, so CI tests the lowest supported version and the one in the lockfile.

## See also

ADR: [0012](../../decisions/0012-server-errors-go-to-the-field-with-the-same-name.md)
