---
title: Theme
owner: JSisques
sources:
  - src/theme/*.ts
verified: 6f738ca
status: current
---

# Theme

Decides if the page shows the light or the dark theme, and puts the class `dark` in `<html>`. It is one function, `createTheme`, in `src/theme/create-theme.ts`. It is only for the browser. Its API and an example are in the [README](../../../README.md#theme).

## Components (C4 level 3)

```mermaid
flowchart LR
    app["Application"]
    subgraph theme["/theme"]
        create["createTheme"]
        store["Theme store"]
    end
    system["prefers-color-scheme<br/>(browser)"]
    storage["localStorage<br/>(browser)"]
    html["Class dark of html"]
    app -->|"setPreference, toggle"| create
    app -->|"Reads the theme"| store
    system -->|"Tells its changes"| create
    storage -->|"Gives the choice, also of other tabs"| create
    create -->|"Saves the choice"| storage
    create -->|"Writes the state"| store
    store -->|"Each change sets"| html
```

The store has two values. `preference` is what the user chose: `light`, `dark` or `system`. `theme` is what the page shows, and comes from the system while the preference is `system`.

| What happens | What it does |
|---|---|
| Nothing is saved, or the value is not valid | The preference is `system` |
| The system changes | The theme changes only if the preference is `system` |
| Another tab changes the choice, or empties the storage | Reads the storage again |
| `localStorage` cannot be read or written | The choice is only in memory, in this tab |

`createTheme` subscribes to the browser and never unsubscribes, so the class is right even if no component reads the store. That is why it is called once.

## Depends on / used by

- Uses: zustand, `matchMedia`, `localStorage` and the `storage` event.
- Used by: the application. [`ui-kit`](https://github.com/JSisques/ui-kit) has the colors and reads the class.

## See also

ADR: [0020](../../decisions/0020-the-theme-is-a-class-that-the-kit-puts-in-html.md)
