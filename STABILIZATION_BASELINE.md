# STABILIZATION_BASELINE — preliminary evidence / этап 0
Дата: 2026-12-16. Статус: IN PROGRESS, не допуск к массовым исправлениям или релизу.
## Подтверждённые refs
| Ref | SHA |
|---|---|
| main | b6a8a16f6c286065e29fb6ba103a1a4ea1d4973f |
| feature/studio-104 | 8ffa30ee02c13ea6f7f3293f4de3d83fdbfc151d |
| qa/p0-fixes-studio104 | 34f3e7c5c8f4f6df4c1b7f33fae6e92e6a9b246e |
| fix/p0-stability-studio104 | 34f3e7c5c8f4f6df4c1b7f33fae6e92e6a9b246e |
| fix/studio104-p0-guards | 34f3e7c5c8f4f6df4c1b7f33fae6e92e6a9b246e |
| experimental/p0-studio104-fixes | e2da0db924eb1815ac8cc2f2caae0f6561e50bae |
| qa/full-audit-studio104 | 2e62ef53dcc189564d55194b86c80398bb72d141 |
| qa/renderer-transaction-followup | f3927da383dda184b8b37f5f9ccf5a94e33f726f |
| qa/renderer-transaction-hardening | e46c6e413f9f40517a3a0a0e2b51b56e1c04e964 |
| release/workshop-095 | b79e80c43a2cfaa7ba141656150847c635cc3c54 |
| feature/pcf-096 | 7251c1165132582899ea54819ecde54afa2b65ec |
| stabilization/workshop-104 (initial parent) | 34f3e7c5c8f4f6df4c1b7f33fae6e92e6a9b246e |

Default main; production candidate feature/studio-104, PR #16 open Draft -> feature/studio-103. Original revision exists and is an ancestor of production HEAD. Created independent stabilization branch at original requested SHA, preserving the baseline; this documentation commit is NOT a production patch. Newer production HEAD must be evaluated and agreed with hawt/Claude before integrating fixes; do not revert it or merge old experiments wholesale. Branch discovery returned 171 names before creating the new branch (100+71, final cursor empty). Individual SHA/content audit of all refs remains pending. Two open PR search windows (ascending/descending, 100 each) overlap; enumerate complete refs and PR mergeability before closing Stage 0.

## Genealogy
- 0.95 -> 0.96: +1/-0 commits; 6 paths changed.
- 0.96 -> current 0.104: +26/-0, 129 paths changed.
- main -> current 0.104: diverged +28/-2; merge base 123c579a1ab132ac3ed86ab3ba6d81d49454481a.
- Original SHA -> production HEAD: +11/-0, 26 paths changed.
- Original SHA -> experimental P0 HEAD: +11/-0, 6 paths changed.
- Production -> experimental P0: diverged +11/-11; merge base original SHA. Overlapping changes: workflow studio104.yml, studio104/TESTS_RU.md, build.py, import-limits.js, package.json, smoke.cjs. Compare against production fixes.py and generated HTML, not just filename equality.
## PRs / conflicts
- [#16](https://github.com/Just3Nice/IronSight-Workshop/pull/16): open Draft, mergeable at query, 35 changed files; head current production SHA, base feature/studio-103 @ 4017818991006c652af600a20d9bb0077002a0a6. Scope tabs, comparisons, IndexedDB, v6 projects. Shared files include build.py, fixes.py, tabs.js, state.js, import-limits.js, generated HTML, test scripts and workflow.
- [#19](https://github.com/Just3Nice/IronSight-Workshop/pull/19): open Draft; prior audit documents Brush history, renderer and import defects at original SHA. Findings not automatically current.
- [#20](https://github.com/Just3Nice/IronSight-Workshop/pull/20): open Draft, not mergeable; experimental P0 changes brush history, renderer preflight and import budgets. Description warns generated HTML not committed. Do not merge blindly.
- [#21](https://github.com/Just3Nice/IronSight-Workshop/pull/21), [#22](https://github.com/Just3Nice/IronSight-Workshop/pull/22), [#23](https://github.com/Just3Nice/IronSight-Workshop/pull/23): open Draft, not mergeable against production at query. Review post-commit rollback, tab transaction, export validation and test coverage for incorporation in current production before new implementations.
- [#160](https://github.com/Just3Nice/IronSight-Workshop/pull/160): IRC2 Stage 39 remains Draft, head de919052eafef24c1b6f049d1f9d206c1828dc67; untouched, do not lower gates.
- [#162](https://github.com/Just3Nice/IronSight-Workshop/pull/162): isolated 0.92 library lifecycle Draft; head 45bbbd0f5b0e71decdb1770ec0dd79dd850d25b5; untouched.
- Joint coordination [#161](https://github.com/Just3Nice/IronSight-Workshop/issues/161); independent review required.

## Historical CI (not freshly executed)
- Original SHA: [49086567554](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49086567554) success, regression 1/1; private catalog steps skipped.
- Production SHA: [49183614706](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49183614706) success, 6/6 jobs: regression, texture-memory, layers Chrome/Edge, decals Chrome/Edge; regression private catalog steps skipped, offline artifact packaging succeeded.
- Experimental SHA: [49104403214](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49104403214) success, regression 1/1; generated build and artifact, private catalog skipped.
- Job metadata only, not full log verification or hardware GPU test. These results do not prove current clean rebuild or all failure paths.
## P0 package / checksums
On experimental HEAD, root apply_p0_experimental.py, studio104/p0-build.py, root P0_PATCH_GUIDE_RU.md and SENIOR_HANDOFF_RU.md returned 404 at these paths; original archive/checksum manifest not provided. studio104/import-limits.js exists in both lines; different blob identifiers:
| File | production Git blob SHA-1 | experimental Git blob SHA-1 |
|---|---|---|
| studio104/import-limits.js | 534435574f39fdd686098575790ea1140903efcb | 85a419adb6bac96b3779b9cbd4f59f63e50415d0 |
| studio104/build.py | 14cc48f0f6189b787db83d0456ed438f88f30a0f | 8ccd9aaa3ea544cb76d8eaf529d1a6026df6917e |
| studio104/package.json | 2109b051189ed485226c080823dc6c5da5e67d9d | 289289eeb57f2864a3f11ae43491871ca5925a34 |
Production fixes.py blob 1d6bca5ba1314c887449688dd10fe2570f692d15. Blob IDs are not SHA-256. Need original package and SHA-256 verification; do not reapply package.
## Build reproducibility blockers and candidate defects
- studio104/package-lock.json returns 404 on both production and experimental HEAD at that path. CI uses npm install, not npm ci; exact direct deps alone do not establish reproducibility. Check other lock paths before adopting a lockfile.
- Production package.json defines build/test/stress; production build check script exists. CI uses prepare.py, Python build verification, Node syntax, npm test/stress, browser checks, GPU script. Need fresh build twice from clean checkout and SHA-256 equality, verify no tracked files altered unintentionally. No fabricated test runs.
- Direct git ls-remote from execution environment failed DNS for github.com. Connected GitHub metadata available; no local checkout, no local bundle or build, no full source/asset checksums. Remote ref is preservation only, not independent backup.
- Revalidate Brush Undo/Redo, Duplicate isolation, full Renderer rollback, import/export, IndexedDB and old versions against current production. Earlier PR findings are candidate defects, not assertions of present failures.
## Gate
Stage 0 stays open until full ref inventory and overlap audit, original archive SHA-256 (or explicit documented unavailability), clean reproducibility evidence, and backup are resolved. No production code, main, PR #16 or PR #160 changed. No feature expansion or merge. Coordinate selection of integration base and independent review with hawt/Claude.
