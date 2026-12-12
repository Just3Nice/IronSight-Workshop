# Workshop 0.98 — технический разбор и план (RU)

Дата проверки: 12 декабря 2026. Проверена ветка feature/particles-098, commit 16f0ffb. Это статический разбор исходников и дизайн-предложение, а не полный runtime audit.

## Краткое резюме

Приоритеты:
1. P0 — исправить прозрачность/материалы PCF, вызывающие чёрные квадраты.
2. P0 — вернуть Zone fill Plain по умолчанию, сохранив выбранный skin.
3. P1 — получить воспроизводимую сборку из модулей и разделить большой inline-код.
4. P1 — упростить рабочий интерфейс без потери экспертных функций.
5. P1 — сделать ресурсы доступными автоматически через локальную папку игры или разрешённые versioned packs.

Проблема чёрных квадратов пока не воспроизведена на исходном архиве. Доступный GitHub содержит PCF importer/decoder source, но не содержит сам проблемный TF2_Workshop_Particles.zip и набор VMT/VTF. В Library есть manifest, где бинарные пути пустые, записи имеют inventory-only, license unknown и permission review-required. Причину нельзя объявлять доказанной, пока не получен reproduction pack.

---

## P0. PCF: чёрные квадраты вокруг частиц

### Подтверждённые факты по исходному коду

1. pcf98/material.js: vtf97() декодирует DXT1, DXT3, DXT5, DXT1_ONEBITALPHA, RGBA/ABGR/RGB/BGR/ARGB/BGRA/BGRX, I8, A8 и UV88. Неизвестный формат вызывает ошибку.
2. vmt97() сейчас извлекает только $basetexture, $additive и $overbrightfactor.
3. В этом парсере не представлены явно $translucent, $alphatest, $vertexalpha, $vertexcolor, $selfillum и дополнительные shader/material flags.
4. styleSpec97() задаёт add97 из $additive, а если VMT отсутствует — использует эвристику по имени материала. Это может не соответствовать реальному Source material.
5. pcf98/draw.js выдаёт premultiplied alpha: shader умножает RGB на итоговую alpha. Для обычного прозрачного режима применяется ONE / ONE_MINUS_SRC_ALPHA; для additive — ONE / ONE. Эта пара выглядит математически согласованной, но требует fixture tests и проверки в renderer.
6. draw96() меняет WebGL state и не восстанавливает полностью исходные program, texture, blend, depth, attrib и pixel-store settings при исключении.
7. texture98() сохраняет декодированную текстуру через WebP data URL quality 0.94. Потери на полупрозрачных границах ещё не исключены.
8. match97() сначала пробует полный путь, затем basename через логическое OR. Если basename alias установлен в null как неоднозначный, fallback всё равно может повторно выбрать basename.
9. sheet98() интерпретирует UV rectangles и frame timing; неверный UV/frame mapping может вырезать прямоугольные участки атласа.

### Вероятные причины, в порядке проверки

- VMT flags не учитываются, поэтому редактор использует неверный режим смешивания/alpha test.
- Неоднозначный texture basename приводит к подстановке другой VTF.
- Alpha теряется или меняется на этапе VTF decode → Canvas → WebP encode → Image decode → WebGL upload.
- Отдельный VTF format / alpha channel декодируется с ошибкой.
- SHEET UV rectangle или atlas padding неверен, и соседний кадр/фон атласа попадает в particle sprite.
- WebGL state предыдущего renderer pass не восстанавливается после draw/error, и следующий кадр отображается с неверным blend state.

### План диагностики

1. Получить один проблемный эффект с точными файлами PCF + VMT + VTF, включая связанные зависимости и SHEET data.
2. Включить журнал: имя PCF/system, layer index, VMT, resolved base texture, VTF format, width/height, flags, frame count, atlas UV, alpha min/max, доля полностью прозрачных и частично прозрачных пикселей.
3. Сделать диагностический просмотр исходной VTF на шахматном фоне и отдельный alpha-only preview.
4. Создать синтетические VTF fixtures для DXT1, DXT3, DXT5, RGBA8888, BGRA8888. Проверить известные alpha значения и некорректные/truncated inputs.
5. Сравнить PNG lossless и WebP на одном декодированном изображении, сохраняя одинаковые UV/alpha.
6. Исправить material matching так, чтобы ambiguity не разрешалась повторным basename fallback.
7. Расширить VMT material descriptor и явно разделить additive, premultiplied source-over, straight-alpha source-over и alpha-test режимы, только когда это подтверждается VMT/shader semantics.
8. В draw96() обернуть state changes в try/finally и восстановить состояния renderer. Не менять blend function вслепую, если вызывающий renderer рассчитывает на уже активный blending.
9. Проверить SHEET rect normalization/padding и frame index selection.
10. Добавить UI предупреждение о missing/unsupported texture вместо тихой замены на чёрный прямоугольник.

### Дополнительная проверяемая гипотеза после сверки форматов и WebGL

