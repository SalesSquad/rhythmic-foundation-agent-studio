# rhythmic-foundation-agent-studio

A browser music studio that turns a text prompt into drum and bass patterns and song arrangements, renders WAV and MIDI
in Rust compiled to WebAssembly, and ranks variants by the user's ratings. No neural audio generation: the "neural
engine" wording in `README.md` means exported rating data and a small linear preference ranker.

This is one of six `SalesSquad/rhythmic-foundation*` repositories, none of which imports code from another:
`rhythmic-foundation` holds the concept text, `-app` stack notes, `-visuals` image prompts, `-ui` a router demo,
`-studio` a small step sequencer and `-agent-studio` the furthest developed music studio.

## Check

In the repository root, with Node 26, Rust (stable, 1.100.1 is used) and the target `wasm32-unknown-unknown`:

```sh
npm ci
npm test
npm run build
```

`npm test` runs the Rust tests, builds the Wasm and runs the Node tests. `npm run test:browser` needs Chrome
(`CHROME_BIN`) and is not part of the portfolio check. `native/axiom-preference/` needs a pinned Axiom checkout or a
Mac with Swift and is not checked either; see `docs/QUALIFICATION.md`.

## Where things are

- `engine/src/` is the Rust engine; `scripts/build-engine.sh` writes `public/rhythmic_engine.wasm`, which is not
  committed. So `vite` alone, without that script, has no engine.
- `src/engine.ts`, `src/production.ts`, `src/audio-worker.ts` and `src/pcm-contract.ts` are the browser side of the
  Wasm boundary; `src/composition.ts` holds the arrangement format.
- `src/routes/` holds the pages; `src/routeTree.gen.ts` is generated and not committed.

## What to know

- `docs/STUDIO-V2.md`, `docs/STUDIO-V3.md`, `docs/PRODUCTION-V4.md` and `docs/PCM-BOUNDARY-V5.md` record what each step
  did and did not prove. Results written there belong to the commits they name, not to the current one.
- Only the local Wasm CPU route renders audio. The native, Metal and ANE routes in `src/routing.ts` are not connected.

<!-- agent-layout:entry:v1 -->
Read the [project agent guide](docs/agent/README.md) for ownership, implementation paths, checks and research handoff.
<!-- agent-layout:entry:end sha256=60ce9be3bafb1a943322cf7408e80073d1a46ad240d13fa86437f6a760d408c3 -->
