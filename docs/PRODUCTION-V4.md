# Adaptive production V4 — implementation candidate

Base 9f3eec8c7dd93258fadc996822b134946308e294. New code, pending full Rust/Wasm/browser qualification; do not reuse V3 receipts.

- Rust native 48 kHz stereo 24-bit integer PCM renderer. Per-track gain, stereo balance, low-pass filter, envelope-based compressor, mute. Same peak reduction is computed from the maximum of the mix and all individual track peaks, protecting mix and stems even if tracks cancel. Stem sum is checked to within five 24-bit integer units in regression fixtures. Harmonics above Nyquist are omitted. 120-second and event-work budgets; no unbounded render.
- Worker exports selected production mix or stem, offers audition of exactly the downloaded bytes, reports elapsed wall time and actual local route. Existing 24 kHz preview path retained. The older sketch synthesizer is not the final render.
- Imported qualified Axiom preference model ranks eight arrangement candidates, reports chosen seed and predicted score relative to first candidate. Scores are not listener ratings.
- Routing policy rejects unadmitted, stale, mismatched and inaccurate measurements; requires a measured local baseline and 15% p95 improvement. Browser currently exposes only local Wasm CPU; native CPU, Metal, ANE and UpCloud adapters are NOT enrolled for PCM. Actual worker wall time is a single observation, not p95 qualification.
- Mixer settings persist locally as a validated studio mixer preset, not a song-scoped cloud project. No plugin hosting, sample library, mastering LUFS/true-peak, physical loopback or native production playback claim.

Tests to run on original admitted Linux/Forge worker: npm ci (locked), npm test, npm run build, npm run test:browser with CHROME_BIN. See scripts/qualify-linux.sh. Current Mac portable preparation route refused critical_native_or_maintenance_only; no new Mac workspace/build or unauthorized alternate route. No new release or main merge.

Native/Wasm calibration (same 2-bar chorus fixture, 21 timed repetitions per route, sample-wise parity): `cargo run --manifest-path engine/Cargo.toml --release --locked --example benchmark_production -- /private/fixture.wav`, then `node scripts/benchmark-production.mjs /private/fixture.wav` after `scripts/build-engine.sh`. The native fixture and both measured receipts must remain bound to the exact source SHA and host identity. These commands are staged, not executed. The browser does not automatically grant a native route based on these logs.
