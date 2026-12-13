# Независимая проверка Workshop 0.103

- Проверяемый commit: 4017818991006c652af600a20d9bb0077002a0a6
- QA-ветка: qa/studio-103-independent-review
- PR старшего: #14, feature/studio-103
- База: feature/studio-102

## Результаты

| Проверка | Статус | Вывод |
|---|---|---|
| 33 diffuse-карты 4×4 | PASS | 33 файла извлечены из полного source-package artifact и декодированы. Все имеют 16 пикселей RGBA (140,140,140,255). |
| SHA-256 исходников | PASS | Получены отдельные SHA-256 для всех 33 файлов guns/*.js. |
| SHA-256 изображения | PASS | PNG payload и RGBA bytes одинаковы у всех 33 карт. RGBA SHA-256: 3e357104a9edf0fe548bb26cd5a27002bc6ee9bad393192ce04319b32e2e9de4. |
| PCF после восстановления | PASS ограниченный | PR #14 проверяет синтетический двухслойный эффект, не реальный PCF. |
| Каталожные canvas по отдельности | PASS ограниченный | Тест проверяет generation, ID, пиксели и GL errors отдельно для dialog и thumbnail. |
| Одновременная потеря обоих canvas | SKIP | Текущий recovery.cjs восстанавливает их последовательно. |
| Смена карточки/закрытие/повторный вход между loss и restore | SKIP | Гонки не смоделированы; это пробел тестов, не доказанный runtime-дефект. |
| Реальный PCF/VMT/VTF | SKIP | Доступный полный artifact содержит guns, но не TF2 Extractor reproduction ZIP. |
| Аппаратный GPU | SKIP | SwiftShader/Mesa не являются физическим GPU. |
| Параллельные DocumentSession | NOT IMPLEMENTED | A→B→A в smoke.cjs — последовательная загрузка проектов, не две одновременно живые сессии. |

## 1. Проверка 33 карт

Источник: GitHub Actions artifact ID 16629449371, Workshop_095_Full_Source_And_Guns.zip, полный пакет source-package/guns (369 JS-файлов), ветка assets/guns-369, commit/tree 444a2db5bd277ecc48affaa7538fd250a522bcfd.

Внешний ZIP SHA-256: 18538bd9d2fb6051e794c60489428c364254dd507267ca65b22b2f147dc05717.

Внутренний ZIP SHA-256: 46320c2e28aa74b61831d129af82f5ca89f4877860cfca647fd93d32a02d60a9.

Независимый локальный прогон стандартной библиотекой Python: 33 прочитано, 0 ошибок. Все diffuse PNG — 4×4; в каждом пикселе RGBA (140,140,140,255). У всех один PNG hash и один RGBA hash. JS hashes отличаются, поскольку файлы содержат разную геометрию/metadata.

**Вывод:** в данном пакете 33 diffuse-карты — однотонные payloads. Их рисунок нельзя восстановить из имеющихся 16 пикселей. Это не проблема освещения/интерполяции. Нельзя автоматически подставлять diffuse от скина: это другая текстура. Источник до этого asset package пока не установлен, поэтому утверждать, что в других версиях игры исходников нет, нельзя.

### Файлы и SHA-256

| ID | Файл | Размер, bytes | SHA-256 файла |
|---|---|---:|---|
| ak47 | guns/ak47.js | 439105 | 6fbef0dfa190215bd7ad4c3be79b418101210508aac8ca2518584de892452797 |
| aks74u | guns/aks74u.js | 1869679 | beff0beef7393f382c1de7fef5e50bd891f49c081734aa28f3410bb5ac48aca8 |
| an94 | guns/an94.js | 621073 | 5d0413586e1b3fc598c95a5067d7732b350cfc3fa8b71e89ff11c0baa27d266f |
| arx160 | guns/arx160.js | 559881 | c8f793ba5b69fb9748a16bfef200c64b6eb16761c31dcf62c271c524a944292a |
| shield | guns/shield.js | 444861 | 9372b8d042f984cf69c02d3663d32ee9d0bc0a3d84b452c6c04463b45b12a9f9 |
| cz_bren | guns/cz_bren.js | 1697250 | 110ddc499f5c2cfa260250090dea2519b9652e37652f86bca21ac88dfddba9c2 |
| wolverine | guns/wolverine.js | 405999 | fcb560ccece6e679bc1f2e1f19dfa1b68fc0fb9264d704af7b9fdfe18dc8049a |
| emp_msgl | guns/emp_msgl.js | 1496701 | 661f57de9c19a3d2261295cf6e640aae905b6a262eefb764c3a59a0af19da515 |
| fn_fal | guns/fn_fal.js | 983457 | fbae336ebada072b89dce27fc44689664bf7a73491c32ebb9071f7b0c081e9d9 |
| hk416d | guns/hk416d.js | 792112 | b56bf7740160f2dca298d9f6e69930a09a9792b6de1614e724b354bced5531a0 |
| honeybadger | guns/honeybadger.js | 1221481 | debfd73223de6096275d6dbca46e95b7a359ec72c5f5d89dbffd9ddfbdfe969b |
| k2c | guns/k2c.js | 646095 | 3b04344eaa42244e2a28337252caab7b0c246f722409c75e455d4e06f106565f |
| l96a1 | guns/l96a1.js | 811234 | 2ebf2a6f54bd7dcfb2d4feb7a096f617e03ab384e281e0f9286cbf80d51e7a61 |
| m1014 | guns/m1014.js | 736150 | de0a70a2e58df45f435769b80cf5e7289da6e608b53155511316957030ba73d7 |
| m1887 | guns/m1887.js | 540363 | 40e6d2065161771940d11244924ef39eadde03b8b6efba4c641e7f3d80d01ec7 |
| ixm5 | guns/ixm5.js | 1835684 | a22a4f02b8ac55a189ae4ca97a4821cd650a0285aebe2ae25c0294a1deae22fd |
| m60e4 | guns/m60e4.js | 2012396 | 08678887f8539ab89eb0e1b6fdfade7d77925f85525c64a4c33021ce63a1790d |
| m9a1 | guns/m9a1.js | 499685 | 4ca580eb36eb63494de36f4479a7d5fab67ebfbdca14aa58aaffb801b03b8b46 |
| mp9-242 | guns/mp9-242.js | 814150 | 6b9a63821899fef72f0a1c93f0d91d7cfd549cca7ce6dd17c2f93248422e0718 |
| mx4storm | guns/mx4storm.js | 552237 | 4ccaa355303ffbe63af09bc2d2c1d0ba4ffab58aeb6d83b4511d97bd03f09c49 |
| ots_14 | guns/ots_14.js | 482914 | 880ceae188a0d938077718d570d379c67d32e550836f0669e54221bfb6e7a57a |
| p30l | guns/p30l.js | 1013488 | b23d1b07cb7087d9bf46e15a5054a8e8ff33ff9a4e7c7aa1e80986a3a31b9a1b |
| pkp_pecheneg-experiment | guns/pkp_pecheneg-experiment.js | 255977 | d3cb6391a57f198e7c87e67b9e34600c7ece80b6f003432a97eb6709c2689cb8 |
| rm277 | guns/rm277.js | 1443083 | 71678b171cd947ffb50c640c20a0979a8323f093638aafe5903e916ff02cb4a5 |
| rpd | guns/rpd.js | 1710943 | 3613953833b6fc4a04daa70caa5195b97ed93b94b57aabf0d9b042ad8b848849 |
| rpd-experiment | guns/rpd-experiment.js | 1346742 | c554a78f76d78e97394fb8e5fbd96893143eaefefc16a8e8a465a4ab551bd384 |
| sa80 | guns/sa80.js | 1008472 | 23dcfc06641d1ab001a90be552e86c4a5141b3e2421522188fff540a35a0fb42 |
| ops | guns/ops.js | 346259 | c70575f1dba571a9adb183322f4794ddde927110641d9fce5c07ce0b926a7c3b |
| thompson | guns/thompson.js | 1162609 | d65ff0fd5a0faa878cec9b60c02c26a028c2d11e4a0244dd7af00694892bd00b |
| ump | guns/ump.js | 680864 | af1224cef0450b6370b4c2b9ef32c40caa26eba05178fdd9abde1977357c6b63 |
| uzi | guns/uzi.js | 697592 | 63a9878aa3b802f24e1233a2707310c49dfefeee67b233aea5a80df68ac7e740 |
| vector | guns/vector.js | 413193 | e2dc674ac45ff6b6ca77d2ce74caba0f826ad5ba7359c1e12027bc591a3d28fe |
| vss | guns/vss.js | 996707 | 4a0c062e200bcd0fb79039f7fe4910ad228ce6a7739af6e8cf75980f0a5c1a8a |

## 2. WebGL recovery — оставшиеся пробелы

В PR #14 уже есть: новый renderer generation, сброс старого ready, повторная загрузка выбранной модели, проверка нового generation/ID, ненулевых пикселей и GL errors. Synthetic PCF probe проверяет два слоя и повторную потерю главного canvas.

Не покрыто текущим recovery.cjs:
1. Потерять dialog и thumbnail contexts до восстановления любого из них.
2. Сменить выбранную карточку, пока dialog canvas потерян.
3. Закрыть #lib94 между loss и restore, восстановить контекст закрытого каталога, затем открыть каталог заново.
4. Быстро повторно потерять контекст во время асинхронного renderer.show().

Это не доказывает поломку runtime, но оставляет обязательные acceptance-сценарии незакрытыми. В этой среде я не запускал Chrome на Workshop_103.html; не отмечаю эти проверки как PASS.

## 3. Изоляция проектов

| Состояние | Текущий ключ |
|---|---|
| bank101 pattern bank | WS.guns[i].name |
| design.over | model.name |
| design.moduleZones | ключи-имена |
| design.transforms | ключи-имена |
| design.motion91 | ключи-имена |
| surfaces Map | имя модели |
| design.stickers[].g | имя модели |
| prepareProject byName / known | имя → модель/индекс; ID дополнительно сверяется |
| captureProject | выбирает WS.guns по g.name |
| register70 | отклоняет повтор ID и повтор имени |

smoke.cjs проверяет A→B→A для двух v6 проектов с одной моделью, слои/opacity, Undo/Redo и отказ при конфликте ID/имени. Это полезная проверка последовательного открытия и атомарности импорта.

Но runtime остаётся однодокументным: одна глобальная state, design, stacks, bank101, surfaces и одна история. Одновременных независимых вкладок пока нет. Это архитектурное ограничение, не подтверждённая потеря данных.

### Минимальный контракт DocumentSession

```text
DocumentSession {
  documentId: UUID
  schemaVersion: number
  activeAssetId: string
  assets: Map<assetId, AssetSnapshot>
  scene: { zones, moduleZones, transforms, motion, stickers, effects }
  patterns: { bankByAssetId, seed, active }
  surfaces: Map<assetId, SurfaceState>
  history: { undo, redo }
  resources: { imported, projectImages }
  dirty: boolean
  revision: number
}
```

Миграция: assetId брать из g.id, displayName оставить только подписью; documentId уникален даже при общем assetId; перенести все name-keyed maps на assetId; историю и mutable state держать внутри документа; старые .workshop v1–v6 загружать в одну legacy session, разрешая name→ID только при однозначном совпадении; экспорт старых форматов делать с явным предупреждением о потерях.

UI-вкладки не начинать до теста двух одновременно живых сессий с одинаковым assetId, независимыми Undo/Redo, переключением A↔B и закрытием одной без изменения другой.

## 4. Что требуется от старшего

1. Добавить race-тест с одновременной потерей обоих canvas и сменой выбора/закрытием/повторным открытием каталога.
2. Сохранить PR #14 Draft до прохождения этого теста.
3. В каталоге показывать 4×4 однотонные исходники как placeholder/source texture unavailable, а не как ошибку renderer.
4. До UI вкладок ввести DocumentSession и заменить name-keyed storage на stable asset IDs.
5. Для реального PCF попросить локальный reproduction ZIP и SHA-256; бинарники не коммитить.

## Повторение проверки карт

```bash
python3 qa/studio103/audit_mono_maps.py /path/to/source-package/guns
```

Скрипт не исполняет исходные JS-файлы и не меняет assets.