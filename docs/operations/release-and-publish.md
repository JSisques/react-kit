---
title: "Release and publish"
owner: JSisques
sources:
  - .github/workflows/publish.yml
  - .github/workflows/release-please.yml
  - release-please-config.json
  - renovate.json
verified: 69ef31c
status: current
---

# Release and publish

Versioning and publishing are separate steps, as in ddd-kit: release-please creates the GitHub release, and `publish.yml` ships its tag to npm.

## One-time setup

This is done: `0.1.0` was published to npm on 2026-12-24 by `publish.yml`. To repeat it, both steps need the owner's accounts:

1. Add the repository secret `RELEASE_PLEASE_TOKEN`: a fine-grained token for this repository with write access to contents, issues and pull requests. A release created with the default `GITHUB_TOKEN` would not trigger `publish.yml`.
2. Configure the npm trusted publisher of `@jsisques/react-kit` for the repository `JSisques/react-kit` and the workflow `publish.yml`. If npm only offers this for a package that already exists, publish the first version by hand: in a clean clone at its tag, run `pnpm install --frozen-lockfile`, `pnpm check` and `npm publish --access public`. `publish.yml` skips a version that is already on npm.

## Release

1. Every push to `main` runs `release-please.yml`. It opens or updates a release pull request once there is a commit that changes the version: `feat`, `fix`, `perf` or a breaking change.
2. Merging that pull request creates the tag and the GitHub release.
3. The release triggers `publish.yml`, which runs `pnpm check` and publishes with OIDC. To repeat it, run the workflow by hand with the tag. If the fault is in `publish.yml`, merge the fix into `main` first and run it from `main`: rerunning the failed run uses the old file.

Pull requests are squashed, so their title is the commit that release-please reads. Mark a breaking change in the title with `!`, for example `feat(query)!: ...`. While the version is `0.x` it bumps the minor version.

## Dependency updates

Renovate opens the updates on Mondays. Except for the lockfile, it waits three days after each version comes out, which gives time to find out that a version is malicious.

| Update | Who merges it |
|---|---|
| Minor and patch of a library or of pnpm | Renovate, when the required checks pass |
| Major | A person |
| Actions and Node.js of the workflows | A person, because `publish.yml` and `release-please.yml` can publish or write in the repository |
| Lockfile | Renovate, when the required checks pass. pnpm leaves out versions of less than one day |

With three update pull requests open, Renovate opens no more of those that wait for a person. The ones it merges itself have no such limit.

Pin every action to a commit, with its version in a comment. `publish.yml` also pins the exact version of Node.js, which fixes the version of npm that publishes.

The `check` job of `ci.yml` uses the same version of Node.js as `publish.yml`, so the pull request finds a version that breaks the install, the tests or the build. Only a release runs `npm publish`. Change both together.

## Verify

The `publish` run is green and `npm view @jsisques/react-kit version` prints the new version.