- Source VMT references distinguish $translucent and $alphatest from $additive. The current parser ignores these properties; they can affect whether texture alpha is interpreted as smooth translucency or binary cutout. References: https://steamcommunity.com/sharedfiles/filedetails/?id=2162570606 and https://steamcommunity.com/sharedfiles/filedetails/?id=152260849.
- VTF documentation notes that DXT1 is usually used without alpha, with only one-bit alpha available, while DXT3/DXT5 are used with alpha. A material requesting cutout/transparency while its texture is opaque/no-alpha can therefore produce a full rectangular sprite unless the material's intended blend/cutout logic is reproduced. Reference: https://noskill.gitbook.io/titanfall2/documentation/textures/valve-texture-format-vtf.
- The current VTF decoder does not implement format 6 IA88 or high precision formats 24/25. These should be reported as unsupported. They are not proven to cause black squares, but an actual TF2 archive should be scanned for their frequency.
- WebGL specification warns that Canvas 2D pixels are internally premultiplied and that uploading them with UNPACK_PREMULTIPLY_ALPHA_WEBGL=false can require lossy un-premultiplication. The current path decodes VTF into Canvas, draws/crops it, encodes WebP, and later uploads an Image with UNPACK_PREMULTIPLY_ALPHA_WEBGL=false. This is a credible source of damaged semitransparent edges/halos, though not yet a confirmed cause of large opaque squares. Reference: https://registry.khronos.org/webgl/specs/latest/1.0/.
- Compare PNG lossless transport with the current WebP path; do not change the pixel-store flag blindly because the current shader expects straight RGB and multiplies by alpha.

### Критерий готовности

- Набор тестовых VTF alpha fixtures проходит.
- Несколько исходных TF2 эффектов показывают правильную прозрачность, включая анимированные кадры.
- Нет чёрных прямоугольников на проблемных примерах.
- Console/WebGL errors отсутствуют или явно диагностированы.
- Неподдерживаемые форматы обозначаются как unsupported, а не как валидная чёрная текстура.

### Данные, нужные от владельца

Нужен исходный TF2_Workshop_Particles.zip или минимальный набор:
- один проблемный .pcf;
- связанные .vmt;
- связанные .vtf;
- SHEET/animation data, если не встроены;
- скриншот или короткое видео проблемного эффекта.

Пока этих байтов нет, утверждение о конкретной причине остаётся гипотезой.

---

## P0. Zone: Plain по умолчанию

### Точное место изменения

В Workshop_098.html найдены две принудительные установки Pattern A:

- defaultDesign(): после создания zones выполняется d.zones.forEach(z => { z.f = 'a'; z.s = 100; }).
- selectGun(): при переключении модели выполняется design.zones.forEach(z => z.f = 'a').

### Новое требование пользователя

- Новая модель должна показывать собственную исходную текстуру/скин — Zone fill Plain.
- Не выбирать Plain (no skin) в gun/skin selector. Выбранный skin остаётся выбранным.
- Pattern A/B и A+B применяются только вручную к нужным зонам.
- Вернуться к ранее редактируемой модели — восстановить её собственные Zone настройки, не сбрасывать их при каждом selectGun().
- Не терять ручные слои, наклейки, finish и project edits.

### Проверки

1. Новая модель показывает исходный skin.
2. Pattern A/B выключены пока пользователь их не включил.
3. Выбранный skin variant сохраняется.
4. Смена A → B → A восстанавливает настройки каждой модели.
5. Save/load проекта восстанавливает все Zone fills.
6. Старые .workshop проекты мигрируются предсказуемо; не переписывать старые данные молча.

---

## P1. Статический аудит размера и структуры

Метрики получены статическим анализом HTML, не являются runtime performance benchmark:

| Build | HTML chars | Embedded WS_DATA | App script | Styles | CSS rules | Unique selectors | Repeated selectors | IDs |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.95 | 11,141,494 | 4,449,540 | 6,615,260 | 9 | 497 | 456 | 31 | 406 |
| 0.97 | 11,165,202 | 4,449,540 | 6,638,968 | 10 | 514 | 471 | 33 | 408 |
| 0.98 | 11,173,054 | 4,449,540 | ~6,650,000 | 10 | 514 | 471 | 33 | 409 |

Положительные находки:
- Дубликаты HTML IDs не обнаружены.
- Editor data и application script отделимы по размеру.
- CSS повторные правила есть, но число не означает автоматически баг: часть правил намеренно переопределяет предыдущие стили.

Риски:
- HTML — огромный inline bundle, который трудно диффать и ревьюить.
- Два пустых script blocks присутствуют.
- PCF98 source modules отдельно лежат в pcf98/, но release HTML содержит большой inline script. prepare.py восстанавливает gallery90.js, а не строит PCF modules из source tree. Источник истины должен быть однозначным.
- В CSS есть серия patch overrides и повторяющихся selectors, что повышает риск каскадных конфликтов.
- В HTML используются внешние Google Fonts links; для offline build следует убедиться в корректном fallback или лицензированном локальном наборе.

### Предлагаемая структура

