# feat/srd-attack-rules

## 1. Discoveries & Deviations
- The 5e SRD file made every natural 20 a critical success and every natural 1 a critical failure, on any roll. The SRD keeps those for attack rolls and death saves; ability checks and saving throws succeed or fail on the total.
- System resolution (checks, saves, spells cast against a DC) now succeeds on the total; a natural 20 that also makes the DC reads as a critical success, and a natural 1 that also misses reads as a critical failure, so the four tiers and their outcome text stay.
- Attack and Death Saving Throw carry their own resolution with the natural 20 and 1 rules (needs logos-core #68; older core ignores move blocks and uses the system block).
- validate-content.mjs checks move resolution blocks and requires the same inputs and tiers as the system block. Version bumped to v0.3.0.

## 2. Blockers & Risks (4a)
- Promote logos-core before this content, or attacks lose the natural-20 rule until core catches up. Nothing breaks either way.

## 3. Quick Wins (4b)
- logos-core's new contract test runs these blocks through the engine and confirms every tier can be reached.

## 4. Deferred Items (4c)
- Spell attack rolls (as opposed to spells with a save) also crit on a natural 20 in the SRD; Cast a Spell stays on the check rules for now.
