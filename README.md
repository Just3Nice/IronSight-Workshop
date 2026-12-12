# IronSight Workshop

A development workspace for organizing and improving the IronSight Workshop 0.92 editor and its asset library.

> Status: repository initialized. The original editor source and asset files have not yet been added.

## Goals

- Preserve the existing Workshop 0.92 editor as the baseline.
- Add a searchable asset library for weapons, skins, textures, stickers, effects, and models.
- Keep editor changes separate from original source/assets where practical.
- Document import formats, asset metadata, and compatibility.
- Avoid committing large binary asset collections until storage and licensing are reviewed.

## Planned structure

```text
editor/             Existing editor source and later editor changes
asset-library/      Asset catalog, metadata, and organized assets
importers/          Import and conversion utilities
projects/           Example or test projects
documentation/      Setup, formats, workflows, and technical notes
```

## Current baseline

The intended starting point is Workshop 0.92. No editor files are present in this repository yet. Add the original editor source before making code changes so it can be inspected and preserved.

## Working principles

1. Keep an untouched copy of the original editor.
2. Make changes on a separate feature branch.
3. Test each change against the original workflow.
4. Store large binary files outside normal Git history when appropriate (for example, Git LFS or separate asset storage).
5. Record asset origin and usage permissions where known.

## Next step

Add the original Workshop 0.92 editor source (for example, `Workshop_092.html`) so the project structure and integration plan can be based on the actual code.
