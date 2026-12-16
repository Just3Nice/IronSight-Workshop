# Технический анализ обновления IronSight Weapon Workshop и план переноса в IronSight-Workshop

## Доступность и достоверность исходных данных

Архив `WORKsHOP(1).rar` **читается без запуска находящихся внутри программ**. Я анализировал его как контейнер данных: перечислил записи, сравнил CRC/размеры двух вложенных состояний, извлёк только текстовые файлы через библиотеку архивирования и вычислил хеши. Ни `python.exe`, ни `.cmd`, `.ps1`, `.pyw`, `.dll`, `.pyd` или другие исполняемые компоненты из архива не запускались.

Сам архив имеет размер около 113 МБ и SHA-256:

```text
/mnt/data/WORKsHOP(1).rar
SHA-256 5445c5c4361a93d14286205df1a1434c78d17e3f4c1a32cf621ed45d8046c4e4
```

В нём находятся **два почти идентичных снимка launcher-пакета**:

```text
5976a19ea7ea7369fcbb/
f4bd8b350467085fe228/
```

Первый содержит 444 объекта, второй — 446; два лишних объекта во втором относятся только к `src/__pycache__`. По содержимому между состояниями реально меняются всего пять файлов: `IRONSIGHT-LAUNCHER-VERSION.txt`, `MANIFEST.sha256`, `src/community_tools.json`, `src/community_tools.py` и `ui/index.html`.

Ключевой факт: состояние `5976a19ea7ea7369fcbb` имеет launcher-версию:

```text
2026.11.21.287
```

а `f4bd8b350467085fe228`:

```text
2026.11.21.286
```

То есть `.287` — более новое из двух содержимых архива. Его `community_tools.json` объявляет базовый комплект:

```text
Map Maker 0.3, Weapon Workshop 0.11
```

и поверх него **отдельный patch**:

```text
version: Map Maker 0.3, Weapon Workshop 0.12
base sha256:
6c9a542e898223df95f0d9ea4788ed869859f59f94164b0252dd34a0d4d5b4b4

patch sha256:
abf7e7e8b32fa07a405cd4c5cd2a3f15362796a75fe648bf029d1a0a5fe4be9f

patch size:
77120 bytes

patch files:
1
```

Это самое важное открытие исследования: **архив подтверждает существование Weapon Workshop 0.12, но не содержит сам payload патча 0.12**. В обоих снимках файл `ui/workshop/index.html` абсолютно одинаков: размер `4,718,075` байт, CRC `4089075223`, извлечённый SHA-256:

```text
707648dbd89985710ec12ad2c910156d79291985523de9c6f288e041cb05891e
```

Следовательно, вложенный `ui/workshop/index.html` — всё ещё базовая версия 0.11; версия 0.12 должна накладываться отдельным RPKG-патчем, который в `WORKsHOP(1).rar` отсутствует. Нельзя достоверно утверждать, какие именно элементы редактора, модели, шейдеры или форматы изменились в 0.12, пока файл с SHA-256 `abf7…be9f` не будет получен и проверен.

Публичная выдача также не дала доступного экземпляра этого патча по его SHA-256 или названию, поэтому я не подменяю отсутствующие данные догадками. Существование актуального Revival-проекта независимо подтверждается публичным обсуждением сообщества, но оно не описывает содержимое Workshop 0.12. ## Что именно изменилось в оригинальном обновлении

На уровне **launcher/update-системы** изменение можно восстановить достоверно. В `.287` добавлена поддержка маленьких инкрементальных пакетов Community Tools: вместо повторной загрузки полного комплекта примерно 158–165 МБ launcher способен скачать RPKG, содержащий только изменившиеся файлы, убедиться, что patch относится к указанному base SHA, применить его поверх установленной базы и записать SHA применённого патча в `current.json`.

Код `.287` вводит отдельную валидацию patch metadata: base SHA должен совпадать с базовым bundle, SHA-256 патча должен иметь корректный 64-символьный hex-формат, а объявленный размер должен быть положительным и ограниченным. Он также отличает «установлена базовая версия» от «установлен последний patch», повторно накладывает недовыполненный patch при следующем запуске и использует отдельный временный `patch.wpg`. Это подтверждается прямым сравнением `src/community_tools.py` между `.286` и `.287`.

