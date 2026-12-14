# Stage 3 — immutable geometry sharing, estimated cache budget and catalog stress

Stacked on the source-identity/concurrency and retained-heap QA candidates. This branch remains isolated from main and feature/studio-104.

## 1. Reduce repeated deep copies safely

- Verified local geometry files can be read through `getShared`: the parsed object graph is deeply frozen and returned by stable reference while it remains in the LRU.
- `createGeometryView104` shares immutable raw `parts` descriptors and nested piece vectors, but shallow-copies each top-level piece record. The editor can still write per-model `piece.z` and replace `piece.ln` without crossing into another skin.
- Ordinary `get` continues to return a deep mutable copy. Unverified remote sources and externally mutable imported models do not gain cross-request persistent sharing.
- Regression tests cover stable identity, deep freezing, per-model zone/link isolation and ordinary mutable-read isolation.

## 2. Separate source bytes from an estimated object-graph budget

The LRU tracks both:
- `sourceBytes`: exact manifest/file byte sizes;
- `estimatedBytes`: deterministic object-graph estimate based on strings, arrays, object/key overhead, primitive payloads and unique object references.

Default admission limits are 16 MiB source bytes and 64 MiB estimated object graph, plus 16 entries. The estimator is conservative bookkeeping, **not a V8 heap measurement or hard RAM guarantee**. Browser GC/heap and OS process RSS probes remain the calibration evidence. Bypassed entries are still returned to callers but are not retained in the LRU.

## 3. Repeatable large-library stress

Both baseline and candidate process every imported catalog entry in three repeated rounds, with deterministic batches of four assets. Candidate rounds resolve referenced geometry through the shared immutable path. Each pass checks that cache entry count, source bytes, estimated bytes, queue depth and concurrency stay within limits.

The browser report includes:
- 75 ms sampled V8 heap peak and before/after-GC heap;
- best-effort aggregate Chrome process RSS from CDP process IDs and Linux `/proc/<pid>/status`;
- per-round catalog count, referenced geometry count, elapsed time and cache counters;
- exact browser build and pinned 369-resource archive metadata.

Process RSS is a process-list snapshot and can miss very short spikes; it does not include GPU VRAM. If browser-level CDP process enumeration is unavailable, the report marks RSS sampling unsupported rather than substituting a fabricated value.

## 4. Provisional budget interpretation

The current candidate policy exposes three enforceable cache-admission bounds:
- no more than 16 retained entries;
- no more than 16 MiB of exact source-file bytes;
- no more than 64 MiB of estimated object-graph footprint.

These limits bound the cache's own retained entries, not all editor memory. The estimator is a deterministic relative accounting model and must not be equated with V8 heap, browser RSS, or GPU memory.

The prior 369-entry baseline/candidate run measured approximately 6.8–8.9 MiB additional V8 heap after forced GC and approximately 79–124 MiB additional sampled process RSS. Those observations are not yet a calibrated hard budget: RSS includes browser processes and runner noise, and the peak delta was not stable across engines. A provisional investigation threshold of +16 MiB retained V8 heap is reasonable for flagging a material cache-retention regression, but must be revisited after repeated CI runs.

The browser benchmark now forces GC after each of the three full catalog stress rounds and records the retained heap after each round. This makes progressive retention/leak-like growth visible instead of reporting only one final sample. The 75 ms V8 peak and 100 ms RSS sampler remain best-effort sampled maxima and can miss shorter spikes.

GPU VRAM is not directly observable from ordinary page JavaScript or the current headless CDP runner. Do not infer it from process RSS or WebGL allocation estimates. A separate GPU-device test on supported hardware is required before assigning a VRAM budget.

## 5. Imported geometry snapshot budget and validation

Imported-model snapshots use a separate bounded LRU (16 entries / 32 MiB estimated retained graph by default). Its entries account for both the retained imported source object and the frozen geometry-only snapshot; unrelated texture payloads are not copied into the snapshot. The source identity key and snapshot are retained only while admitted, so this additional store cannot grow without bound. Oversized or disabled entries are returned for the current request but bypass persistent retention.

Snapshot inputs must be serialized immutable payloads (JSON-compatible geometry descriptors). Mutable ArrayBuffer / typed-array inputs are rejected by the snapshot store. The per-model view copies binary payloads if it receives any, preserving decoded position/normal buffer isolation.

The browser matrix includes an explicit synthetic pair of imported skins that resolve one shared geometry through the production lazy loader and then pass through the production geometry decoder. It asserts one snapshot miss followed by a hit, shared frozen raw descriptors, per-model mutable piece records, and independent decoded typed arrays. The fixture runs in both baseline and candidate; candidate-only sharing assertions are scoped to the candidate. This avoids claiming that the archive's 369 resource entries exercise a geometry dependency when its observed dependency count is zero.

The imported-snapshot estimate cap (32 MiB) and verified-file LRU estimate cap (64 MiB) are separate admission budgets. Their combined retained estimate is reported and checked against 96 MiB. This is still an estimator, not a hard heap/RSS cap. Actual V8 heap after GC and sampled process RSS remain the calibration signals.
