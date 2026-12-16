# Branch Notes: feat/pbta-starter-adventure

## 1. Discoveries & Deviations
- `pbta_v1` was offered in the wrapper's Rules system picker but could not be played: it had no `resolution`, stats, GM moves, damage or pregens, so `/api/v2/table/roll` answered "System 'pbta_v1' has no resolution rules."
- Made `pbta_v1` playable with the data-driven rules contract: 2d6 + stat `resolution` (strong / weak / miss, GM moves on weak and miss), six stat descriptions, outcome text for every move, a `last_breath` trigger move, 12 GM moves, damage dice and four after-the-Fall pregens (Runner, Fixer, Healer, Envoy). All wording is original.
- **Deviation from the 2026-11-17 POC plan ("pbta_v1 is untouched"):** the move ids, names and `ast_nodes` stay as they were, so eval gold labels still match. Move `stat` values moved from lowercase to the uppercase keys the pregens use, `defy_danger` became `varies` with a `stats` list, and `last_breath` was added (marked `trigger_only`, so core never offers it as a player move). Followed the newer request to have an example for every system in the picker.
- New starter adventure `dry-hollow` (The Pump at Dry Hollow, CC-BY-4.0) for `pbta_v1`: a post-collapse town whose pump station's caretaker machine has sealed itself in because the aquifer is being poisoned. Three locations, four NPCs, two threats, three endings.

## 2. Blockers & Risks (4a)
- Production core reads the registry from GitHub Pages, which only deploys from `main`, so the new system and adventure reach game night after the next `beta` -> `main` promotion.

## 3. Quick Wins (4b)
- `node scripts/validate-content.mjs` passes (5 schemas, 5 campaigns). The new project-logos e2e suite plays every starter adventure, this one included, against this working copy.

## 4. Deferred Items (4c)
- Second example adventure for each system, and a public, IP-free example for the dice-pool / target-number engine.
