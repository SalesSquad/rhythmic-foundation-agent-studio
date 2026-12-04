# Adaptive production V4 — implementation candidate

Base 9f3eec8c7dd93258fadc996822b134946308e294. New code, pending full Rust/Wasm/browser qualification; do not reuse V3 receipts.

- Rust native 48 kHz stereo 24-bit integer PCM renderer. Per-track gain, stereo balance, low-pass filter, envelope-based compressor, mute. Same peak reduction is computed from the maximum of the mix and all individual track peaks, protecting mix and stems even if tracks cancel. Stem sum is checked to within five 24-bit integer units in regression fixtures. Harmonics above Nyquist are omitted. 120-second and event-work budgets; no unbounded render.
- Worker exports selected production mix or stem, offers audition of exactly the downloaded bytes, reports elapsed wall time and actual local route. Existing 24 kHz preview path retained. The older sketch synthesizer is not the final render.
- Imported qualified Axiom preference model ranks eight arrangement candidates, reports chosen seed and predicted score relative to first candidate. Scores are not listener ratings.
- Routing policy rejects unadmitted, stale, mismatched and inaccurate measurements; requires a measured local baseline and 15% p95 improvement. Browser currently exposes only local Wasm CPU; native CPU, Metal, ANE and UpCloud adapters are NOT enrolled for PCM. Actual worker wall time is a single observation, not p95 qualification.
- Mixer settings persist locally as a validated studio mixer preset, not a song-scoped cloud project. No plugin hosting, sample library, mastering LUFS/true-peak, physical loopback or native production playback claim.

Tests to run on original admitted Linux/Forge worker: npm ci (locked), npm test, npm run build, npm run test:browser with CHROME_BIN. See scripts/qualify-linux.sh. Current Mac portable preparation route refused critical_native_or_maintenance_only; no new Mac workspace/build or unauthorized alternate route. No new release or main merge.

Native/Wasm calibration (same 2-bar chorus fixture, 21 timed repetitions per route, sample-wise parity): `cargo run --manifest-path engine/Cargo.toml --release --locked --example benchmark_production -- /private/fixture.wav`, then `node scripts/benchmark-production.mjs /private/fixture.wav` after `scripts/build-engine.sh`. The native fixture and both measured receipts must remain bound to the exact source SHA and host identity. These commands are staged, not executed. The browser does not automatically grant a native route based on these logs.

## Executed independent session check

Source candidate `a47a0e6d7bb0d5a4312b6c99eadd09fe68b67a40`: fetched and independently reconstructed exact Git blobs `49d1ab640858ec95224420e03cc72ce0ac1de06c` (routing source) and `d3ca87df3c6120561cf094bd3c7d5f3ca652143b` (regression). Node 22.16.0 on isolated Linux: one routing test (10 assertions) passed; `tsc --noEmit --strict --target ES2022 --module ESNext src/routing.ts` exited 0. Test stdout SHA-256 `466187353ff03fe2fd00f3ce5cd4afc6e1a869a535c83f3cc309e203b6ff4686`. No external backend invoked. Rust toolchain absent in this session; no V4 PCM/native/Wasm/browser run. No Mac writes or builds. Linux qualification script now includes native/Wasm benchmark and sample parity; original admission required.
