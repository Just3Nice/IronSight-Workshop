# Workshop 0.104 — техническое руководство по исправлениям

**Проверенная runtime-ревизия:** `feature/studio-104` @ `34f3e7c5c8f4f6df4c1b7f33fae6e92e6a9b246e`  
**Назначение:** практические предложения старшему разработчику. Этот документ не подключён к сборке и не меняет runtime.

## Короткий вывод

Оставить PR #16 Draft. Два P1 подтверждены исходниками. При углублённой проверке второго P1 обнаружен более ранний источник ложного успеха: `selectGun()` не проверяет фактический результат `viewer.setGun()`.

### P1-A. История кисти должна принадлежать Surface, а не глобальному режиму Paint

Текущий путь:

1. `startPaint()` читает `currentSurface().undo ?? []` и `currentSurface().redo ?? []`, но не записывает созданные массивы обратно в Surface.
2. Массивы фактически живут в глобальном объекте `paint`.
3. `snap()` вызывает `stopPaint()` при переключении вкладки или сохранении набора.
4. `stopPaint()` выполняет `paint.undo = []; paint.redo = []`, уничтожая текущую цепочку Undo/Redo.
5. Snapshot вкладки хранит общую историю слоёв `hist/future`, но не историю мазков.

**Минимальное направление исправления:** сделать кистевую историю частью конкретного Surface. Это естественная граница владения: `surfaces` меняется при переключении вкладок, а каждая вкладка сохраняет собственную Map поверхностей в `DocumentSession104.ink`.

Предлагаемая замена внутри `startPaint()` после проверки/создания `currentSurface()`:

```js
const surface = currentSurface();
surface.paintUndo ??= [];
surface.paintRedo ??= [];

Object.assign(paint, {
  on: true,
  prev: viewer.mode,
  gi,
  undo: surface.paintUndo,
  redo: surface.paintRedo,
  box: null,
  pend: null,
  last: null
});
```

Предлагаемое изменение в конце `stopPaint()`:

```js
// Detach the active aliases. Do not clear Surface-owned history.
paint.undo = [];
paint.redo = [];
paint.c = null;
```

Важно: не делать `surface.paintUndo.length = 0` и не очищать `surface.paintRedo` при обычном переключении/выходе из Paint. После следующего `startPaint()` массивы повторно привяжутся к Surface. Существующие `recordInk()`, `swapStroke()` и `trimInk()` могут продолжать работать через `paint.undo/redo`.

**Политика истории, которую предлагаю закрепить:**
- Переключение A → B → A в пределах текущей сессии сохраняет историю мазков A.
- Две вкладки одной модели имеют разные истории, потому что у них разные Surface Map.
- Duplicate создаёт независимую цепочку истории; исходная вкладка не теряет свою.
- Save tabs не должен очищать кистевую историю активной вкладки в текущей сессии.
- После закрытия/перезапуска браузера история мазков может быть пустой: PR #16 прямо говорит, что история сеанса не сериализуется. Сами пиксели проекта должны восстановиться.

Не добавлять brush history в формат обмена `.workshop` v6 без отдельного решения по совместимости и размеру данных.

### P1-B. Открытие проекта должно распространять ошибку Renderer и откатывать временно добавленные модели

При проверке `selectGun()` найдено следующее:

```js
const render104 = viewer.setGun(i).then(ok => {
  if (ok && state.gun === i) {
    viewer.setZones(zmapFor(i), i);
    viewer.setHover([]);
    viewer.dirty();
  }
}).catch(() => {
  // UI error, but no false result is returned
});
if (restoringProject) await render104;
return true;
```

Даже если `viewer.setGun(i)` вернёт `false`, цепочка Promise сейчас успешно завершается значением `undefined`. При исключении `catch` также поглощает ошибку. Затем `selectGun()` возвращает `true`. Поэтому одна проверка результата `selectGun()` внутри `openProject()` сама по себе недостаточна — сейчас она всё равно получает ложный успех.

**Предлагаемый минимум для render Promise:**

```js
const render104 = viewer.setGun(i).then(ok => {
  if (!ok || my !== gunWant || state.gun !== i) return false;
  viewer.setZones(zmapFor(i), i);
  viewer.setHover([]);
  viewer.dirty();
  return true;
}).catch(() => {
  if (my === gunWant) {
    $("#glLoading").hidden = false;
    $("#glLoading").textContent = t100("openFailed");
  }
  return false;
});

if (restoringProject && !await render104) return false;
return true;
```

