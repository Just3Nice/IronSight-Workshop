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

## 2026-12-16 — extended Stage 0 audit (supersedes preliminary statements above)
### Complete remote snapshot and actual target-tip graph
- [repository-inventory.json](qa/stabilization/repository-inventory.json), commit 3a1f1170fb046541a33d8ed632cb1dfdf97e6314: 172 branches, 167 unique HEADs, 149 open PRs (all Draft), 121 target branch groups; 19 PRs target production. All 149 source HEADs agreed with branch inventory. Eight closed PRs (#24,25,27,29,33,49,50,51) have merged_at=null in API; adapted changes are not the same as formal PR merges.
- Duplicate HEAD groups: feature/studio-103 and qa/studio-103-deep-review; fix/p0-stability-studio104, fix/studio104-p0-guards and qa/p0-fixes-studio104; qa/studio104-decoded-static-array-cache, qa/studio104-imported-geometry-snapshots-546572 and qa/studio104-static-geometry-arrays-2026.
- Graph CI [49714502596](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49714502596) PASS. [Artifact](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49714502596/artifacts/16960093574) SHA-256 9f8fad3a75b1f83d135359759fdad3e2b337b896a171a2c5018d9f1ad4ca416c; downloaded and inspected. Per-branch last commit, ancestry, changed paths; per-PR target SHA, commits, changed paths and merge diagnostics; production git cherry evidence. 14 heads are ancestors of production (including production itself); 1 is an ancestor of main. 143/149 clean simulated merges, 6 conflicts, all against production: #20,21,22,23,26,28.
- First graph run used stale PR base SHAs and falsely showed all clean; corrected by mapping each base ref to actual captured branch tip. 14 stale base snapshots: #1,2,4,6,17,18,19,20,21,22,23,26,28,48. Use corrected run, not the initial one. A clean merge does not prove behavioral compatibility.
- #20: conflicts in workflow, TESTS_RU.md, import-limits.js, package.json, smoke.cjs. #21/22: workflow, TESTS_RU.md, tabs.js, verify.cjs. #23: fixes.py, parameters.cjs, smoke.cjs. #26/28: workflow and storage-failure.cjs.
- No exact git cherry patch equivalence detected for the 19 production-target PRs; this does not exclude manually adapted or squashed fixes. Full semantic duplicate/lost-change review cannot be inferred from hashes; unpushed local work is outside remote scope.
- All 172 branches reported protected=false; rulesets list empty, direct branch-protection read for main returned 403. Request maintainers review branch protection before merge. No permissions/settings changed.
### Evidence of integration on actual production 8ffa30e
Restored Git history confirms 11 subsequent commits, including 05daa88 (integrates #20, rollback/loading), e805652 (partial rollback/quota/legacy/GPU tests), 05b61af (integrates #21–23), 0e3b748 (catalog rollback), 33a5a65 (native 64 MiB boundary), e276e1c (integrates #28), 3756b9a (gesture and 4K mask recovery). TESTS_RU.md explicitly states code #20 adapted from e2da0db. Current build.py, tabs.js, fixes.py, import-limits.js and smoke.cjs contain real implementations/tests for Surface-owned brush history, Duplicate isolation, Renderer false/reject, late tab commit rollback, export-before-download validation, IndexedDB abort, array queue limits, finite positions and index bounds. Do not reapply historical P0 patch wholesale. Still require real project corpus, all failure-injection points and hardware GPU acceptance.
### Fresh deterministic build and source manifest
[Run 49714280820](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49714280820):
| Revision | Two clean generated SHA-256 | Comparison to tracked HTML |
|---|---|---|
| original | 6b920b6dcb871b3c22f4fb2e07e7632bf7d8a0e7c72b5cc3a9fc7c6b6107d079 | MATCH |
| production | 03da64cf0440e7fffc3dffdebe601f27f779fc1f4fe6d88ec9f70e6ad1844e00 | MATCH |
| experimental | e06b0efad5f7cc7cf2e360eada532365e5dd750b3f174d45684275807937d9cb | MISMATCH (tracked original 6b920b6...) |
prepare.py, two builds, --check and node --check succeeded before tracked-output comparison. Original and production checkout status after build contains only generated untracked gallery90.js, no tracked changes. Source manifests: [original](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49714280820/artifacts/16960004043) (127 files), [production](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49714280820/artifacts/16960533793) (142 files), [experimental](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49714280820/artifacts/16959404819). Artifact SHA-256 independently checked for original and production, all 269 file hashes verified against locally restored Git objects, zero mismatches. Original/production actual source bytes can now be inspected locally.
Production import-limits.js SHA-256 d9185ae032c617ad2410ce7addfb9f73747bee4ffe8b2cbc78fafe2171e6029e; experimental a1678f3c4bc7d8370f1cd0f3481fdac032e7b8608f68ddb79ba9181e3aa37bf1. They are different. Original package archive and its checksum list are unavailable after searching Library and repo trees/history of original and production; only the named specification found. No claim of original package verification; cannot close that external input check.
### Dependency reproducibility and fresh tests
[Run 49714456152](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49714456152): 2/2 success. In disposable checkouts, generated a candidate lockfile using npm install --package-lock-only, twice ran npm ci and compared dependency-tree JSON, then npm test and npm run stress. Both refs produced identical candidate lock SHA-256 5aab2cd581d1488b387275d5c95f02697efeff5105b3a6ff23479d1742b449df. [Production lock candidate and full logs](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49714456152/artifacts/16961310539). This is a new lock resolution (not historical), not yet committed to production. Fresh smoke/stress: renderer false/reject, late commit/catalog rollback, delayed A/B/A and B/A/B, import geometry/limits, export boundary, Surface undo/redo, v1–v6 synthetic migrations PASS on production; original basic tests PASS. Real PCF/catalog files SKIP, no hardware browser or real legacy corpus verified. Stress: original 12 models 5,172,931 chars save 10 ms reopen 85 ms; production 12 models 5,173,007 chars save 10 ms reopen 134 ms (single run, not performance regression conclusion).
### Independent recovery bundle
[Run 49714612225](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49714612225) success, encrypted artifact only (AES-256-GCM CMS recipient public certificate; no private key in GitHub). Downloaded and decrypted locally, verified SHA-256, git bundle verify, restored into a separate repository and git fsck --full passed. Complete history with refs backup-original-104=34f3e7c5c8f4f6df4c1b7f33fae6e92e6a9b246e and backup-production-104=8ffa30ee02c13ea6f7f3293f4de3d83fdbfc151d. Bundle SHA-256 9c8260b7f4f6fde39bf0c88c9683cadf3a44f933b32f1ce6a592d27f2fb18db0. Local download supplied to owner; keep independent copy, not public commit. Only those two refs and ancestry, not full 172-branch mirror, no private external assets. One-shot encryption certificate is not a reusable backup solution.
### Remaining gates
Remote structural inventory and both source-build checks complete. Original P0 package bytes/checksum absent; manual semantic integration review and local/unpushed work cannot be certified from remote metadata; branch protection administrative settings require owner review. Lock candidate passes but must be accepted and committed in separate reviewed PR for permanent reproduction. Stage 0 remains conditional, no release or mass changes. See DEFECT_REGISTER.md. Production HEAD is recommended integration base, subject to joint review; do not discard its eleven commits. All mutations limited to stabilization/workshop-104 documentation/CI; PR #16, #160, main and production untouched.