Изменился и интерфейс launcher: строка состояния теперь умеет показывать **конкретную предлагаемую версию** и приблизительный объём обновления вместо общего сообщения «доступна новая версия». В данном случае полный base уже установлен, поэтому расчёт загрузки должен учитывать только 77 120 байт patch.

Это архитектурно полезная возможность и для нашего проекта: независимая библиотека/редактор может иметь immutable baseline и небольшие versioned overlays вместо копирования целого HTML или каталога при каждой версии.

При этом **не подтверждено**, что именно содержится в единственном файле patch 0.12. Из сочетания `Map Maker 0.3, Weapon Workshop 0.12` и `files: 1` естественно предположить, что изменён только `workshop/index.html`, но metadata не называет путь, поэтому это остаётся гипотезой, а не фактом.

Вложенная базовая версия 0.11 сама по себе уже является крупным самодостаточным HTML-приложением: в ней присутствуют встроенный каталог оружия, ленивое получение дополнительных gun descriptions через launcher bridge, 3D-геометрия, zones/pieces, UV-интерфейс, пользовательские изображения/стикеры и отправка созданных camo через `workshopBridge`. Эти сведения относятся именно к **0.11, а не к 0.12**, и поэтому их нельзя выдавать за новое обновление.

## Состояние нашей разработки относительно оригинала

Актуальный публично видимый Draft PR #162 по-прежнему идёт из `fix/asset-library-092-preview-lifecycle` в `feat/weapon-asset-catalog` и сейчас содержит 11 коммитов; последним коммитом в списке PR является `45bbbd0f5b0e71decdb1770ec0dd79dd850d25b5`. GitHub показывает семь затронутых файлов, включая `asset-library.js`, отдельную preview-session, WebGL backend и два набора regression-инструментов. Draft PR #163 по-прежнему построен поверх PR #162, направляет `ai/local-qwen-preview-v1` в `fix/asset-library-092-preview-lifecycle`, содержит шесть коммитов, и **его текущий публично видимый HEAD действительно `24d0f61c4f9d54e563d310dbacff1d5bfbcd7f82`**. То есть ранее подтверждённая точка не устарела на момент этой проверки. Для `feat/weapon-asset-catalog` GitHub подтверждает, что это текущая base-ветка PR #162. В исходном комментарии PR зафиксирована база `738a8ea`, но эта запись историческая; полученная публичная страница не раскрывает отдельный текущий SHA самой base-ветки так же явно, как HEAD двух PR, поэтому я не буду называть `738a8ea` её сегодняшним HEAD без дополнительного доказательства. Сравнение подтверждённых возможностей выглядит так:

| Возможность | Оригинал / новое обновление | Наша ветка | Вывод |
|---|---|---|---|
| Инкрементальные обновления Workshop | **Да, подтверждено в launcher `.287`**: base + небольшой hashed patch | Нет отдельной аналогичной системы | Стоит адаптировать архитектурный принцип |
| Weapon Workshop 0.12 | **Объявлен**, patch 77 120 B, 1 файл | Нет | Нельзя переносить функции до получения payload |
| Сам фактический код 0.12 | **Отсутствует в архиве** | — | Анализ функциональных новшеств пока невозможен |
| Searchable Asset Library | Не является подтверждённым новшеством 0.12 | Есть в нашей ветке/PR #162; UI содержит поиск, фильтры, карточки и Load in editor. | Наша собственная функция |
| Безопасный lifecycle превью | Нельзя доказать для 0.12 | Есть защита от stale preview, close/cancel/filter races. | У нас сильнее формализовано тестами |
| Изолированный renderer превью | Не доказан для 0.12 | Экспериментальный backend с собственным canvas/context и session lifecycle. | Оставить clean-room реализацию |
| Multi-material preview | Не доказан для 0.12 | Есть экспериментальная проверяемая multi-material схема. | Уже прототипирован |
| Normal maps | Не доказаны для 0.12 | Есть opt-in derivative-based normal mapping и highp guard. | Уже прототипировано |
| UV degeneracy/orientation | Не доказано как отдельная функция оригинала | `uv-triangle-classify.cjs` на HEAD `24d0f61`; tiny/rank-one/nonfinite/orientation. | Новая наша диагностическая функция |
| Context-loss/resource cleanup | Не доказано для 0.12 | Явно тестируется в preview backend/session. | Сохранять |
| Strict Workshop geometry decoder | Из base 0.11 видно, что есть собственная geometry pipeline, но новый 0.12 contract неизвестен | Полного подтверждённого decoder пока нет | Приоритет после получения реального fixture/spec |
| Camera framing разных ориентаций X/Z | 0.12 неизвестен | Не завершено | Отдельная задача |
| Импорт/экспорт 0.12 | Payload отсутствует | Частично собственная инфраструктура | Не утверждать совместимость |
| Текстуры/UV repeat/scale contract 0.12 | Payload отсутствует | Частично renderer prototype | Требует измеримой спецификации |
| Stock visual parity | Не доказана | PR #162/#163 прямо не заявляют stock parity. | Правильное ограничение |

