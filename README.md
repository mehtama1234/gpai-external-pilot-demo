# GPAI External Pilot Demo (Consumer Repository)

This repository is an **independent external controls-team consumer repository** (containing zero GPAI source code) that invokes:

```yaml
uses: mehtama1234/governed-physical-ai-platform/.github/actions/gpai-policy-gate@v60.0.0
```

against its own Ed25519-signed OIF-v1 incident bundle (`incidents/workcell_cafe_incident.tar.gz`, workcell ID `café-cell-01`), its own precomputed baseline vs. candidate controller outputs (`outputs/*.jsonl`), and its own operating envelopes (`envelopes/*.json`).

### Proven End-to-End CI Scenarios (`.github/workflows/policy-gate.yml`)
The three scenarios below are a subset. The workflows declare 12 gate steps across 9 jobs; see `.github/workflows/policy-gate.yml` and `.github/workflows/pr-nuplan-gate.yml` for all gate steps.

1. **`safe-pr-gate`**: Independent Go OIF-v1 verification (Ed25519 + Unicode `café-cell-01`) + safe candidate diff + unchanged envelope -> **PASSES GREEN**.
2. **`regressed-pr-must-block`**: Candidate introduces a safety intervention on tick 4 -> **BLOCKS MERGE (exit 1)**.
3. **`derated-envelope-must-block`**: Braking authority derated (`action_low: -2.0 -> -1.1`) -> **BLOCKS PROMOTION (`promotion_blocked: true`, exit 1)**.
