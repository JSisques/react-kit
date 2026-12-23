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

- [ ] T1 (S1, S3, S11) Scaffold the package, CI, CodeQL, release-please, publish and Renovate. Inline.
- [ ] T2 (S1-S8, S10) README, ROADMAP, ADRs and operations docs. Inline.
- [ ] T3 (S9) Issue in ddd-kit. Inline.
- [ ] T4 (S6, S11) GitHub settings, labels, milestones and issues. Inline.
- [ ] T5 (S11) Pull request, CI and branch protection as in nestjs-kit. Inline.

## Log

- L1 (user, verbatim): "Te explico la idea de este proyecto, es hacer como con nestjs-kit un kit especifico de react utilizando ddd-kit como base, ayudame a definirlo bien antes de hacer nada"
- L2 (user, verbatim): "Lo unico, me gusta usar zustand para el tema estados"
- L3 (user decisions): S2-S6, chosen from two questionnaires. First consumer: "scaffold que es un template aunque gardenia ya tiene cosas mira gardenia-web de sisques labs"
- L4 (user, verbatim): "Lo de fuera del kit añadelo al roadmap para no perderlo, sobre los puntos abiertos: 1. me parece bien lo que propons. 2. Crea la issue en ddd-kit para hacerlo. 3. ok y si arranca la puesta en marcha"