Особенно важно сохранить нынешнюю границу между experimental и production. В PR #162 preview-session явно описана как экспериментальная и не загружается самим Workshop; она получает независимый backend factory и resolver, ограничивает cache, отменяет stale jobs и уничтожает renderer при context loss/ошибках. PR #163 добавляет проверки lifecycle, fragment `highp` для normal mapping и UV-классификатор без фиксированного абсолютного area cutoff. ## Что можно перенести уже сейчас без копирования проприетарного кода

Из нового архива сейчас имеет смысл переносить **не код Workshop 0.12, которого у нас нет, а подтверждённый архитектурный контракт обновлений**.

Первый чистый компонент — `asset-library/experimental/versioned-tool-overlay.cjs`. Он не должен знать ни о Revival launcher, ни о RPKG. Входная структура может быть нашей собственной:

```text
base:
  id
  sha256
  version

overlay:
  baseSha256
  sha256
  version
  changedFiles[]
```

Он должен валидировать связь patch→base, запретить overlay для другой базы, обеспечивать атомарное переключение version record и уметь восстанавливаться после оборванного обновления. Это повторяет **поведение**, подтверждённое `.287`, но не копирует реализацию.

Второй компонент — `asset-library/experimental/version-manifest.cjs`: immutable manifest с SHA-256 на отдельные текстовые metadata/adapter-файлы. Он нужен не для автоматической загрузки оригинала, а для воспроизводимости наших собственных adapters. Критерий: одинаковая база + одинаковый overlay всегда дают один и тот же computed revision; повреждённый файл отвергается до загрузки renderer.

Третий — compatibility layer `workshop-compat/`. Вместо вставки proprietary Workshop HTML нужно определять capability profile, например:

```text
workshop-092
workshop-011-observed
workshop-012-unverified
```

До получения 0.12 последний профиль должен иметь только metadata `knownVersion=true`, `formatCompatibility=unknown`, а не притворяться совместимым.

Это соответствует принципам самого репозитория: проект заявляет целью сохранение исходного baseline отдельно, searchable asset library и документирование форматов/совместимости, а крупные бинарные коллекции не должны попадать в обычную Git-history. ## Приоритетный технический план переноса

**Этап A — доказательная база 0.12.** Не менять renderer. Получить именно patch с SHA-256 `abf7e7e8…be9f`, проверить hash **до распаковки**, перечислить внутренние пути без исполнения и сравнить только изменённый файл с base 0.11. Если hash не совпадает — остановить исследование. Если patch действительно содержит один `workshop/index.html`, сделать semantic inventory: DOM/UI sections, функции, data schemas, geometry decode, shader sources, bridge messages, import/export serialization, texture parameters и resource limits. Никакой исходный HTML, картинки или game assets не коммитить.

Критерий приёмки этапа A: имеется таблица «0.11 → 0.12» с каждым утверждением, связанным с конкретным function/section identifier и hash исходного файла; все недоказанные вещи помечены unknown.

**Этап B — clean-room specification.** Один участник/процесс составляет только поведенческую спецификацию без копирования выражений исходника: входы, выходы, диапазоны, ошибки и observable rendering behavior. Реализация затем пишется независимо в наших `asset-library/experimental/` модулях. Это особенно важно для decoder, texture repeat и camera framing.

