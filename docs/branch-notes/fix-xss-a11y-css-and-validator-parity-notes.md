# Branch Notes: `fix/xss-a11y-css-and-validator-parity`

## Discoveries & Changes
- Fixed Stored/DOM XSS in `app.js` by replacing inline `onclick="selectSchema(...)"` strings with semantic `<button type="button" data-schema-id="...">` elements bound via event delegation, and validating `schema_file` against `^schemas\/[a-z0-9_.-]+\.json$` before setting `downloadBtn.href` or fetching.
- Removed all 9 inline `style=` attributes from `index.html`, all 4 inline `style=` templates from `app.js`, and all `.style.display` mutations, migrating layout/visibility to `.hidden`, `.milestone-badge-muted`, `.mechanics-panel`, `.mechanics-body`, and `.empty-state-msg*` classes in `styles.css`.
- Fixed keyboard accessibility and mobile navigation (`href` + `data-page`/`data-nav` bindings, `aria-label`, `:focus-visible`, ArrowUp/ArrowDown sidebar navigation, wrapped `.header-nav` under `max-width: 768px` instead of hiding it).
- Updated `renderOutcomeBranches()` in `app.js` to visualize `resolution.tiers` for schemas without `ast_nodes.evaluation`, and null-guarded `getFilteredSchemas()`.
- Synced `scripts/validate-content.mjs` with `logos-core/rules_engine.py`: added `sum_ge`/`count_ge` helpers, `face_values` + strict dice object key checks, `resolution.triggers` formula validation, `resolution.tiers[*].gm.fallback` checks against `gm_moves`, deep schema validation across all 5 schemas, unlisted `campaigns/*` directory detection, `LICENSE`/`ATTRIBUTION.md` non-empty checks, and `pack.license` vs `campaigns/index.json` parity.
- Fixed attribution inaccuracy ("bonds are omitted") in `ruined-watchtower/ATTRIBUTION.md` and `sunken-chapel/ATTRIBUTION.md`, updated `README.md` license documentation (AGPLv3 site vs per-schema CC-BY/ORC licenses), corrected pregen counts in `schemas/index.json`, and expanded `.github/workflows/deploy.yml` smoke test to check `campaigns/index.json`.

## 4a Blockers
- None.

## 4b Quick Wins
- Verified `validate-content.mjs` passes all 5 schemas and 10 campaigns with zero warnings or inline style / `!important` leakage.

## 4c Deferred Items
- None.
