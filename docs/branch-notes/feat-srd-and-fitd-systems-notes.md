# feat/srd-and-fitd-systems

Phase 4 of `project-logos/docs/superpowers/specs/2026-11-25-data-driven-rules-design.md`: complete the 5e SRD (`d20_srd_v1`) and Forged in the Dark (`fitd_v1`) rules files and add a starter adventure for each, proving a fourth dice-pool system runs with zero new engine code.

## Discoveries
- 5e SRD death saving throws map cleanly onto the existing `encounter_rules.zero_hp` + `recovery` schema (`base: 2`, `dead_at: 5`, `dc_formula: "10"`): 3 failures kill, nat-1 adds 2 failures, nat-20 clears `dying`, and 2 normal successes stabilize.
- Forged in the Dark's 0-rating `2d6 keep lowest` and Nd6 `keep highest` pool resolution, action-to-attribute fallback (`skills` -> `stats`), and `partial`/`bad` GM move tiers work directly through `rules_engine.py`, `table_api.py`, and `ContentPack.cs` without any new engine code.

## 4a Blockers
- None.

## 4b Quick Wins
- Aligned `d20_srd_v1.json` license metadata to `CC-BY-4.0` (matching `schemas/index.json` and SRD 5.1).

## 4c Deferred
- Advantage/disadvantage toggle on individual 5e rolls (currently `1d20 + modifier` in `resolution`; UI toggle deferred to Phase 5 / post-session polish).
