# V5 PCM output boundary and next integration waves

Parent: 4c4d4b337092868ee52c8dc090b9abf42503d5a2. Existing V4 owner-admitted Forge/UpCloud gate is unchanged.

Implemented: validate canonical Rust PCM WAV header, safe integer pointer/length bounds, frame consistency and declared mixer metrics before returning production bytes to the worker. This is not a general WAV import parser, payload-derived metering, loudness normalization or true-peak measurement. Existing Rust DSP and preview paths remain unchanged.

Local isolated Linux Node 22.16.0: four parallel processes ran the valid, header, bounds and metrics groups, all exit 0. Standalone strict tsc passed. Tested blob IDs: 07beacf574b5cce402f1e4a6fa158199ace54a0e and 5404d88838d48b53056a1c481dc7a5f236baddf0; verify against candidate tree. Full integration build, native/Wasm/browser, Forge/UpCloud and listening: NOT RUN in this session. No Rust toolchain in local sandbox.

## Four next work lanes (not dispatched)
1. Rust Music IR: revision-guarded clip split/trim/fade, track automation, deterministic undo and selected range export. Reuse existing composition and production modules.
2. Generative adapter: evaluate ACE-Step 1.5 XL against licensed synthetic/public-domain fixtures; pin weights and license, isolate external runtime behind capability admission; no route enrollment before measured quality and performance.
3. Production: independent PCM-derived metrics, coherent stem/range checks, BS.1770/EBU R128 reference comparison and MIDI import. Separate sample peak from true peak; no compliance claim without fixtures.
4. Integration/QA: original Conductor reservation and Forge qualification, exact source and artifact hashes; shared Agents Nexus workflow/communication. No alternate host to bypass an actual governor refusal. No production deployment.

References: https://help.suno.com/en/articles/13670529 ; https://www.ableton.com/en/live-manual/12/arrangement-view/ ; https://www.ableton.com/en/live-manual/12/automation/ ; https://github.com/ACE-Music/ACE-Step-1.5 ; https://tech.ebu.ch/publications/r128 ; https://github.com/SalesSquad/agents/blob/main/docs/NEXUS_ACCESS_AND_COMMUNICATION.md .

## Continuation: selected section export and recovered Rust toolchain

Restored the original Agents-documented portable Nexus Rust 1.100.1 Linux archive (158255321 bytes, SHA-256 516cfb0461d27de5e2c7d0a17b21f8fd324d6c22f4288fa7ff931fdf87adb114); installer verified components and compiler commit 20ddd01716a87c0fcf06ae4752d85a4abc15bcdf. Reconstructed exact six original Rust/Cargo Git blobs and three TS source plus production test blobs from #4 parent.

Implemented Rust half-open PCM range selection with exact bytes, independent payload-derived metrics, preserved full-mix shared gain and stale-output clearing; exposed production_finish_range and optional range at the TS boundary. Worker and arrangement UI offer selected-section export; those browser surfaces are not yet runtime-qualified. Range uses full render then slice (not a faster partial renderer), does not add fades or mastering.

Actual sandbox evidence: cargo test --locked --offline -- --test-threads=4: 20/20 passed; release wasm32 build passed. Standalone native/Wasm range fixture hash 937440913 on both targets. Node 22.16.0 --experimental-strip-types --test --test-concurrency=4 scripts/production.test.mjs scripts/pcm-contract.test.mjs: 7/7 passed, actual production Wasm incl. 137 BPM exact sample range and six-stem sum. Strict focused TS check passed with local ImportMeta environment declaration, not full Vite typecheck. Source blobs tested: engine/src/lib.rs 8c46d26582db3f79d400d3d1ee33fba1e436c56e; engine/src/production.rs 78f60e4109f891bd60896f1812070cf3f011bdf9; engine/src/pcm_range.rs 922364cb9254f26e70a998bd25a20fa64f629212; engine/examples/pcm_range_parity.rs 8a1de003845b124aef5d5dbdda43fd60584375df; src/production.ts 3e8bc9cc9af192fa774aacc2d4223f954ce02ca9; scripts/production.test.mjs 4172bfa2c2b947c5acc8c1a058372f7946d32ff2. Verify against candidate tree before relying on these results.

SHA-256 native test log e98edc5ba3585aa644bda6ec9bcec72b65becffa87365dc53c4385cabed19120; Wasm build log f19724aaabbd32c84c6b3bc9372f74953a9b20d9dda2c11f17936702db758376; Wasm 2ffe89f7a2e9eb766313a44321858b3ee2757c6f067015923da600c40ccad46b; Node log 3920026e2a2b27609c3bbb789cc72fc8c76d0672141299c3dc9a6ddfa08319c1.

Earlier note about absent Rust applies only to first V5 check. Full npm locked install, complete Node suite, full Vite/Chromium and original owner-admitted Forge/UpCloud gate remain unverified. No Mac writes, alternate governor bypass, accelerator admission, deployment or independent listening.
