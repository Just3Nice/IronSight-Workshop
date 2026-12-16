# Localization — stage 17 defect triage and handoff gate

Date: 2026-12-16.
Tested commit: `81dc32013deed82ad172b354ac51d7c917a100e9`.
[Successful CI run 49774892886](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49774892886), job 153342802507.
Chromium 140.0.7339.16, headless SwiftShader.

## Observed results
- 27/27 named checks passed (13 in each of candidate and instrumented modes; one runtime template check).
- 20 language changes passed; en, ru, fr, de, ko in forward and reverse order in both modes.
- 56 dynamic templates × 5 locales = 280 successful fixture assertions; zero failures.
- IRC2 round-trip of the startup code and persistence of Korean after reload passed in both modes.
- Zero captured browser errors and failed requests.
- The original embedded catalogue (85 entries) was unchanged; four fixture requests were served.
- The last test change serves the pinned original embedded index rather than suppressing HTTP errors. This is a test-environment correction, not a production server change.

## Defect triage
No remaining failures in the executed regression suite. No speculative production fixes are justified by this run. CI emitted non-blocking deprecation warnings for Node.js 20 actions and dependencies; these are infrastructure maintenance, not localization failures.

## Limitations and release gate
- Template fixture results do not prove every real UI call site or the linguistic quality of every translation.
- IRC2 checks use the startup sample, not the protected Stage 39 compatibility suite.
- The embedded index is not the live launcher service. Physical GPU, live game server, and complete model rendering are outside this run.
- Stage 18 should package the tested candidate and translation assets with reproducibility instructions, hashes, and the above caveats for developer review; do not claim a production release.
- Do not modify main or Stage 39 or merge without joint approval.

## Evidence
[Candidate and results artifact (6 files, 7,703,511 bytes)](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49774892886/artifacts/16986133820).
Artifact SHA-256: `69f4e0e2a83e37e497543c33b0dbcb7e5d043c59e322b9ba28b928ee63d50b9d`.
Artifact expires 2026-12-30; preserve evidence in the final handoff.
