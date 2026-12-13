# Workshop 0.104

Сборка из Workshop_103.html коммита 4017818991006c652af600a20d9bb0077002a0a6. Запустить python3 prepare.py из корня. В studio104 выполнить npm install --ignore-scripts, npm test, npm run stress и bash gpu.sh для Linux с Mesa. Автоматические проверки Chrome см. в .github/workflows/studio104.yml.

## Изоляция

Вкладка имеет собственный номер в сессии. Одной модели могут соответствовать несколько проектов. Отображаемое имя вкладки в качестве ключа не используется. Формат обмена остался v6. Открытая вкладка управляет одним редактором. При переходе сохраняются проект, камера, время прокрутки, Undo/Redo, рисунки и снимок. Если загрузка не удалась, восстанавливается исходный проект. Общими остаются каталог, библиотека, язык и освещение. Хранилище набора вкладок отделено от последнего черновика. История сеанса не сериализуется.

## Проверка

smoke.cjs проверяет рабочие действия с копией, разными моделями, историей, сравнением, закрытием и возвратом набора. browser.cjs сравнивает пиксели после редактирования копии, декодирует оба снимка и проверяет сохранение и восстановление на двух ширинах. Вручную дополнительно проверить переключение во время импорта, проекты с рисованием и анимацией, нехватку места, восстановление после перезагрузки, клавиатуру и пять языков. Для активных проектов с одинаковыми названиями ресурсов продолжают действовать проверки идентичности формата v6.

По замечаниям #15 добавлен тест одновременной потери контекста выбранной модели и миниатюры. Он меняет выбор, закрывает и заново открывает каталог до восстановления, затем проверяет новые пиксели и выбранный ID. Список mono.json составлен по studio102/inventory.csv для 33 карт 4×4 и подтверждён аудитом #15. В каталоге они помечены как однотонные.

DocumentSession104 хранит ID вкладки отдельно от assetId. При восстановлении набора проверяется пара ID и имени активной модели. Внутренние карты проекта v6 ещё используют имена. При конфликтах идентификаторов или названий действуют ограничения формата v6.


## Экспериментальный P0-патч

Ветка `experimental/p0-studio104-fixes` добавляет регрессионные сценарии для трёх блокирующих направлений:

- Brush History: Undo/Redo привязаны к конкретной Surface и переживают выход из режима рисования.
- Renderer Transaction: отказ или исключение `viewer.setGun()` отклоняет открытие проекта до замены активных данных.
- Import Limits: размер файла ограничивается до `file.text()`, а изображения и геометрические массивы проверяются до декодирования/аллокации.

Лимиты в `import-limits.js` являются предварительными защитными порогами. Их нельзя считать окончательно откалиброванными до проверки самых крупных реальных проектов, текстур и моделей сообщества. Автоматические smoke-тесты не заменяют проверку на реальном браузере/GPU.


Стабилизация по #17–20. Код #20 адаптирован из e2da0db. python3 prepare.py сверяет сохранённую сборку. Для пересборки запустите python3 studio104/build.py из корня. npm test, npm run stress, bash gpu.sh, node browser.cjs, node recovery.cjs, node verify.cjs выполняются в studio104. verify.cjs использует временную копию и отдельный профиль Chrome. До слияния вручную проверить аппаратный GPU и Edge. Сценарии v1–v5 в smoke.cjs синтетические.


## Renderer transaction — tab finalization failure injection

The activation boundary now covers both project loading and tab-session finalization. The regression suite injects:
- a failure during `resumeInk()` after `openProject()` has committed;
- a failure while `suspendInk()` releases an inactive Surface, after the target project has loaded.

The second case verifies that the previous document ID and active model are restored. `suspendInk()` validates its entire release plan before mutation and journals the detach/delete operations so partial release can be reversed.

Before merging, review the generated HTML artifact and repeat the project-switch tests on a physical GPU. The synthetic immutable-property injection validates the rollback path, not every possible browser/GPU failure.
