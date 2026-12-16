# Workshop 0.104 stabilization — compatibility report
Date: 2026-12-16. Candidate pinned at `6909de4e3b6d492296ac93fddcef5e7ea05c54f6` (Draft #175 stack). Audit branch only; not a release approval.

## Stage 5 evidence
| Matrix | Chrome | Edge | Provenance |
|---|---:|---:|---|
| 0.95, 0.100 (v5); 0.101, 0.103, candidate 0.104 (v6) | 5/5 | 5/5 | Actual native historical exporter downloads, two painted models and surfaces, mask flags, pattern opacity, edit → download → file reopen → download. |
| v1, v2, v3, v4 | 4/4 | 4/4 | Synthetic explicit reader-schema fixtures; not archival exports. v1 nonempty full 4096²; v2 layer data; v3 mask and inversion; v4 PBR and placement. Inspect live RGBA and roundtrip v6. |

- Historical run [49729170289](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49729170289); both jobs success. Artifact IDs Chrome 16968135920, Edge 16966443952. Producer HTML and original fixture SHA-256 in JSON.
- Legacy synthetic run [49729494745](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49729494745); both jobs success. Artifact IDs Chrome 16967795949, Edge 16967428131.
- Cross-browser test `qa/stabilization/cross-browser-migration.cjs` loads actual opposite-browser exports and edited v6 files from the first run; checks source fixture SHA-256 and structured semantic equality on export. 20/20 cases PASS (10 each direction). [49729793750](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49729793750) both jobs success. Total Stage 5 evidence: 38/38 cases on pinned #175 candidate. This does not certify the subsequent integrated build.
- Missing archive v1-v4: cannot infer historical compatibility from synthetic probes. Not all historical editor revisions 0.95–0.104 individually tested; sampled revisions listed above. User projects/private catalog and full hardware coverage pending. Tests don't certify all PCF/material/effect combinations or physical GPU memory. No schema changes or main/production merges.

## Review
@hawt / Claude: review source and CI fixtures, decide whether additional archived samples can be supplied before release approval. Preserve Stage 39 independent work.

## Integrated candidate
Branch `stabilization/104-integrated-candidate` combines #165, #168 and the #166/#169–175 stack at merge commit `762eea1f0d44f61af47c1b94b240421d62b367b4`. [Build gate 49730044288](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49730044288) pending. Stage 6 must rerun combined browser and renderer tests; no release approval.
