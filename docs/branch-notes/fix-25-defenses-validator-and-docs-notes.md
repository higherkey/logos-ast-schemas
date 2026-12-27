# Branch Notes: fix/25-defenses-validator-and-docs

## 1. Discoveries & Deviations
- `app.js:140` falls back to `'eval'` when `function_contract` is absent, so `d20_srd_v1.json` and `schemas/index.json` replace the stale `d20_eval(...)` string with `rules_engine.resolve(resolution, inputs)` instead of deleting the key.
- `index.html:107` (Milestone 1) also omitted Dungeon World from the system list, so it is aligned alongside line 51.

## 2. Blockers & Risks (4a)
- None.

## 3. Quick Wins (4b)
- Updated `updated_at` in `schemas/index.json` to `2026-12-27` and added a `Validation` command section in `README.md`.

## 4. Deferred Items (4c)
- Reconcile remaining legacy `function_contract` strings (`pbta_eval`, `fitd_eval`, `pf2e_eval`) in `schemas/index.json` with `rules_engine.resolve(resolution, inputs)` (`documentation`, Size: Small).
