# Branch Notes: ci/beta-main-pipeline

## 1. Discoveries & Deviations
- Added `beta` → `main` governance workflows (`lint-pr.yml`, `validate-branch-notes.yml`, `clean-branch-notes.yml` with fork-PR guard, `guard-branch-notes.yml`, `auto-version.yml`, `sonar.yml`) and `dependabot.yml`.
- Split `ci.yml` into cheap-first `lint` (`node --check`) → `validate` (`scripts/validate-content.mjs`) on `beta`/`main` PRs, `beta` pushes, and `workflow_call`.
- Scoped `pages: write` and `id-token: write` to the `deploy` job only in `deploy.yml` and bumped all CI/Pages actions (`checkout@v7`, `setup-node@v7`, `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`).
- Removed 9 historical `docs/branch-notes/*-notes.md` files so `beta` → `main` promotions pass `guard-branch-notes.yml`.
- **Bootstrap note:** Verify/prune `ci-beta-main-pipeline-notes.md` on `beta` after merging this PR if `clean-branch-notes.yml` wasn't yet on `beta` at merge time.

## 2. Blockers & Risks (4a)
- None blocking this PR. `ENABLE_SONAR=true` + `SONAR_TOKEN` is opt-in once SonarCloud is configured.

## 3. Quick Wins (4b)
- Resolved Node 20 deprecation warnings across both `ci.yml` and `deploy.yml`.

## 4. Deferred Items (4c)
- `[Ops] Investigate transient GitHub Pages deployment failure from run 47156225410 on next main promotion` (`ci`, `S`).
