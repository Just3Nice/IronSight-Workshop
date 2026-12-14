# IRC compatibility guard — 0.104
Base 8ffa30ee02c13ea6f7f3293f4de3d83fdbfc151d. Stage 0/7, roadmap #9, no protocol revision.

Confirmed source defects: currentCode compressed without checking its own decode limits (400000 UTF-8 bytes and 40000 Base64URL characters). parseDesign silently skipped missing/lazy model references. Motion, transforms, other model zones/patterns and UV surfaces are stored in .workshop but not IRC2.

Changes: symmetric size gate, validates object through existing decoder, rejects missing/ambiguous/lazy references after loadGunsNamed, clear fallback message, disables stale copy after project mutation, checks applyCode return. Loss guards block unsupported workspace data rather than misleading code; conservative policy: even opening an editable UV surface requires .workshop until reliable empty-surface detector exists. IRC1/v2/v3 format unchanged. No automatic flattening. No change to lazy restore.

19 browser assertions per browser; 5 boundary checks inject a compressor returning controlled payload lengths, other tests use real browser codec. Synthetic data, not original launcher. No proof of pixel equality, external launcher, real user codes or atomic rollback after applyCode failure. Strict missing-model rejection intentionally changes previous partial-load behavior.

Generated HTML not committed: GitHub blob upload of 11 MB failed with h2 protocol error. In this isolated branch workflows regenerate HTML before prepare.py, upload generated artifact; before integration senior must rebuild and commit HTML and restore normal reproducibility check in the main workflow. Local command: python3 studio104/build.py && python3 prepare.py. CI status not yet verified.
