# IronSight-Workshop — архив технического контекста

Срез: 16 декабря 2026 года. Архивная ветка создана от main; исходники и активные рабочие ветки не меняются. Это восстановительный индекс, не свидетельство завершения всех задач. Исторические отчеты отражают состояние на момент их написания; новые результаты не отменяют старые неудачи. Данные ниже реконструированы из доступных переписок, если не указано иное. Повторная проверка CI в рамках архива не проводилась.

## Полные доступные документы
- [Полное техническое досье и требования](originals/project-dossier-and-requirements.txt)
- [Аудит Workshop 104, 14 декабря](originals/2026-12-14-workshop-104-audit.md)
- [Глубокое исследование Stage 39](originals/2026-12-15-stage39-deep-investigation.md)
- [Фактическое состояние Stage 39](originals/2026-12-15-stage39-status.md)
- [Полное ТЗ стабилизации, этапы 0–10](originals/2026-12-16-stabilization-spec.txt)
- [Анализ оригинального Workshop 0.12](originals/workshop-012-update-analysis.md)
- [Технический отчет автоматизации Qwen](originals/qwen-automation-technical-report.txt)

## Назначение и ранняя история
Самостоятельный редактор игровых скинов IronSight Revival, совместимый с оригинальным Workshop/launcher. Launcher загружает модели по выбору; разработчик сообщал приблизительно о 1000 вариантах оружия, единого опубликованного пакета нет. Категории частей MAIN, ACCENT, DETAIL, EXTRA; независимый выбор деталей, оригинальные материалы, слои, маски, decals, импорт/экспорт IRC2. Не публиковать учетные данные или проприетарные ресурсы без разрешения.
- 30 ноября: IRC2 v3 декодирован Base64URL → raw DEFLATE → JSON; пример 3501 символ, JSON 9342 байта, 20 слоев, 4 зоны, 253 мазка/835 точек, без стикеров.
- Ранний архив локальных моделей: G3A3, FN FAL, SA80, M60E4, Taser; проверялись JS и массивы, полноценный WebGL не подтвержден; 4 синтетические текстуры, без анимации и насадок.
- v0.17: Taser отображался и вращался, оригинальные текстуры, MAIN 6 / ACCENT 10 / DETAIL 31; перемещение в EXTRA, цвета/слои, IRC2 round-trip. SA80: Couldn't load the SA80. Check your connection and pick it again.
- v0.18.1: запуск без ошибок, Taser и категории, Load local model JSON, IRC2 импорт/экспорт.
- Ранний дефект: около 50 элементов были собраны под одним main. Каталог скинов при загрузке guns/ZIP отображал прочерки и преимущественно серые цвета, при этом Game models работал. Требуется полноценная библиотека, включая оригинальные/default skins.
- Ресурсы: архивы guns, data игры, dx9, текстуры, обновленный клиент, отдельные экспортированные skins. Полнота и лицензии не подтверждены; часть экспортов ошибочна. Не считать наличие архива успешным импортом.

## Workshop 104: технические направления
- Stage 3: PR #48 выявил benchmark telemetry и неограниченный WeakMap cache; cumulative PR #52 Draft, 10 коммитов, head 208456f447d38fd49d3cfaf826d9772b8b197adb, база qa/studio104-resource-sharing-budget-da4f, head qa/studio104-imported-shape-budget-db58. Не закрывает весь lifecycle и transient memory peak. Stage 6 PR #47 Draft, нужна семантическая разметка, визуальные тесты, seam-aware отменяемый bake.
- Height16: height16-layer-compositor.cjs, порядок слоев, маски, opacity, Normal/Roughness/Metallic/AO, до 32 слоев; 3297/3297 изолированных тестов, PR #102 CI 7/7; feature/studio104-height16-layer-compositor; PR #103 Draft, браузерный CI не подтвержден.
- Height16 preview: height16-stack-review.cjs, исправление RGB→alpha mask; feature/studio104-height16-model-review, PR #104 Draft, 9 коммитов, 7 файлов, +149/-9, 15/15, 900 областей 64² и 15376 областей 128²; предел 3 слоя/одна UV-колонка/256².
- PBR Height16: feature/studio104-height16-pbr-model, PR #105 Draft, 11 коммитов/10 файлов/+179/-17, 3619/3619, 3584 byte comparisons, 7/7 composition; GLSL в браузере не подтвержден.
- Color composition: feature/studio104-height16-color-composition, 8 коммитов/6 файлов/+87/-5, syntax 3/3, 1920 byte comparisons.
- Dual-column PBR: feature/studio104-height16-dual-column-pbr, 11 коммитов/10 файлов/+71/-34, 6954/6954, 2→2 1860 pixels/1624 viable/0 seam crossings, 1→2 1568 usable regions. Изолированные доказательства не равны stock parity.
- PR #126: 2048 подтверждено на контрольной модели; реальные игровые UV islands добавлены в CI, adaptive PBR renderer не интегрирован.
- P1: планировщик пакетного переноса и оптимизация масок проверялись, последовательная очередь тестировалась, reuse подтвержденных mapping и перенос normals между разными моделями не закрыты. P2: объемные материалы, IRC2, адаптация ICE→QBZ95, интеграция — не закрыты.
- Stage 25: совместимость перенесенных материалов с IRC2, выявление ограничений и предотвращение silent data loss.
- План 38–43: 38 исправление по новым тестам; 39 strict per-pixel IRC2; 40 ICE→QBZ95; 41 интеграция; 42 производительность; 43 сборка разработчику. Не переходить к 40–43, пока 39 не принят.

