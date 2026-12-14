# IronSight Workshop 0.104

Development branch for the local editor. Run `python3 prepare.py` from the repository root, then open `Workshop_104.html` in Chrome or Edge. The packaged download already contains the gallery. See [README_RU.txt](README_RU.txt) for controls and [regression checks](studio104/TESTS_RU.md) for validation.

Each tab has its own project, camera and in-session history. Save tabs stores a local checkpoint. Export individual .workshop v6 files for portable backups. Browser checkpoints do not include undo history.

Export checks the 64 MiB size limit and resource budgets before starting a download. Import limits are defined in studio104/import-limits.js. Keep original files if an import exceeds these limits. Do not commit private projects, game archives or credentials. Keep work on feature branches. Before merging, check both PR checks and the full catalog job on the feature branch. Record manual hardware testing separately.

Press Escape during a brush stroke or opacity adjustment to discard the preview and keep redo available. Switching tabs also discards an unfinished gesture. Undoing the first mask stroke removes the mask. Redo restores it.
