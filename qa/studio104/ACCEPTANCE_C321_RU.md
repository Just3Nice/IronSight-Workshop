# Workshop 0.104 — независимая повторная приёмка c32113f

**Проверенная база:** feature/studio-104 @ c32113f6799e9367189858a9f2c83b5c1a746695  
**Базовый CI:** https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49106596571  
**Runtime PR:** https://github.com/Just3Nice/IronSight-Workshop/pull/16  
**QA:** PR #17, #18, #19.

Эта QA-ветка создана от точного c32113f. Рабочая ветка старшего и main не менялись.

## 1. Завершённые проверки старшего

Run 49106596571 / job 151056540270 завершился SUCCESS.

| Участок | Результат | Подтверждение |
|---|---|---|
| Сборка / source check | PASS | prepare.py, build.py --check |
| Regression / smoke | PASS | v1–v6 fixtures, вкладки, история, rollback, лимиты |
| Stress | PASS | повторный smoke на 12 моделях |
| Mesa / WebGL | PASS | Linux CI; не физический GPU |
| Browser 390 / 1366 px | PASS | comparison/checkpoint на обеих ширинах |
| PCF renderer recovery | PASS | синтетический двухслойный эффект, повторная отрисовка |
| Catalog/context recovery | PASS | dialog + thumbnail, одновременная потеря контекстов, смена выбора, close/reopen |
| Реальные Brush Undo/Redo pixels | PASS | два документа, независимые мазки и история |
| IndexedDB reload | PASS | page.reload(), Restore, пиксели восстановлены |
| Persistent browser restart | PASS | повторное открытие с persistent Chromium profile |
| History budget | PASS | 38 записей обрезаются до 30 на Surface 4096² |
| Edge | PASS | Microsoft Edge 158.0.4370.45, verify.cjs |
| Memory profile | PASS | 2K/4K, 1/3/5/10 вкладок |

### Измерения памяти CI

| Текстура | Вкладки | Суммарный renderer RSS |
|---|---:|---:|
| 2048² | 1 | 600 MiB |
| 2048² | 3 | 669 MiB |
| 2048² | 5 | 689 MiB |
| 2048² | 10 | 725 MiB |
| 4096² | 1 | 646 MiB |
| 4096² | 3 | 870 MiB |
| 4096² | 5 | 898 MiB |
| 4096² | 10 | 974 MiB |

Это сумма RSS renderer-процессов Linux CI под Chrome/SwiftShader. RSS может повторно учитывать общие страницы; это не PSS, не GPU VRAM и не прогноз потребления на устройстве пользователя. Inactive raster bytes — отдельная оценка удерживаемых Canvas/ImageData, а не полный объём памяти приложения.

### Что не было выполнено

- Physical GPU: NOT RUN. Mesa/SwiftShader не заменяют аппаратную GPU-приёмку.
- Реальные пользовательские PCF/catalog files в этом CI: SKIP. В smoke.cjs явно выведено SKIP local PCF and catalog files; синтетический PCF recovery прошёл.
- 72 range-контрола: в c32113f нет parameters.cjs. Старый range constraints and numeric roundtrip 72 проверял числовые границы клонов контролов, но не полные input/change события с последующей сериализацией. В этой QA-ветке добавлен отдельный тест parameters.cjs.

## 2. Повторная матрица BR-01…BR-08

| ID | Результат на c32113f | Примечание |
|---|---|---|
| BR-01 | PASS | Несколько реальных мазков и Surface-owned Undo/Redo |
| BR-02 | PASS | Undo/Redo подтверждается сравнением фактических пикселей |
| BR-03 | PASS | Переключение между вкладками и возврат к прежней истории |
| BR-04 | PASS | Раздельные истории двух вкладок |
| BR-05 | PASS | Сохранение набора не очищает текущую сессионную историю |
| BR-06 | PASS | Копирование документа и независимые изменения копии |
| BR-07 | PASS | После reload/restart пиксели сохраняются; сессионная история пуста по принятой политике |
| BR-08 | PASS | История ограничивается 30 шагами на поверхности 4096² |

Основание: smoke.cjs и verify.cjs в run 49106596571. Есть как проверки владения массивами Undo/Redo, так и браузерное подтверждение пикселей.

## 3. Повторная матрица TX-01…TX-08

| ID | Результат на c32113f | Ограничение |
|---|---|---|
| TX-01 loadGun reject | NOT COVERED | Нет отдельной failure injection именно в lazy loadGun импортируемой модели |
| TX-02 stale gunWant | PARTIAL | Проверена гонка двух selectGun(), но не delayed tab restore A→B→A |
| TX-03 viewer.setGun false | PASS | Открытие прерывается; staged model slot удаляется |
| TX-04 viewer.setGun reject | PASS | Reject не объявляется успехом |
| TX-05 rollback imported slot | PASS | Проверено отсутствие временно добавленной модели после отказа |
| TX-06 сбой после выбора модели | PARTIAL | Сравниваются hash проекта, число вкладок и камера; hist/future, dirty, flowT и полный document snapshot отдельно не сравниваются |
| TX-07 успешный импорт B | PASS | Проверены активная модель и состояние проекта |
| TX-08 delayed B→A→B | PARTIAL | Проверяется гонка запросов выбора модели, но не переключение вкладок с искусственно задержанным Renderer |

