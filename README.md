# Ironsight Revival · Editor Lab

[Скачать эту ветку целиком](https://github.com/Just3Nice/IronSight-Workshop/archive/refs/heads/codex/revival-optics-map-qa.zip) · [Запуск и проверка](LAB_RU.md)

Распакуйте ZIP и откройте **Lab.html** в Chrome или Edge. Собственные страницы редакторов подключаются локально.

[Установка прицела и окраска](examples/optic/README.md) · [Контрольные карты, замеры и сравнение GLB](examples/map/README.md)

Кнопка **Проверить карту** в Lab.html доступна сразу. Для открытия образцов и проверки ZIP редакторы не нужны.

---

# Ironsight Revival · original-tools

Скачайте [ZIP этой ветки](https://github.com/Just3Nice/IronSight-Workshop/archive/refs/heads/original-tools.zip), распакуйте и откройте **Start.html** в Chrome или Edge. Локальный поиск читает оглавления RAR и ZIP. Встроенная проверка сравнивает сохранения карт и скинов и проверяет экспорт моделей. Инструменты работают без входа в аккаунт и PowerShell.

- [Поиск редакторов и проектов](ORIGINAL_TOOLS.md)
- [Проверка сохранений, масок, GLB и серий проектов](PROJECTS_RU.md)
- [Как проверить перенос дизайна и совместимость прицелов](TRANSFER_RU.md)

Download the branch ZIP, extract it and open **Start.html** in Chrome or Edge. Choose English, Russian, French, German or Korean from the menu. The offline tools inspect archive indexes, compare saved projects with a reference, flag changes to zone settings and check GLB exports. No installation or game files are included.

---

## Historical repository overview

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
