# Studio 3.0 — composition and arrangement

Base: 8e67d0c5ac2277e1b4083d839232e70cc5b5976b, stacked on PR #2.

## Implemented architecture
- `engine/src/composition.rs`: dependency-free Rust tonal composition, chord progressions, recurrent motifs, section energy, bounded note validation, transactional SMF format 1 writer. Legacy V2 ABI remains available.
- `src/composition.ts`: versioned Music IR boundary, validated local storage, stable section IDs, revision-guarded edits, note replacement, removal of track notes, section reordering and regeneration. Replacing a section preserves all unrelated sections.
- `src/routes/arrangement.tsx`: accessible controls for tonal key, mode, style, BPM and seed, 20-bar default structure, event timeline, basic Web Audio preview, local persistence, JSON interchange and multitrack MIDI export.
- Music IR contains song header, ordered sections, local note events (step, duration, track, MIDI pitch, velocity). The default structure is intro/verse/chorus/verse/bridge/outro. A 16th note is one step; MIDI PPQN=480. 6 tracks plus MIDI conductor track. 12 keys, major/natural minor, 4 styles, 2/4/8 bars per section.
- Import rejects invalid or duplicate sections, invalid notes, overlapping identical notes, inconsistent drum pitch, and out-of-budget inputs. Maximum 6 sections, 768 steps and 8192 events. Export clears stale state on error.
- Browser preview is an elementary oscillator approximation; MIDI represents the authoritative event data. No production audio quality claim. Imported notes may be chromatic, while generated pitched events stay in the selected scale.

## Verification 2026-12-04
MacBook Pro arm64, rustc 1.100.1, Node 26.13.0.
- npm test: 10 Rust tests + 10 Node/Wasm tests passed, including 12,000 generated section cases spanning 100 seeds, 12 keys, 5 section types and 2 modes.
- Actual Wasm MIDI export parsed back into note identities, timestamps, lengths and velocities, compared exactly against flattened Music IR.
- npm run build: production bundler and TypeScript check passed.
- npm run test:browser: both V2 rhythm and V3 arrangement paths passed in isolated headless Chrome: generate, edit one section, preserve other sections, reorder, persist on reload, reject invalid import without altering stored state.
- git diff --check: passed.

## Open acceptance gates
- Real audio output and perceptual quality, independent Linux/UpCloud CI, long-session browser playback resource measurements.
- V2 preference memory is not yet incorporated into V3 composition; no learned neural model, Axiom Neural, native ANE, agent RPC or cloud synchronization is integrated.
- No production release or main merge. Follow-up: audio engine, offline PCM/stem rendering and evaluation of actual audio quality.
