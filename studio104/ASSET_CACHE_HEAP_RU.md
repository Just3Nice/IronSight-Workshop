# Stage 3 — immutable geometry sharing, estimated cache budget and catalog stress

Stacked on the source-identity/concurrency and retained-heap QA candidates. This branch remains isolated from main and feature/studio-104.

## 1. Reduce repeated deep copies safely

- Verified local geometry files can be read through `getShared`: the parsed object graph is deeply frozen and returned by stable reference while it remains in the LRU. Imported `importedModels` records are frozen in place and shared through identity-keyed WeakMap snapshots; replacing an imported record invalidates the old identity without keeping strong references.
- `createGeometryView104` shares immutable raw `parts` descriptors and nested piece vectors, but shallow-copies each top-level piece record. The editor can still write per-model `piece.z` and replace `piece.ln` without crossing into another skin.
- Decoded part views reuse immutable `uv`, `idx` and `pid` typed arrays by descriptor identity; `pos` and `nrm` are decoded separately per model because transforms modify them. Static cache signatures include the encoded source fields, so replacing them forces a fresh decode.
- Ordinary `get` continues to return a deep mutable copy. Unverified remote sources and externally mutable imported models do not gain cross-request persistent sharing.
- Regression tests cover stable identity, deep freezing, per-model zone/link isolation, ordinary mutable-read isolation, WeakMap snapshot invalidation and static/mutable decoded-array separation.

## 2. Separate source bytes from an estimated object-graph budget

The LRU tracks both:
- `sourceBytes`: exact manifest/file byte sizes;
- `estimatedBytes`: deterministic object-graph estimate based on strings, arrays, object/key overhead, primitive payloads and unique object references.

Default admission limits are 16 MiB source bytes and 64 MiB estimated object graph, plus 16 entries. The estimator is conservative bookkeeping, **not a V8 heap measurement or hard RAM guarantee**. Browser GC/heap and OS process RSS probes remain the calibration evidence. Bypassed entries are still returned to callers but are not retained in the LRU.

## 3. Repeatable large-library stress

Both baseline and candidate process every imported catalog entry in three repeated rounds, with deterministic batches of four assets. Candidate rounds resolve referenced geometry through the shared immutable path and decode each available model's geometry. The report counts decoded models/parts, imported snapshot hits and static decoded-array reuse. Each pass checks that cache entry count, source bytes, estimated bytes, queue depth and concurrency stay within limits.

The browser report includes:
- 75 ms sampled V8 heap peak and before/after-GC heap;
- best-effort aggregate Chrome process RSS from CDP process IDs and Linux `/proc/<pid>/status`;
- per-round catalog count, referenced geometry count, elapsed time and cache counters;
- exact browser build and pinned 369-resource archive metadata.

Process RSS is a process-list snapshot and can miss very short spikes; it does not include GPU VRAM. If browser-level CDP process enumeration is unavailable, the report marks RSS sampling unsupported rather than substituting a fabricated value.
