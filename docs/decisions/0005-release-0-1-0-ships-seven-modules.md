# ADR-0005: Release 0.1.0 ships seven modules

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

Release `0.1.0` ships `/http`, `/composition`, `/query`, `/session`, `/errors`, `/forms` and `/list-state`, in the order of the [roadmap](../../ROADMAP.md) and with one pull request each. The release waits until all of them are merged.

A React application in [scaffold](https://github.com/JSisques/scaffold/issues/26) tries the API of the first modules before `/session`, `/forms` and `/list-state` are built.

While the version is `0.x`, any minor release may break the API, as long as the `CHANGELOG` says so.

## Context

`gardenia-web` shows where the need is real: 18 queries and 38 mutations with literal keys and untyped errors, and its own session refresh. It has no dependency injection, error boundary or server field errors, so `/composition`, `/errors` and `/forms` are new patterns and start with the smallest API.

## Consequences

- It is a large first release, and nothing is on npm until it is complete.
- `/list-state` goes last because it waits for [ddd-kit#449](https://github.com/JSisques/ddd-kit/issues/449). That issue can delay the release.
