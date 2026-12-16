# Workshop 0.104 stabilization — test matrix
2026-12-16. No production merge. Source revision and environment are part of each result.

| Gate | Revision | Result / evidence |
|---|---|---|
| Locked dependencies | #165 | 6/6 [49715508096](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49715508096) |
| Renderer selection and rollback | #168 | 44/44 targeted; 6/6 standard [49720307172](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49720307172) |
| Import headers, geometry, canonical Base64, alias budget | #166, #169–172 | Individual regression runs 49715996008, 49720528625, 49722813857, 49723361828, 49723792500 |
| Preflight resources, animated effect isolation and cache | #173–175 | 49724546402, 49727432739, 49728287606; Chrome/Edge with software GPU |
| Full integrated build | #176 head 9095dba6f63e89f5513337d3cb9e77de157fa899 | 2/2 [49730044288](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49730044288); **6/6** [49730328511](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49730328511) |
| Integrated migration | source 762eea1f0d44f61af47c1b94b240421d62b367b4 | **38/38** [49730239563](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49730239563); historical v5–v6, synthetic v1–v4, opposite-browser files |
| Bounded JSON export | #177 | 18/18 sizing tests, exact 64 MiB reopens; +1 rejected before serialization/Blob; 2/2 [49730638458](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49730638458) |
| Known-model integrity | baseline #176 | 14/14 silent data loss reproduced [49730899158](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49730899158) |
| Known-model guard | f5d9d5fbcba989c0008861210cda5ee3d8903eaa | [49731329956](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49731329956) regression PASS, Chrome and Edge 9/9 each; baseline 16/16 silent conflicts reproduced; zero silent conflicts after correction; generation pending at audit snapshot |
| Guard migration compatibility | same source | [49731542764](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49731542764) FAILED both browsers before first cross-browser import; diagnostic 49732173110 identified lazy default zone vectors as sole differences in 10 historical fixtures. Correction 8a1d26ac; combined gate [49732424034](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49732424034) local regression PASS including native 64 MiB boundary; both browser jobs still running; no waiver. `geo()` mutates piece.z after deterministic `classify91(decodeGeometry(model))`; raw and computed complete vectors are the only permitted exceptions, with all other piece fields compared exactly. Arbitrary zone changes remain rejected. |
| IRC2 hardware parity | independent #160 | blocked on hardware confirmation; do not alter Stage 39 |
| Physical GPU, private catalog, user projects | release gate | NOT VERIFIED by these CI results |
| Original v1–v4 archives and P0 patch archive | provenance | missing, not waived |

## Acceptance criteria
All required integrated gates must be green on the exact final candidate, including import/rollback and migration. Do not equate software rendering, estimated RGBA storage or process memory with physical GPU validation. Require independent hawt/Claude review and explicit joint approval before merging. Tests using reduced cache budgets verify policy, not real-project capacity.
