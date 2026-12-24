---
title: "ADR-0004: The kit supports React 19 on the client only"
owner: JSisques
sources:
  - package.json
  - vitest.config.ts
verified: 69ef31c
status: current
---

# ADR-0004: The kit supports React 19 on the client only

- **Status:** Accepted. [ADR-0015](0015-the-kit-supports-react-native.md) replaces the part about React Native
- **Date:** 2026-12-23

## Decision

The kit supports React 19 in applications that render in the browser, such as a Vite application or an Astro island, and ships ESM only. Next.js, server rendering, Server Components and React Native are out of scope for now.

## Context

Server rendering would add hydration, `'use client'` directives and tests on the server to every module. The first application that will use the kit renders on the client.

The tests run in happy-dom because the current jsdom does not support Node.js 20, which the kit is built and tested on.

## Consequences

- A project on React 18 has to upgrade before it uses the kit.
- The kit may work in client components of Next.js, but nothing checks it.
- `engines` covers the Node.js versions that build and test the kit, the same as ddd-kit. The code itself runs in the browser.