Критерий приёмки: тесты сформулированы через fixtures и observable behavior, а не через byte-for-byte совпадение proprietary реализации.

**Этап C — strict geometry adapter.** После подтверждения формата — отдельный `workshop-geometry-decoder.cjs`: Base64 decode, точные typed-array layouts только если они подтверждены 0.12, длины, alignment, finite floats, index bounds, vertex/UV/normal counts, piece IDs и memory budget. Неверный вход должен завершаться явной ошибкой до WebGL allocation.

Набор тестов: valid minimal triangle; truncated buffer; malformed Base64; NaN/Infinity position; odd/unaligned field lengths; out-of-range index; vertex/normal/UV mismatch; invalid piece index; oversized allocation; fuzzed short inputs. Никаких реальных игровых моделей в репозитории.

**Этап D — renderer contracts.** После decoder интегрировать его не напрямую с production UI, а с уже существующей `preview-session.cjs`/`preview-webgl-backend.cjs`. PR #162 уже даёт изолированный lifecycle, а PR #163 — guards для normal tangent path. Здесь добавить UV addressing/repeat contract, deterministic sampling, material fallback policy, camera framing по bounding box и dominant axis, а затем использовать `classifyUvTriangle()` перед tangent-dependent normal processing. Сам классификатор сейчас всё ещё отдельный модуль на HEAD PR #163, а не законченная интеграция в decoder/backend. Критерии: одинаковая synthetic geometry даёт одинаковую camera matrix; X-, Y- и Z-dominant fixtures полностью попадают во frame; constant/rank-one/tiny UV не дают NaN tangent; context loss не оставляет resources; diffuse rendering работает без fragment highp, normal rendering корректно отказывается при отсутствии требуемой precision — это уже частично покрывается PR #163. **Этап E — UI и import/export parity.** Делать только после фактического анализа 0.12. Каждую новую кнопку/панель/format field переносить как независимую feature flag, а не заменять Workshop 0.92 целиком. Для serialization нужны golden synthetic documents, round-trip `decode→encode→decode`, неизвестные поля должны сохраняться или явно отклоняться в зависимости от подтверждённого stock behavior.

**Этап F — совместная проверка.** Ни один этап не должен менять `main`, PR #160 / Stage 39 или blocked stages 40–43. Реализация должна пройти review Just3Nice, hawt + Claude и ChatGPT; PR #162 и #163 остаются Draft и именно так сейчас представлены GitHub. ## Риски и окончательный вывод

Главный риск сейчас — **ложная реконструкция 0.12**. Архив очень убедительно показывает, что 0.12 существует, но сам обновлённый Workshop отсутствует. Если начать программировать «новые возможности» на основании только названия версии, мы получим фиктивную совместимость.

Второй риск — смешивание трёх разных поколений: наш проект всё ещё ориентирован на Workshop 0.92, архив содержит base Weapon Workshop 0.11, а launcher `.287` рекламирует 0.12. Репозиторий публично по-прежнему описывает Workshop 0.92 как intended baseline. Поэтому compatibility layer должен быть version-aware, а не «один decoder для всего».

Третий риск — visual parity. Текущие PR сами корректно ограничивают свои утверждения: browser tests были синтетическими, container WebGL не дал полноценной проверки, actual Workshop model decoding и stock material parity ещё не доказаны. PR #163 также прямо фиксирует отсутствие требования считать текущие GPU probes доказательством stock parity. Итог исследования: **реальное новое подтверждённое изменение из приложенного обновления — переход launcher к инкрементальному versioned patch-механизму Community Tools и публикация Weapon Workshop 0.12 как patch поверх 0.11.** Сам функциональный payload 0.12 в архиве отсутствует. Поэтому безопасный первый перенос в наш проект — version/overlay manifest и строгая compatibility architecture; перенос UI, новых форматов, model/texture loading, rendering и import/export 0.12 следует начинать только после получения и проверки конкретного patch-файла SHA-256 `abf7e7e8b32fa07a405cd4c5cd2a3f15362796a75fe648bf029d1a0a5fe4be9f`.