Это сохраняет существующую неблокирующую политику для обычного переключения, но делает загрузку проекта строгой: при `restoringProject` активная модель должна действительно пройти Renderer.

В `openProject()` до установки `additions` записать исходную длину каталога:

```js
const originalGunCount = WS.guns.length;
```

После вставки `additions` обязательно проверять результат:

```js
let selected = false;
restoringProject = true;
try {
  selected = await selectGun(known.get(data.active));
} finally {
  restoringProject = false;
}

if (!selected) {
  // prepareProject() assigns imported additions only at appended indexes.
  WS.guns.length = originalGunCount;
  fillGunMenu($("#gunMenu"));
  return false;
}
```

Это минимальный rollback каталожных записей. Не считать его полной транзакцией всего приложения: `selectGun()` меняет активный индекс и UI до завершения Renderer. Табовый путь должен получить `false`, выбросить ошибку в `load()` и выполнить `activate()` → `load(backup)`. Нужно подтвердить, что все пути открытия проекта идут через этот транзакционный tab loader. Если останется прямой вызов `openProject()`, он должен иметь собственный snapshot/rollback активного состояния.

**Более надёжный конечный вариант:** разделить открытие на prepare → validate → activate → commit. `prepareProject()` готовит данные и временные ресурсы; Renderer подтверждает модель; только после успешного результата публикуются `design`, `surfaces`, `PICS`, pattern bank и history. При сбое временные ресурсы освобождаются, текущая вкладка не меняется. Это чище, чем пытаться вручную откатывать каждый глобальный объект после частичной записи.

### P2-A. Восстановление набора должно быть ленивым

Сейчас `restore()` проходит по всем сохранённым записям, вызывает `prepareProject(item.data)`, но не сохраняет результат. Затем активная запись повторно проходит `load()` → `openProject()` → `prepareProject()`.

Предложение:
1. Выделить дешёвый `validateProjectManifest()`: формат, version, ID, имя активной модели, лимиты массивов и структурные ссылки. Без Canvas, Image decode и GPU.
2. При восстановлении проверить manifest всех записей.
3. Полностью материализовать только активную вкладку.
4. Неактивные документы хранить сериализованными и материализовать при первом открытии.
5. Отмечать материализованные документы и освобождать runtime-объекты при вытеснении из LRU.

Не вызывать `prepareProject()` как «валидацию», если результат его декодирования будет отброшен.

### P2-B. Память и LRU — измерять Canvas по уникальным объектам

Один RGBA Canvas 4096 × 4096 занимает примерно 64 MiB пиксельной памяти (без учёта накладных расходов браузера и GPU). Для Surface могут существовать base, output, layer canvas, mask и несколько material maps. В snapshot также удерживаются сериализованные PNG, Canvas-карты `ink`, `pics` и history.

Предложение:
- добавить оценщик по уникальным объектам Canvas/Image, чтобы не считать одну и ту же ссылку дважды;
- учитывать width × height × 4 как нижнюю оценку для RGBA;
- не считать `navigator.storage.estimate()` показателем JS heap: это оценка хранилища origin, а не Canvas/GPU RAM;
- задать предупреждающий и жёсткий лимит runtime-кэша;
- держать активный документ pinned, остальные сериализовать и материализовать по запросу;
- отдельно ограничить историю мазков и snapshots по числу записей и сумме пикселей.

Фактическую RAM 0.104 в этом статическом аудите не измеряли. 64 MiB — расчёт размера одного RGBA буфера, а не утверждение о реальном потреблении процесса.

## Что предлагаю сделать в репозитории следующим

1. Исправить P1-A и P1-B в отдельном commit на рабочей ветке старшего.
2. Добавить два регрессионных теста: Surface-owned brush history и failure injection в каждом этапе загрузки.
3. Вынести IndexedDB reload test в Playwright: сохранить набор, выполнить `page.reload()` в том же BrowserContext и проверить список вкладок/активный проект; отдельно — `launchPersistentContext()` с временным профилем для закрытия/повторного запуска.
4. Считать `pageerror` и `console.error`, а не только исключения страницы.
5. После этого — lazy restore и бюджет памяти.

## Границы этого материала

Это QA-предложение, не применённый runtime-патч. Оно не меняет `Workshop_104.html`, `studio104/tabs.js`, `main` или `feature/studio-104`. Перед применением старший должен сверить контекст актуальной ветки и прогнать CI.