### Недостающие проверки

1. Задержать Renderer, запустить A→B→A и доказать, что устаревший Promise не активирует B после возврата на A.
2. Повторить задержанный сценарий B→A→B.
3. Во время ожидания отменить структурное действие над слоями и масками; после завершения сравнить порядок, активный слой, mask bindings и Undo/Redo.
4. При отказе открытия сравнить camera, hist, future, PICS, surfaces, flowT, projectDirty, active documentId и assetId.
5. Отдельно инъецировать loadGun rejection для lazy imported model.
6. Повторить TX-06 при сбое после resumeInk() и при сбое в финализации suspendInk().

## 4. Подтверждённый дефект экспорта

В генерации из studio104/fixes.py блок downloadProject() выполнял действия в таком порядке:

1. saveWorkshopFile(...);
2. проверка Blob.size против лимита 64 MiB;
3. validateProjectLimits104(project).

Скачивание начиналось до проверки лимита и структурной валидации. При превышении лимита пользователь мог получить файл, который последующий readProject() отвергнет. То же относится к проекту, не прошедшему валидацию.

### Патч в этой QA-ветке

Порядок исправлен:

1. сериализовать проект;
2. проверить размер Blob;
3. проверить структуру и бюджеты ресурсов;
4. только после успешных проверок вызвать saveWorkshopFile().

Сообщение об ошибке теперь объясняет связь лимита с повторным открытием: «64 MiB для повторного открытия; уменьшите проект и повторите экспорт».

В smoke.cjs добавлены три проверки с подменой Blob, без выделения реальных 64 MiB:
- размер выше лимита — скачивание не начинается, показывается понятная ошибка;
- проект с не конечным числом — скачивание не начинается;
- точная граница maxFileBytes — экспорт разрешается.

Это проверяет логику ветвления и порядок побочного эффекта; это не нагрузочный тест реального 64-MiB файла.

## 5. Транзакционность вкладки остаётся блокером

В feature/studio-104 на c32113f load() сначала вызывает openProject(), а затем восстанавливает ink, pics, историю, время и камеру. Ошибка в последующих операциях не получает гарантированный committed104 marker. В activate() обработчик rollback охватывает load(next), но финализация suspendInk(backup.ink) и фиксация нового current находятся уже после этого try/catch.

Это оставляет путь к рассогласованию: Renderer уже показывает новый проект, а вкладка ещё считает активным предыдущий документ. PR #21/#22 направлены на закрытие этого окна, однако пока не являются доказанным исправлением.

### Состояние PR #22

Актуальный head при проверке: e46c6e413f9f40517a3a0a0e2b51b56e1c04e964.

Run 49108656233 завершился ошибкой в verify.cjs:60:

TypeError: Cannot read properties of undefined (reading 'id').

Причина: тестовый hook экспортирует desk104, но объект desk не экспортирует docs/current, к которым обращается новый тест. Это test-harness blocker до выполнения транзакционных assertions. Подробное замечание оставлено в PR #22: https://github.com/Just3Nice/IronSight-Workshop/pull/22

Дополнительно failure injection для suspendInk() создаёт non-configurable property, которое обнаруживается предварительной проверкой. Она не доказывает rollback после частично выполненного journal detach/delete.

## 6. Изменения этой ветки

- studio104/fixes.py — проверка экспорта перед запуском скачивания и более понятное сообщение.
- studio104/smoke.cjs — regression test на oversized/invalid export и точную границу 64 MiB.
- studio104/parameters.cjs — процедура проверки 72 range-контролов через input/change события, snapshot и повторное открытие.
- .github/workflows/studio104.yml — пересборка HTML из источников в CI, запуск parameters.cjs, публикация сгенерированного HTML как artifact.
- qa/studio104/ACCEPTANCE_C321_RU.md — этот отчёт.

feature/studio-104 и main не изменялись. Сгенерированный Workshop_104.html должен проверяться как CI artifact; этот Draft не следует сливать без проверки bundle и повторного независимого review.

## 7. Итоговый статус

- Основная часть BR-01…BR-08 подтверждена.
- TX-03…05 подтверждены; TX-01 и полные delayed-tab TX-02/TX-08 не закрыты.
- TX-06 закрыт частично: камера и проектные данные проверяются, но не все поля runtime-сессии.
- Экспортный лимит имел неправильный порядок побочного эффекта; патч и regression test добавлены в эту ветку.
- 72-контрольная event/round-trip проверка добавлена, ожидает CI этой ветки.
- PR #22 не принят: его актуальный CI падает в test harness.
- Физический GPU и локальные пользовательские PCF/catalog files остаются NOT RUN / SKIP.

**Рекомендация:** PR #16 оставить Draft, пока не закрыты delayed tab transaction, TX-01/TX-06/TX-08 и ручная аппаратная GPU-приёмка либо явно не приняты старшим как оставшиеся release risks.
