# feat/data-driven-rules

Data-driven system schemas and validation for running any rules system from its file.

## Discoveries
- `pf2e_v1` needed executable `resolution`, `stats`, `defenses`, `dcs`, `gm` tiers, `encounter_rules`, and `hero_points` blocks alongside its human-readable summaries.
- Moving `resolution` and `validate-content.mjs` checks into CI catches malformed formulas, missing tier keys in move `outcomes`, and invalid `hero_points` references before merge.

## 4a Blockers
- None.

## 4b Quick Wins
- Added `short_name` to each system schema for compact UI display.

## 4c Deferred
- Phase 4: add a full 5e SRD system file and starter adventure, plus a Forged in the Dark starter adventure as the no-new-code test.
- Pregen and creature numbers in `pf2e_v1` / `saltmarrow-bell` should still be cross-checked against Player Core before release.
