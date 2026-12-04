# Studio 2.0 — verified vertical slice

Baseline: 195bac25e77c214a0c16083b154e3ed4215543a9.

- Rust engine compiled to WebAssembly, deterministic 16/32-step rhythm generation with four styles, seeded variations, velocity and melodic bass.
- MIDI format 0, 480 PPQN, GM drums and bass, tempo, note duration and complete loop length.
- Browser adapter validates legacy and v2 JSON, supports manual agent import/export, and persists the current project plus up to 200 locally rated examples.
- Explicit preference toggle admits only ratings >=4; this is a deterministic heuristic, not model training.
- Live playback reads the latest pattern; length changes stop transport; audio resources are disposed on route exit.
- No cloud storage, agent RPC, audio recording, mastering, Core ML or ANE inference is included.

Build: install Rust with wasm32-unknown-unknown, Node 22+, then npm ci, npm test, npm run build. Generated Wasm is not committed. Test the actual browser and audio output separately; unit tests do not establish device audio acceptance.

## Verification 2026-12-04

On macOS arm64, rustc 1.100.1, Node 26.13.0:

- `npm run build`: Vite production bundle and strict TypeScript check passed.
- `npm test`: 5 Rust tests and 5 Node/Wasm tests passed, including 8,000 seed/style/track combinations, MIDI parsing, preference influence and adversarial import.
- `npm run test:browser`: isolated headless Chrome passed real Wasm boot, 32-step generation, rating persistence across reload and rejection of invalid import.
- `npm audit --omit=dev`: zero reported vulnerabilities at verification time.
- `git diff --check`: passed.

No physical audio-loopback, native ANE, Linux or independent cloud CI evidence. The browser test uses a local isolated profile and does not play audio.
