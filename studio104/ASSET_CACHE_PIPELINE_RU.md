# Stage 3 — source identity and bounded resource loading

Stacked follow-up to PR #39, based on feature/studio104-lru-benchmark at 734555fc6b201a58d8c4bcfb323307c4f23e4f9d. This branch does not modify the release runtime, main, feature/studio-104, PR #38 or PR #39.

## Implemented

- Remote single-flight keys include a stable identity token for the actual bridge object and resource ID. Replacing bridge A with bridge B cannot attach a new caller to A's pending Promise.
- One shared limiter (default four active reads) is used by both verified local-file reads and remote/geometry reads. Its queue exposes active, queued, peak, completed and cancelled counters.
- Lazy slot jobs are tracked by index and current slot object. Replacing a slot or source aborts the previous job. Queued work is removed before it consumes a worker. Active HTTP fetches receive an AbortSignal; adapters that do not support cancellation remain protected by the stale-result commit guard.
- Shared in-flight requests count subscribers: cancelling one consumer does not cancel a request still needed by another; queued work is aborted when all consumers leave.
- Added regression tests for bridge replacement, same-source single-flight, subscriber cancellation, concurrency high-water, queue cancellation and slot replacement.
- Added a dedicated CI workflow with native cache/LRU/smoke checks and a pinned 369-entry Chrome/Edge browser matrix.

## Boundaries

The source-byte cap is not an estimate of JavaScript heap or GPU memory. This follow-up does not claim to solve heap expansion/copy overhead; the browser benchmark still needs repeated, controlled measurements. Physical GPU/VRAM is not covered. Remote results remain transient unless a trusted manifest hash/version is available.

## Acceptance evidence

Require the exact merge SHA, all unit tests, cache/LRU/native File verification, candidate build, editor smoke, and Chrome/Edge 369-entry catalog matrix. The Stage 3 memory gate stays open until measured heap/copy overhead is explained and the before/after measurements are repeated under controlled conditions.
