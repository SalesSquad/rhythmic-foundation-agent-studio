<!-- agent-layout:map:v1 -->
# Agent guide for SalesSquad/rhythmic-foundation-agent-studio

## Purpose and ownership

This guide covers work in `SalesSquad/rhythmic-foundation-agent-studio`.
A browser pattern and rating prototype.
Start with the project description in [`README.md`](../../README.md).
Confirm the responsible maintainer through the current project assignment or pull request.

## Source map

- Project contents — [`src`](../../src).
- Project documents — [`NEURAL-ENGINE.md`](../../NEURAL-ENGINE.md).
- Project definition — [`package.json`](../../package.json), [`index.html`](../../index.html).

## Develop and verify

Read [`README.md`](../../README.md) before selecting a change.
Choose a focused check from [`package.json`](../../package.json) and record the exact command and result.

## Research and handoff

Check prior issues, pull requests, source material and verified results before repeating work. Keep private inputs with their authorized owner. Record the source revision, result, evidence and remaining limits in the current task or pull request.
<!-- agent-layout:map:end sha256=411abe68ee97ba23cbdf1785481cd67fd8925f3c680713fc8280f9c099f00d2f -->


## Project-specific routes

- [`package.json`](../../package.json): declared Vite and TypeScript scripts.
- [`src/main.tsx`](../../src/main.tsx): browser entry and route setup.
- [`src/routes/index.tsx`](../../src/routes/index.tsx): primary product route.

**Verification and limits**

- The source declares `npm run dev` and `npm run build`.
- A lockfile and checked-in TypeScript project configuration were not found. Treat clean build and generated routing as unqualified until reproduced.

Verify local pattern choices and manual JSON export. Rating data in component state is not persistent training, ANE execution or a live agent endpoint.

## Studio V2

The Rust/Wasm engine is `engine/src/lib.rs`; browser boundary is `src/engine.ts`. Build via `scripts/build-engine.sh`. Run `npm ci && npm test && npm run build`. See [Studio V2](../STUDIO-V2.md) for scope and device verification limits.

## Studio V3

Read [Studio V3](../STUDIO-V3.md). Composition Rust core: `engine/src/composition.rs`; Music IR and revision-guarded edit boundary: `src/composition.ts`; product route: `src/routes/arrangement.tsx`. Test with `npm test && npm run build && npm run test:browser`.

## Production V4 candidate

Read [production scope](../PRODUCTION-V4.md); core `engine/src/production.rs`, browser boundary `src/production.ts`, worker `src/audio-worker.ts`, route policy `src/routing.ts`. Do not claim V4 acceptance from V3 evidence.
