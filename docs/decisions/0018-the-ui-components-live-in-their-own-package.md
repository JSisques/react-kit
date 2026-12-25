---
title: "ADR-0018: The UI components live in their own package"
owner: JSisques
sources: # none: this decision keeps code out of the kit
verified: 9f20d6e
status: current
---

# ADR-0018: The UI components live in their own package

- **Status:** Accepted
- **Date:** 2026-12-25

## Decision

The components that applications repeat go in a new package, [`@jsisques/ui-kit`](https://github.com/JSisques/ui-kit). This kit still ships none, as [ADR-0001](0001-the-kit-connects-ddd-kit-to-react.md) says.

| Piece | Goes in |
|---|---|
| Logic without markup: hooks, providers, adapters | `react-kit` |
| Components with styles, some of them connected to `react-kit` | `ui-kit` |
| The theme, and the components of one product | The application |

`ui-kit` depends on `react-kit`, never the other way round.

## Context

Several applications will need the same buttons, tables and forms. These were the options:

| Option | Why it was not chosen |
|---|---|
| Copy the components into each project, from a template or a shadcn registry | A bug has to be fixed again in every project that has the copy |
| `/ui` in this kit | A visual change would release a version of the whole kit, and applications without a DOM, such as those in React Native, would get styles they cannot use |
| No shared components | Every application writes them again |

With a package, a bug is fixed and tested once, and Renovate opens the update in each project.

## Consequences

- Each project still has to merge the update, and a breaking change in `ui-kit` reaches all of them.
- An application that needs a very different component writes its own.
- A component that needs new logic gets it from a hook of this kit, added here first.
