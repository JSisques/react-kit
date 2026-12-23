# Bootstrap react-kit

Define what `@jsisques/react-kit` does and start the repository with the same tooling as `@jsisques/nestjs-kit`.
The modules themselves are not part of this feature: each one has its own issue.

## Specs

- S1: "hacer como con nestjs-kit un kit especifico de react utilizando ddd-kit como base"
- S2: Architecture: "Hooks + casos de uso + TanStack Query"; "me gusta usar zustand para el tema estados"
- S3: Environment: "Solo cliente, React 19"
- S4: `@sisques-labs/react-kit`: "Lo reemplaza"
- S5: Transport: "Un cliente fetch para REST y GraphQL"
- S6: Release 0.1.0: `/http`, `/query`, `/forms`, `/list-state`, `/composition`, `/errors`, and `/session` "En la 0.1.0"
- S7: "Lo de fuera del kit añadelo al roadmap para no perderlo"
- S8: Session tokens: access token in memory, refresh token in an `httpOnly` cookie ("me parece bien lo que propons")
- S9: Reading a `Criteria` from the URL: "Crea la issue en ddd-kit para hacerlo"
- S10: The React application in scaffold comes after `/http`, `/composition` and `/query` ("ok")
- S11: "arranca la puesta en marcha": tooling, CI, release-please, README, roadmap, ADRs, one issue per module and the pull request

## Tasks

- [x] T1 (S1, S3, S11) Scaffold the package, CI, CodeQL, release-please, publish and Renovate. Inline.
- [x] T2 (S1-S8, S10) README, ROADMAP, ADRs and operations docs. Inline.
- [x] T3 (S9) Issue in ddd-kit. Inline.
- [x] T4 (S6, S11) GitHub settings, labels, milestones and issues. Inline.
- [x] T5 (S11) Pull request, CI and branch protection as in nestjs-kit. Inline.

## Log

- L1 (user, verbatim): "Te explico la idea de este proyecto, es hacer como con nestjs-kit un kit especifico de react utilizando ddd-kit como base, ayudame a definirlo bien antes de hacer nada"
- L2 (user, verbatim): "Lo unico, me gusta usar zustand para el tema estados"
- L3 (user decisions): S2-S6, chosen from two questionnaires. First consumer: "scaffold que es un template aunque gardenia ya tiene cosas mira gardenia-web de sisques labs"
- L4 (user, verbatim): "Lo de fuera del kit añadelo al roadmap para no perderlo, sobre los puntos abiertos: 1. me parece bien lo que propons. 2. Crea la issue en ddd-kit para hacerlo. 3. ok y si arranca la puesta en marcha"
- L5: `main` starts with a minimal commit so the scaffold goes through a pull request. T1 is `2ad0cef`; `pnpm check` passes. happy-dom instead of jsdom, whose current version needs Node.js 22.22 or later.
- L6: T3 is https://github.com/JSisques/ddd-kit/issues/449. T4 created issues #1 to #7, the module labels and the milestones "Release 0.1.0" and "Later". Scaffold already had its own issue for the React application, scaffold#26, so none was added.
- L7: Two slices, the scaffold (T1) and the documentation (T2), in one pull request, as in nestjs-kit.
- L8: Native review of `main..41f8215` approved with five advisory findings, and independent verification found no blockers. Both asked for the rule that keeps the `0.1.0` release pull request open; it is now in the release guide. Left as they are, because ddd-kit and nestjs-kit share them: Renovate automerge, and `npm@latest` in `publish.yml`.
- L9: T5: the first CI run failed in `pnpm install --frozen-lockfile`. The lockfile had been written with `pmOnFail=ignore`, which leaves out `packageManagerDependencies`. It was written again without that setting, and the section is identical to the one of nestjs-kit.
- L10: T5 done: pull request #8 with CI and CodeQL green on `d1c3697`, on Node.js 20.19.0, 22.13.0, 24.0.0 and 26. `main` has the same protection as nestjs-kit. Merging is the decision of the owner.
