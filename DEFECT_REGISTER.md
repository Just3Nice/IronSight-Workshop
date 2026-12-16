# DEFECT_REGISTER — stabilization Stage 0
Date: 2026-12-16. Evidence tied to production 8ffa30ee02c13ea6f7f3293f4de3d83fdbfc151d unless specified. No defect marked fixed merely because a similar mechanism exists.

| ID | Priority | Status | Finding / evidence | Acceptance |
|---|---|---|---|---|
| STAB-001 | P0 | BLOCKED / original input | Historical P0 package bytes and SHA-256 reference list unavailable. Named paths absent in inspected trees and original/production history; Library search found specification, not archive. | Obtain original archive and checksum manifest; compare, do not reapply blindly. |
| STAB-002 | P0 | CONFIRMED | Experimental e2da0db tracked HTML hash 6b920b6... differs from reproducible generated e06b0efa...; CI 49714280820. | No merge of stale generated output; regenerate and validate in reviewed integration. |
| STAB-003 | P0 | MITIGATION VERIFIED / review pending | No checked-in npm lock on original, production, experimental. CI 49714456152 generated identical candidate locks, two npm ci installs and dependency trees, npm test/stress PASS for original and production. | Review candidate lock and commit to agreed integration base; fresh CI using committed lock. |
| STAB-004 | P0 | CONFIRMED | 6 PRs conflict with actual production HEAD: #20,21,22,23,26,28. Graph CI 49714502596. Several fixes already adapted manually. | Semantic delta review and preserve current production changes; no bulk merge or cherry-pick. |
| STAB-005 | P0 | REVIEW REQUIRED | 172 branch records protected=false; ruleset list empty; direct protection query 403. | Owner verifies settings, agrees protected review/CI requirements; no unauthorized settings mutation. |
| STAB-006 | P0 | PARTIALLY VERIFIED | Surface history, Duplicate, Renderer false/reject, late tab rollback, indexedDB, geometry, export boundary covered by fresh smoke/stress. Real browser all-point failure injection, full state comparisons, real legacy corpus and hardware GPU not completed. | Per-TZ E2E and real data acceptance; distinguish synthetic and hardware. |
| STAB-007 | P1 (compatibility) | REPRODUCED | imageDimensions104 in studio104/import-limits.js:48 uses case-sensitive source.startsWith("data:image/jpeg") while exportImage regex is case-insensitive. Actual restored production source executed under Node 22 vm with atob. Same valid 4x4 JPEG (633 bytes) lower-case URI accepted; upper-case MIME URI rejected, because only 64 base64 chars inspected. No full importer failure claim beyond header validator. | Normalize MIME before choosing header budget; tests for mixed-case MIME and valid JPEG with large metadata; full decode and rollback regression. |
| STAB-008 | P0 | CALIBRATION REQUIRED | Production maxFileBytes=64 MiB, maxImageDimension=8192, maxTotalImagePixels=160*1024*1024 (one RGBA buffer up to 640 MiB), maxGeometryBytes=48 MiB. Source comments say preliminary. | Real project corpus + memory measurements, including decoded and GPU copies; no blind limit changes. |
| STAB-009 | P0 | EXTERNAL / NOT RUN | PCF/catalog private fixture scenarios skipped by fresh npm tests; historical CI also skipped private catalog on PR runs. | Authorized real assets, reproducible test coverage; no public redistribution. |

## Baseline checks with evidence
- Source generation and exact tracked HTML match original/production: PASS.
- Independent recovery bundle original+production complete history: PASS, git bundle verify + fetch + fsck and 269 tracked file SHA-256 checks against restored objects.
- All 172 remote refs and 149 open PRs captured; 149 actual target-tip simulated merges, 143 clean and 6 conflicts. Manual semantic audit of every unrelated feature and unpushed local changes not certified.
- No production patch, no merge, no changes to Stage 39. Links and exact hashes in STABILIZATION_BASELINE.md.

## Follow-up — 2026-12-16

- STAB-003: candidate committed in [Draft #165](https://github.com/Just3Nice/IronSight-Workshop/pull/165), primary npm ci enabled. Review/CI pending; not merged.
- STAB-004: primary functional overlap of six conflict PRs reconciled against current production; see [handoff](qa/stabilization/HANDOFF_2026-12-16.md). Preserve newer implementations. Historical document/test line audit and joint disposition remain.
- STAB-007: candidate fixed in [Draft #166](https://github.com/Just3Nice/IronSight-Workshop/pull/166); 9/13 baseline, 13/13 candidate; reproducible committed generated HTML. Full PR CI and review remain. Initial damaged test fixture corrected and checksum asserted.
- STAB-010 (P0, CONFIRMED): [issue #167](https://github.com/Just3Nice/IronSight-Workshop/issues/167). [CI 49715899273](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49715899273) Chrome/Edge 0/4 direct selection failure acceptance; both false and rejected Renderer promises return true and change active project/model/menu. Root path commits before renderer result. Candidate fix not implemented yet; priority is transactional ordinary selection without regressions in project opening, startup, history or no-WebGL behavior.

## Follow-up — STAB-010 selection preflight candidate

- STAB-003: Draft #165 full CI 6/6 PASS (49715508096), review pending.
- STAB-007: Draft #166 full CI 6/6 PASS (49716098852), review pending.
- STAB-010: [Draft #168](https://github.com/Just3Nice/IronSight-Workshop/pull/168), head 78927326f390b684f5cdd26cf3158719a697e7d8. **PRE-FLIGHT CANDIDATE VERIFIED, full transaction not closed.** First gate [49716960515](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49716960515) 14/14 and expanded gate [49717278346](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49717278346) 18/18 Chrome/Edge (software GPU), smoke/stress, 72 controls x6, 144 snapshots, eight journal failures, native 64 MiB exact boundary. Actual texture rejection/retry verified; active GPU id, serialized project, menu, nonempty brush history intact on failure. Generated HTML SHA-256 925d6743b47f41a745eb3526a1c103acf88041b2292139d1b4a480c44a4985f2 (a117024646dbcaeb66bf6eee7d4a1a7860eb13f8). Permanent browser regression added; one-shot write workflow removed. Remaining: full PR CI, hardware, postcommit rollback probe [49717505641](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49717505641), lazy asset cache ownership, eager pattern preparation memory/performance, independent review. Main/production/Stage39 untouched. No merge.
