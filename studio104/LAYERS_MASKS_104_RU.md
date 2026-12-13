# QA-приёмка Workshop 0.104: слои, маски, IndexedDB и экспорт

## База и границы изменений

- Репозиторий: Just3Nice/IronSight-Workshop
- Базовая рабочая версия: feature/studio-104
- Базовый SHA: 3756b9abd03ca6e49be34a173b9ff215bc3a0b86
- QA-ветка: qa/studio104-layer-mask-acceptance
- Основной тест старшего: studio104/layers.cjs — без изменений.
- Исправление жестов старшего: studio104/gestures.js — без изменений.
- Дополнительный тест: studio104/storage-failure.cjs
- CI: .github/workflows/studio104.yml
- QA PR: #26 (Draft), base feature/studio-104.

QA-ветка начинается от точного SHA 3756b9a. Изменения ограничены дополнительным тестом, отчётом и шагом CI в QA-ветке. main, feature/studio-104, PR #16 и исходники продукта не редактировались. В частности, тест и исправление старшего не переписывались.

## Результаты базового теста старшего

На базовом коммите 3756b9a тест studio104/layers.cjs прошёл Chrome и Edge:

| CI run | Chrome | Edge |
| --- | --- | --- |
| Push 49115965675 | PASS | PASS |
| PR 49115970340 | PASS | PASS |

Проверены 4K ink-слои, пиксели кисти, маска, Undo/Redo, видимость, прозрачность, порядок, удаление, выбранный индекс, переключение вкладок, экспорт/импорт проекта и восстановление checkpoint. Escape-проверки также прошли.

## Дополнительные тесты на QA PR #26

Run 49117090554, merge commit 67eafcc4b910c5c2f03581406e4e3b1c944db822. Обе браузерные задачи выполнили тестовую последовательность. В каждом браузере получены следующие результаты:

| Сценарий | Chrome | Edge |
| --- | --- | --- |
| Реальная IndexedDB transaction abort | PASS | PASS |
| Прежний checkpoint workspace104 остался неизменным | PASS | PASS |
| Dirty после отказа остался true | PASS | PASS |
| Скачивание при отказе IndexedDB не началось | PASS | PASS |
| Нативный .workshop download ровно 67 108 864 байта | PASS | PASS |
| Повторное открытие скачанного 64 МиБ файла | PASS | PASS |
| 64 МиБ + 1 байт заблокировано до скачивания | PASS | PASS |
| Dirty после заблокированного экспорта остался true | PASS | PASS |
| SHA-256 и размер ранее сохранённого файла не изменились | PASS | PASS |

Файл 64 МиБ был создан нативным Blob в браузере, скачан как настоящий .workshop-файл, повторно прочитан через пользовательский input и открыт редактором. Blob, File, URL.createObjectURL и IndexedDB не подменялись. Для проверки IndexedDB в настоящую транзакцию был поставлен настоящий put-запрос, после чего транзакция отменялась вызовом abort().

Артефакты:
- Chrome: artifact 16677318727 — Workshop-storage-QA-chrome-67eafcc4b910c5c2f03581406e4e3b1c944db822
- Edge: artifact 16677237724 — Workshop-storage-QA-msedge-67eafcc4b910c5c2f03581406e4e3b1c944db822

## Найденный дефект обработки отказа IndexedDB

**Статус: FAIL — ошибка UI/error handling воспроизводится в Chrome и Edge.**

После успешной проверки инвариантов браузеры регистрируют:

    TypeError: Cannot read properties of null (reading 'message')
    at run (Workshop_104.html:9077:57)

Причина по исходникам:
- В studio104/tabs.js функция draftStore() обрабатывает abort через tx.onabort = () => reject(tx.error).
- При явном IndexedDB transaction.abort() поле tx.error может быть null.
- В Workshop_104.html функция run() в catch без проверки обращается к e.message.
- В результате ошибка хранилища приводит к вторичному TypeError вместо нормального сообщения об отказе.

### Минимальное воспроизведение

1. Сохранить вкладки, чтобы в IndexedDB появился checkpoint workspace104.
2. Выполнить завершённое изменение 4K ink-слоя, чтобы dirty стал true.
3. При реальной записи drafts/workspace104 вызвать abort() на той же IndexedDB readwrite-транзакции после постановки put().
4. Нажать Save tabs.
5. Убедиться, что прежний checkpoint не изменился, dirty остался true и download не возник. Затем проверить, что UI error-handler сам выбросил TypeError из-за null.message.

Инварианты сохранности данных в обеих средах прошли. Однако обработка отказа не считается корректной из-за вторичного JavaScript-исключения; поэтому обе browser jobs имеют статус FAIL, а общая приёмка не закрыта.

### Рекомендация старшему

Не менялась на QA-ветке. Возможное исправление в продуктовой ветке:
- при abort отклонять Promise с нормализованной Error/DOMException, если tx.error отсутствует;
- в run() формировать сообщение безопасно: e?.message || String(e || 'Unknown error').

Это рекомендация, а не внесённое изменение. Нужна проверка старшим и отдельный CI после исправления.

## Не выполнено / ограничения

| Проверка | Состояние | Причина |
| --- | --- | --- |
| Физический GPU | NOT RUN | CI использует SwiftShader; физическое GPU-устройство недоступно |
| Реальные пользовательские .workshop-проекты около лимита | NOT RUN | Пользовательские файлы не были предоставлены |
| Частные PCF/catalog assets | NOT RUN | Не открывались и не копировались |

Тестовый файл на точной границе 64 МиБ является синтетической фикстурой в настоящем формате .workshop, а не пользовательским проектом. Нельзя трактовать его как проверку крупнейших пользовательских проектов.

## Воспроизведение

Из корня репозитория:

    python3 prepare.py
    cd studio104
    npm install --no-save --ignore-scripts --no-audit --no-fund playwright-core@1.55.0
    node layers.cjs
    node storage-failure.cjs
    WORKSHOP_BROWSER=msedge node layers.cjs
    WORKSHOP_BROWSER=msedge node storage-failure.cjs

Дополнительный тест записывает:
- storage-failure-results-chrome.json
- storage-failure-results-msedge.json

CI run 49117090554: https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49117090554
QA PR #26: https://github.com/Just3Nice/IronSight-Workshop/pull/26

**Итог:** проверка сохранности структурных слоёв/масок старшего прошла Chrome и Edge. Дополнительные проверки отказа IndexedDB и границ экспорта подтвердили сохранность checkpoint, dirty-state и файла. Но обработчик ошибки IndexedDB выбрасывает TypeError в обоих браузерах; общий QA-статус остаётся FAIL до исправления старшим и повторного прогона.