## Stage 39 — критический блокер
- [PR #159](https://github.com/Just3Nice/IronSight-Workshop/pull/159), Stage 38, Draft, efa0292/ef1ca15; CI [49450404342](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49450404342) Success, 11 jobs. Canvas2D rotation возвращен для Revival при нормализованной загрузке. Исходная разница точного RGBA поворота: 2480 pixels/3924 bytes, max channel delta 1.
- [PR #160](https://github.com/Just3Nice/IronSight-Workshop/pull/160), Draft: strict Chrome/Edge в [49451885842](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49451885842) exit 1. 7e07386: 44 случая; b5a7dfa: 76 production +32 cumulative, software Chromium PASS.
- 6b525d5 → 92a991f (staged import reset и read-only barriers) → 440ed20 (intermediate readback) → 0a00578 (fresh Canvas2D context identity). На этой контрольной точке 9 коммитов; только studio104/irc2-stock-compatibility-browser.cjs, не production.
- Более поздний отчет: de91905, [CI 49510240745](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49510240745), 11/11 jobs PASS с --disable-gpu --disable-accelerated-2d-canvas; Chrome 199/199, Edge 199/199 (76 production +123 historical), 0 mismatches. Аппаратное ускорение не подтверждено. Не считать полноценным production fix.
- Оставшиеся действия: установить влияние intermediate readback; детерминированная композиция; воспроизвести hardware GPU на Chrome/Edge с ОС/версией/GPU; найти первое расходящееся compositing stage; внедрить минимальный подтвержденный fix; полная регрессия и импорт/экспорт без потерь. Нельзя ослаблять strict RGBA acceptance или подменять stock parity CPU-синтетикой.

## Стабилизация 104 (отдельное ТЗ от 16 декабря)
- Исходная ревизия 34f3e7c5c8f4f6df4c1b7f33fae6e92e6a9b246e. План отдельной stabilization/workshop-104; STABILIZATION_BASELINE.md, аудит веток/PR/CI, приоритет P0.
- Исторический отчет Stage 0: 172/172 ветки, 149 Draft PR, 6 конфликтов (#20–23,#26,#28), 14 устаревших target SHA; исходная 34f3e7c и production 8ffa30e воспроизводимы; experiment e2da0db HTML mismatch; npm lock отсутствовал; npm test/stress PASS; backup 26 MB, восстановление и fsck PASS, 269/269 SHA совпали. JPEG STAB-007 выявлен.
- Следующая контрольная точка: stabilization/104-locked-dependencies, 9d2c61f, lock и npm ci закреплены; JPEG 13/13 PASS по отчету. Более поздние результаты необходимо восстановить из GitHub и автоматизации; полное ТЗ не считается завершенным.
- Полная приемка: безопасность проектов и ресурсов, состояние/undo, ошибки/rollback, импорт/экспорт, WebGL lifecycle, совместимость, performance, документация; тестировать каждый изолированный патч.

## Workshop 105
Исторический статус из переписки 16 декабря: 0.105.0 Test, test/workshop-105, [PR #179](https://github.com/Just3Nice/IronSight-Workshop/pull/179) Draft, 15 коммитов, f7ef365, новый CI на тот момент не зарегистрирован; 3/13 = 23.1%. Это не актуальная проверка GitHub.
1. Независимая ветка — отмечено завершенным.
2. Windows EXE — отмечено завершенным.
3. Базовые испытания WebView2 — отмечено завершенным.
4. Каталог моделей и скинов — активен в отчете.
5. Библиотека текстур и масок.
6. Библиотека декалей.
7. Эффекты и материалы.
8. Normal Map и Edge Map.
9. Аксессуары и крепления.
10. Перенос скинов и UV.
11. Пакетная обработка.
12. Комплексные испытания.
13. Единая тестовая сборка.
Последующие обсуждения предлагают временно приостановить 105 и оценить интеграцию нового оригинального Workshop; это предложение, не подтвержденное закрытие ветки.

## Asset Library, локальные помощники и UV
- [PR #162](https://github.com/Just3Nice/IronSight-Workshop/pull/162): очередь миниатюр; 6/6 unit, 12/12 browser Chromium 144.0.7559.96 с имитатором 3D renderer. Реальная GPU parity не доказана.
- [PR #163](https://github.com/Just3Nice/IronSight-Workshop/pull/163): Draft, ai/local-qwen-preview-v1 поверх PR #162; checkpoint 4e9f508266bafd6c9bcaa14e503926a61c815e96. Базовые тесты node asset-library/experimental/preview-session.test.cjs и node asset-library/experimental/preview-webgl-backend.test.cjs, 7+22 группы. 24d0f61 — UV classifier, 9 новых групп, суммарно 38/38; CPU synthetic, отчет не отправлен из-за 403. Интеграция в decoder/backend не завершена.
- Local Bionic: local/bionic-worker 1f4ffacd08ff69aaa14affdf0d06dadfd9eda002 — reject render after dispose, 25/25; c4ced05492786eeb2ea02306765b69b3c9e0ab55 — render after context loss, 26/26; оба не были опубликованы на момент отчетов. QA-004 не начат.
- Claude сообщил 187 веток, 75/80 (93.75%), 5 требуют игровых файлов, около 10000 строк исследований переноса скинов. Независимого подтверждения этих цифр нет; не смешивать с принятыми этапами.

## Дизайн и требования к будущему переносу
- ICE→QBZ95: не накладывать плоскую картинку; перенос с адаптацией геометрии, UV islands, швов, материалов, normals, relief, льда, трещин, кристаллов и масштаба. Сохранять четкость магазина, обеих сторон и сложных деталей.
- Howl: пользователь требовал красно-черную гамму, волка, языки пламени, отсутствие размытия; референсы должны использоваться с учетом прав.
- Отдельное редактирование игровых аксессуаров и присоединение по оригинальным in-game anchors в виртуальной 3D-модели; не менять координаты базовой геометрии. Exploded View 0–100%, поворот/редактирование разделенных деталей, сохранение masks/materials; только визуальная функция редактора.
- Пакетный экспорт моделей, текстур, масок и skins; standalone editor, library с поиском, импорт default skins, возможность передавать разработчику source changes для review.
- Анализ 0.12: архив launcher 113 MB, base + hashed patch, отсутствующий patch payload SHA-256 abf7e7e8b32fa07a405cd4c5cd2a3f15362796a75fe648bf029d1a0a5fe4be9f; нельзя утверждать, что новые форматы изучены без payload. План strict decoder, fixtures, malformed input tests, UV/camera/resource contracts. В последнем обсуждении выделено 63 потенциальных функции; точные формулировки полного списка в данном срезе не восстановлены.

## Управление, ограничения и продолжение
- Совместное техническое руководство Just3Nice и hawt/Claude, существенные архитектурные изменения, закрытие этапов и merge — совместное решение. Не затрагивать main и чужие активные ветки; отдельные Draft PR.
- [Issue #161](https://github.com/Just3Nice/IronSight-Workshop/issues/161) COL-01..08: AGENTS.md/CLAUDE.md, GitHub Projects, worktree, расширенная диагностика CI/Playwright, документация/decision log, Blender, хранилище крупных ресурсов, уведомления CI. Внедрение требует согласования.
- Перед продолжением: прочитать этот индекс и полные документы, проверить actual branches/PR heads, CI logs и артефакты; подтвердить полномочия и актуальные ограничения; отделить reported, synthetic, browser, real GPU, real asset и stock parity. Не объявлять успех без доказательств; не merge без согласования. Отчет после значимой работы и проверки, с SHA, командой, результатом, ограничениями, планом следующего шага.
- Стабилизация Workshop — отдельное направление; действующая автоматизация использует полное ТЗ 0–10. Не считать этот архив изменением ее расписания или задачи.
- Архив неполный: нет гарантированного доступа ко всем сообщениям, raw Actions logs, локальным отчетам, бинарным игровым ресурсам и полному исходному экспорту переписок. Не удалять историю, если нужны отсутствующие подробности. Восстановление по GitHub возможно по ссылкам и SHA; сохранять дополнительные технические отчеты только после проверки содержания, без секретов и личной переписки.
