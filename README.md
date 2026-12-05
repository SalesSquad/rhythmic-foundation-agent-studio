# Agent-Native Music Studio + Neural Engine Teaching

Suno-inspired browser music studio where **humans, agents, and neural engines** create and learn music.

## Features
- Text prompt → structured 16-step multi-track pattern
- Tone.js playback (kick, snare, hi-hat, bass)
- **Teach loop**: rate patterns 1–5 and save them
- Export training data for neural engines and Apple Neural Engine (ANE / Core ML)
- Agent-friendly JSON schema

## Teach the engine
1. Generate or edit a pattern
2. Rate it
3. Click "Teach this Pattern"
4. Export training data

High-rated examples become the teaching set for agents and future on-device models.

## Run
```bash
npm install
npm run dev
```

## Pages
- `/` — Studio + teaching controls
- `/agent` — Agent schema and bot instructions

See `NEURAL-ENGINE.md` for ANE / Core ML notes.

Baseline inspired by Suno, rebuilt so agents and neural engines are first-class and can be taught.

## Studio 2.0 development

See [architecture and verification](docs/STUDIO-V2.md). Install the Rust WebAssembly target (`rustup target add wasm32-unknown-unknown`), use Node 22+, then `npm ci`, `npm test`, and `npm run build`. V2 adds deterministic Rust/Wasm generation, persistent local preference examples, validated agent JSON import/export, and MIDI export. It does not claim trained neural or ANE execution.

## Studio 3.0 — composition

Open Arrangement for versioned Music IR, tonal composition, editable song sections, preview and six-track MIDI export. See [V3 architecture and verification](docs/STUDIO-V3.md).

## Qualification and preference training

See [audio, Axiom, Core ML and Linux qualification](docs/QUALIFICATION.md). Arrangement supports offline WAV and individual track export. Studio can export private rating features for the optional native Axiom trainer and import qualified weight JSON.

## Production V4 candidate

See [adaptive production implementation and gates](docs/PRODUCTION-V4.md) for the 48 kHz mixer, coherent stems, preference ranking and workload-bound routing policy.
