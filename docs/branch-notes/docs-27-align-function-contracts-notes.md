# Branch Notes: docs/27-align-function-contracts

## 1. Discoveries & Deviations
- Updated all 4 remaining schema files (`dungeon_world_v1.json`, `fitd_v1.json`, `pbta_v1.json`, `pf2e_v1.json`) and their matching `schemas/index.json` entries to `"function_contract": "rules_engine.resolve(resolution, inputs)"` so the entire catalog matches `d20_srd_v1` and `logos-core`.

## 2. Blockers & Risks (4a)
- None.

## 3. Quick Wins (4b)
- All 5 catalog entries now share one consistent contract string.

## 4. Deferred Items (4c)
- None.
