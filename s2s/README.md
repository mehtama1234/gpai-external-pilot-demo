# S2S view

Static pages that read this repo's own files (workflows, outputs, envelopes, incident bundles). There is no backend and nothing is sent anywhere.

- Rebuild the manifest after changing workflows or incidents: `node s2s/build-manifest.mjs` (`--check` fails if it is stale)
- Serve from the repo root, then open `/s2s/`: `npx http-server -p 8080 .`
- Smoke test (Playwright, 1440 and 390 wide, all four states): `node tests/s2s-smoke.mjs`

CI verdicts live in GitHub, not in the repo, so they show as "— · not wired".
Fonts (Fraunces, Inter Tight, JetBrains Mono) are self-hosted under `s2s/fonts/` with their SIL OFL 1.1 licence files.
Drawing kit: `s2s/kit/` (tokens, SVG primitives, base layout).
