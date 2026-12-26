---
title: "ADR-0020: The theme is a class that the kit puts in html"
owner: JSisques
sources:
  - src/theme/*.ts
verified: 6f738ca
status: current
---

# ADR-0020: The theme is a class that the kit puts in html

- **Status:** Accepted
- **Date:** 2026-12-26

## Decision

`/theme` decides which theme the page shows and puts the class `dark` in `<html>`, where `ui-kit` reads it. The colors stay in `ui-kit` and in the application, as in [ADR-0018](0018-the-ui-components-live-in-their-own-package.md).

| Case | Decision |
|---|---|
| Options of the user | `light`, `dark` and `system`, which is the first one. The user can go back to `system` |
| Who puts the class | `createTheme`, outside React. It does not depend on a component being on the page |
| Where the choice is saved | In `localStorage`, as plain text. The key is `theme`, and the application can change it |
| Flash of the light theme before the application starts | A script that the application copies from the README to its `index.html` |
| React Native | Not supported: it has no `<html>`, `matchMedia` or `localStorage` |

## Context

Each application wrote this logic again, with gaps: the class depended on a button, and neither the system nor the other tabs were followed.

| Option | Why it was not chosen |
|---|---|
| `next-themes` | One more dependency, made for rendering in the server, which this kit does not support |
| In `ui-kit` | It only ships components |
| `persist` of zustand | It saves an object with a version, which the script of `index.html` would have to know, and it does not follow the other tabs by itself |

## Consequences

- The script repeats the key and the rule of the kit. An application that changes `storageKey` changes it there too.
- The saved format is part of the API: changing it breaks the copied scripts.
- Two applications on the same origin share the choice unless they use different keys.
