# Teaching the Neural Engine & Apple Neural Engine (ANE)

This studio now has a **teaching loop** so you can train both our agent neural engine and prepare data for on-device Apple Neural Engine models.

## How teaching works

1. Generate or edit a pattern.
2. Play it.
3. Rate it 1–5.
4. Click **Teach this Pattern** — it is stored with rating + timestamp.
5. Export the full training set as `neural-engine-training.json`.

## What the training data contains

```json
{
  "source": "rhythmic-foundation-agent-studio",
  "purpose": "Teach neural engine and Apple Neural Engine (Core ML) music pattern generation",
  "samples": [
    {
      "bpm": 128,
      "description": "...",
      "tracks": { "kick": [...], "snare": [...], ... },
      "rating": 5,
      "taughtAt": "2026-12-01T..."
    }
  ]
}
```

## Using it with agents

Grok Bots can read the exported JSON and learn preferred styles (high-rated patterns). Future generations can bias toward taught examples.

## Using it with Apple Neural Engine (ANE)

Full on-device training or inference on ANE requires a native path:

- **Core ML** — convert a small pattern model to `.mlmodel` and run on Neural Engine.
- **MLX** (Apple Silicon) — fine-tune a small model locally with the exported samples.
- **Core AI / Music Understanding** (2026 frameworks) — on-device analysis and generation.

The web studio collects the high-quality labeled data. A companion Swift/macOS or iOS app can then train or run the model on the ANE for private, low-latency generation.

## Next steps

- Add more instruments and longer sequences.
- Implement a simple local preference model (e.g. weighted average of high-rated patterns).
- Export MIDI alongside JSON.
- Native Core ML wrapper for true ANE inference.

The teaching loop is the foundation for making the studio smarter over time — both for cloud agents and on-device neural engines.

## V2 implementation boundary

Rated examples now persist locally and can bias deterministic variations when enabled. This is a preference heuristic; no Core ML model is compiled or executed. Exported v2 samples wrap the versioned pattern, rating and timestamp.