- src/core — state, events, project lifecycle
- src/renderer — WebGL, 2D canvas, resource lifecycle
- src/catalog — models, variants, search/filter/import
- src/patterns — Pattern A/B and layers
- src/zones — zone fill/masks/UV mappings
- src/materials — finish, wear, VMT/VTF
- src/effects/pcf — ZIP, PCF parser, VTF, SHEET, particle simulation, renderer
- src/stickers — stickers/decals
- src/storage — .workshop, IndexedDB, cache
- src/ui — shared controls, dialogs, workspace panels
- data/manifest — versioned metadata and dependencies
- tools/build — deterministic release builder

### План аудита

- node --check for every source file.
- ESLint/Prettier with a gradual baseline rather than mass reformatting.
- Unit tests for parsers, materials, project serialization, model mapping.
- Playwright smoke tests for 0.98.
- Browser profiling for load, frame time, heap, texture cache and long tasks.
- WebGL context-loss/restore and resource-disposal tests.
- Cancel stale asynchronous jobs when user changes model or closes a panel.
- Memory budget for images/canvases/decoded VTF and predictable cache eviction.

Refactor incrementally; do not rewrite the whole renderer or project format in one pass.

---

## P1. Compact interface proposal

Suggested workspaces:

1. Model — choose weapon/skin, search and import.
2. Appearance — Pattern A/B, layer stack, blend and generator.
3. Zones — Plain / A / B / A+B / Solid, with only key zone controls initially visible.
4. Finish & decals — material, wear, stickers and decals.
5. Effects — built-in effects and PCF library; show settings for selected effect only.
6. Project & export — save/autosave, undo/redo, import/export/share.

Interaction principles:
- Keep model, skin, preview and project status visible.
- Display controls only for current workspace/tool.
- Move rarely used controls into Advanced; do not remove them.
- Put layer-specific options in contextual properties, not everywhere.
- Collapse batch operations and advanced zone controls.
- Use consistent labels, buttons, status/errors and keyboard shortcuts.
- Add tooltips and reversible actions.
- First map the existing controls and workflows before moving IDs or DOM; preserve project compatibility and event handlers.

Success criterion: a new player can select model, see original skin, apply one pattern/effect and save without navigating many unrelated panels.

---

## P1. Player resource delivery

### Option A: one-time local game folder access

Web browsers cannot silently scan all user disks. The page must ask the player to select a folder or files. After consent:
- index the selected game folder/VPKs;
- resolve PCF → VMT → VTF dependencies;
- report missing files;
- use directory handles only where browser supports them and user permission remains granted;
- cache metadata/decoded previews locally.

A Desktop/Electron wrapper may search common Steam Library paths and libraryfolders.vdf, but it should present the found install path and ask user to confirm. Do not silently crawl disks.

### Option B: versioned resource packs

For resources that may legally be distributed:
- manifest with version, hashes, dependencies, game/build compatibility, license and permission;
- lazy download for selected model/effect;
- optional Download all;
- IndexedDB/Cache API offline cache;
- re-download only files whose hashes/version changed;
- clear cache, inspect storage usage, and resume failed downloads.

### Important rights constraint

The accessible asset manifest currently has license unknown / permission review-required. Do not distribute TF2/Valve original game files in a shared pack until redistribution rights are confirmed. Local reading of player-installed files is the safer default for such data.

---

## Что уже сделал младший GPT

- Проверены ветки 0.95–0.98, PCF96/97/98, TF2 extractor.
- Проведён статический анализ размера HTML, встроенных данных, JS и CSS.
- Найдены две точки, которые насильно включают Pattern A.
- Изучены VTF decoder, VMT parser, SHEET mapping, WebGL blending и ZIP reader.
- Подготовлен список наиболее вероятных причин чёрных квадратов и план воспроизводимых тестов.
- Подтверждено, что исходный проблемный TF2 particle ZIP отсутствует в доступных GitHub/Library файлах.
- Workshop 0.95 прошёл полный Playwright QA 8/8 в отдельной QA ветке; это не заменяет проверку 0.98.

## Что не выполнено

- Сам runtime-код Workshop 0.98 пока не менялся.
- Причина чёрных квадратов не доказана без реальных проблемных PCF/VMT/VTF файлов.
- Не выполнен полный visual QA 0.98.
- Zone Plain fix не реализован, только локализованы строки кода.
- Архитектурная декомпозиция и UI redesign не реализованы.
- Resource manager / Steam auto-detection / CDN packs пока только спроектированы.
- main, PR #2 и feature branches старшего не изменялись.

## Очерёдность

1. Получить reproduction pack и исправить PCF alpha/material issue.
2. Реализовать Zone Plain default + per-model persistence.
3. Добавить VTF synthetic alpha tests и browser regression.
4. Сделать build/source-of-truth и модульную декомпозицию.
5. Переработать интерфейс.
6. Отдельно реализовать resource manager после решения лицензирования.

Все изменения runtime — отдельными PR. Никаких merge или прямых изменений main без согласования владельца.