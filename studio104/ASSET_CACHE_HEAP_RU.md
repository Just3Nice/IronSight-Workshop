# Stage 3 — retained heap probe

Stacked on the resource concurrency candidate. This is a measurement-only follow-up; it does not alter the editor runtime, cache policy, project formats or the LRU source-byte admission cap.

## Measurement design

For both unchanged baseline and LRU candidate, the 369-entry local catalog scenario records:
- CDP V8 heap used/total bytes immediately before forced GC;
- CDP V8 heap used/total bytes after two HeapProfiler.collectGarbage requests;
- a 75 ms best-effort heap sampler covering catalog import, preview switching and controlled cold/warm reads;
- browser, version, scenario and cache counters.

This separates transient/uncollected allocation from memory still reachable after GC. The sampled maximum is an observed peak at 75 ms resolution, not a guaranteed instantaneous maximum. Heap values do not include full browser RSS or GPU VRAM.

## Interpretation rules

- Compare baseline and candidate in the same CI browser/browser version.
- Use post-GC used bytes as retained-heap evidence; do not infer an exact object-by-object breakdown from it.
- A high pre-GC / lower post-GC gap indicates transient allocations or delayed collection.
- A high post-GC delta indicates retained objects, including cache entries and materialized catalog state.
- The cache source-byte counter remains a separate metric, not an estimate of heap.
- Keep the Stage 3 memory gate open until repeated runs and a controlled explanation of any persistent delta exist.
