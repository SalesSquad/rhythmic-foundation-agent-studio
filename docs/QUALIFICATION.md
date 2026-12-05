# Studio V3 qualification: audio, Axiom, native Core ML and Linux

## Product implementation
- Rust stereo PCM renderer with six instrument voices, deterministic noise, attack/release, per-track panning, bounded output, clipping protection, WAV container, separate track exports. Browser runs the renderer in an isolated Web Worker; edits cancel in-flight renders. This is 24 kHz/16-bit preview audio, not mastering, perceptual listening approval or a professional 48 kHz engine. Independently peak-limited stem files are not guaranteed to sum to a peak-limited mix.
- Axiom actual CPU graph (MatMul) and reverse-mode VJP training via the exact clean checked-out revision `514ab7baf9ab95c7e910c33c90512f93252d0291`. No Axiom code is copied into this repository. This is a pinned development revision, not the observed Axiom main `5238da7e05007d03dd24677e44d6e5f432ef0b55`.
- Export normalized six-feature rating rows from Studio. Native trainer deduplicates identical feature vectors, averages their ratings, uses a train/validation/test split, selects by validation MSE and refuses models that do not improve on a constant training-mean baseline on held-out data. Studio can import qualified non-fixture weight JSON and rank eight seeded rhythm/arrangement candidates. This is a learned linear preference ranker, not neural audio generation. Model JSON schema checks are not authenticated provenance; only import trusted artifacts. No user training dataset was used for qualification.
- Native Core ML probe converts the same six weights into a public fixed inner-product model, compiles it, executes 128 measured predictions per configuration after four warmups, compares with a scalar reference and reads the native MLComputePlan. No private APIs or third-party converter. CPU_AND_NE can fall back; an ANE-preferred plan is not a physical per-operation trace. Tiny model is faster on CPU. Keep CPU as default.

## Reproduce
```sh
npm ci
npm test
npm run build
npm run test:browser
scripts/axiom-train.sh /path/to/exact-clean-axiom-checkout --fixture > /private/fixture.json
swift native/axiom-preference/coreml_probe.swift /private/fixture.json
```
For real ratings, use Studio's Export training features, then pass the TSV instead of --fixture. Require at least 12 distinct feature vectors; poor holdout results refuse export. Keep the TSV and trained weights private. The native probe does not integrate a native playback application or enable ANE by default.

## Observed evidence 2026-12-04
See [sanitized synthetic qualification receipt](evidence/qualification-20261204.json).
- 13 Rust tests, 14 Node/Wasm tests, 3 Chrome paths (including real isolated worker WAV download), production build and strict typecheck.
- 40 s arrangement: 960,000 stereo frames at 24 kHz, peak 0.50209, RMS 0.07282, DC 0.0002237, 0 clipped samples. Independent WAV scan checked metrics. A 440 Hz tone passed zero-crossing pitch and silence/attack/release checks. No independent human listening, acoustic loopback or perceptual rating.
- Axiom fixture 20/20/20 disjoint feature rows, held-out MSE 4.4232e-8 vs constant baseline 0.01206155. Synthetic linear ground truth only; real preference generalization unverified.
- Core ML on M5 Pro, 128 measured predictions per route. CPU_ONLY median 0.047041 ms, p95 0.125084 ms, max abs error 5.8247e-8; CPU_AND_NE median 0.250875 ms, p95 0.404834 ms, max abs error 0.000401508. Compute plan preferred MLNeuralEngineComputeDevice with CPU_AND_NE. Not an independent physical trace or ANE training.

## Independent CI gate — NOT RUN
Original `forge-upcloud-build` on authorized controller returned `critical_native_or_maintenance_only`; portable local preparation held. No alternate owner-admitted Forge Work route was verified. Do not circumvent the storage governor, repurpose another product's testlab or invent a cloud receipt.
Use the existing original Conductor reservation/Forge artifact route to stage the exact reviewed SHA on the admitted Linux worker, with shared Rust, Wasm target, Node 22.18+ and locked npm cache. Run `scripts/qualify-linux.sh EXACT_SHA /private/new-receipt-dir` inside that worker. The script refuses non-Linux or dirty/mismatched source and records actual exit statuses plus SHA-256 logs. Missing Chrome is NOT_RUN, not passed. Bind result to original Work/host admission separately; script hashes are not host attestation.
