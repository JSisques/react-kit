---
title: "Local setup"
owner: JSisques
sources:
  - package.json
  - tsconfig.json
  - vitest.config.ts
  - .github/workflows/ci.yml
verified: f2d838a
status: current
---

# Local setup

## Prerequisites

| Tool | Version | Source |
|---|---|---|
| Node.js | `^20.19.0 \|\| ^22.13.0 \|\| >=24` (CI uses 26, and the lowest version of each line) | `package.json:engines`, `.github/workflows/ci.yml` |
| pnpm | `12.30.1` | `package.json:packageManager` |

## Install and check

```sh
pnpm install
pnpm check
```

`pnpm check` is what CI runs. It chains these scripts and stops at the first failure:

| Script | Does |
|---|---|
| `typecheck` | Type-checks `src`, `tests` and `vitest.config.ts` |
| `lint` | Lints with `@jsisques/eslint-config/react`; any warning fails |
| `test` | Runs every test once: the project `browser` in happy-dom, and `react-native` without a DOM and with the web APIs of React Native |
| `build` | Compiles `src` without specs to `dist`. It does not empty `dist` first |

`pnpm install` warns that `eslint-plugin-react` and `eslint-plugin-jsx-a11y` do not declare support for ESLint 10. The shared configuration adapts them. On Node.js 20 it also warns that Vitest 5 and i18next 27 do not declare support for that version; CI checks that the tests still run there.

If CI fails with `Cannot update packageManagerDependencies`, the lockfile was written with the `pmOnFail=ignore` setting of pnpm, which leaves out the pnpm version. Run `pnpm install --lockfile-only --config.pmOnFail=download` and commit the lockfile.

The tests of React Native are in `tests/react-native`. Its `setup.js` replaces the web APIs of Node.js with those of React Native, and answers for the native side. `pnpm vitest run --project react-native` runs only them.

CI repeats the check on the lowest version of each Node.js line in `engines`. The `check-lowest-peers` job repeats it on the lowest versions in `peerDependencies`, without `/trpc`, which needs a later ddd-kit. `check-lowest-peers-trpc` checks that module on its own lowest versions. Change the matrix of `ci.yml` when `engines` changes, change those jobs when a peer range changes, and add every new job to the `needs` of `ci-ok`, the job that the branch protection of `main` requires. CodeQL runs in its own workflow and is required apart.

## Add a module

1. Create `src/<module>/` with an `index.ts` that exports its public API, and put the tests next to the code (`*.spec.ts` or `*.spec.tsx`). Add one to `tests/react-native` too, unless the module is only for the browser.
2. Add the subpath to `exports` in `package.json`.
3. Add its third-party libraries to `peerDependencies`, marked as optional in `peerDependenciesMeta`, and to `devDependencies` ([ADR-0003](../decisions/0003-one-package-with-a-subpath-per-module.md)).
4. Update the module table of the [README](../../README.md) and the [roadmap](../../ROADMAP.md).
