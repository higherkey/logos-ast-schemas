# feat/pf2e-one-shot (and feat/data-driven-rules, stacked on it)

`feat/data-driven-rules` adds executable `resolution` blocks to Dungeon World, PF2e and FitD, and the content check
now validates any `resolution` block and requires move outcomes to be keyed by its tier ids. logos-core runs these
blocks (`rules_engine.py`, same branch name).

Add a playable Pathfinder Second Edition system and The Saltmarrow Bell one-shot.

## Discoveries
- `pf2e_v1` had moves and the degree math but no outcomes, pregens or encounter rules; nothing in core or the wrapper read it, so it is safe to extend.
- The ORC License covers the rules, not the Pathfinder name. The catalog now says "compatible" and the attribution disclaims affiliation.
- Moves now carry four outcomes (`critical_success` to `critical_failure`), not Dungeon World's three. The table engine needs a d20 path before it can run them.

## 4a Blockers
- None for this content. The table cannot play it until core rolls d20 against a DC and the wrapper loads a system per session (later projects).

## 4b Quick Wins
- None.

## 4c Deferred
- Pregen and creature numbers were hand-built from the level-1 rules and GM Core creature benchmarks. Check them against Player Core before release.
- Pack fields `creatures`, `hazards`, `encounters`, `subsystems` and `treasure` are new. The wrapper's `PackData` ignores them until encounter mode lands.
- The site dashboard does not list campaigns yet.

## Hero Points
- `hero_points` block added to pf2e_v1, checked by the content check (start <= max, reroll tiers, cleared condition).
