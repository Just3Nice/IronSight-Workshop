# Workshop 0.104 — performance evidence baseline
2026-12-16. Evidence collected from the already completed #176 integrated regression, not a new performance optimization or release approval. PR #178 migration blocker remains independently gated.

## Texture memory, Chrome headless / SwiftShader
Source: [49730328511 / texture-memory](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49730328511/job/153194660372), tested merge SHA dca76703675dda10f615728c332b6c8ee26de2f3, artifact 16968595844.

| Resolution | Tabs | Renderer RSS MiB | JS heap MiB | Inactive runtime raster bytes | Serialized long strings bytes |
|---|---:|---:|---:|---:|---:|
| 2048 | 1 | 635.1 | 39.3 | 0 | 0 |
| 2048 | 3 | 682.3 | 49.2 | 0 | 19696400 |
| 2048 | 5 | 713.4 | 58.8 | 0 | 39411344 |
| 2048 | 10 | 787.3 | 82.5 | 0 | 88729976 |
| 4096 | 1 | 708.5 | 39.3 | 0 | 0 |
| 4096 | 3 | 831.1 | 55.0 | 0 | 31932248 |
| 4096 | 5 | 858.7 | 70.4 | 0 | 63891448 |
| 4096 | 10 | 1024.1 | 108.8 | 0 | 143699120 |

Growth 1→10 tabs: 2K RSS +152.2 MiB / heap +43.2 MiB; 4K RSS +315.6 MiB / heap +69.5 MiB. Existing QA gates 500 MiB RSS growth and 256 MiB heap growth both passed. Serialized strings are a separate diagnostic metric, not additive to RSS/heap. No VRAM estimate.

Regression job 153194660465 reported synthetic 12-model stress: 5,173,007 characters, save 9 ms, reopen 116 ms. Single run, browser-free integration, not a UI latency benchmark. Native browser test independently reports 4K renderer RSS 647→970 MiB for 1→10 tabs.

## Required next evidence (not yet executed)
Repeat same tests on exact final candidate after #178 compatibility gate, with multiple independent samples and retained raw metrics. Measure actual project imports/exports and renderer frame time, model switching, brush edits, idle and repeated tab cycles. Use the existing prior import PSS audit 49724161353 and #173 comparison 49724546402 as historical context only. Real catalog, actual hardware GPU, and real workload capacity remain unverified.
