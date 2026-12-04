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
