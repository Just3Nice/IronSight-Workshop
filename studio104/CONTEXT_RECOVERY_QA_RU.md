# Независимая проверка восстановления WebGL/PCF (0.104)

База: 8ffa30ee02c13ea6f7f3293f4de3d83fdbfc151d. Issue #12, roadmap #9 Stage 1. Старший реализовал пересоздание поколения WebGL в 0.103, тест recovery.cjs запускается только Chrome и может завершиться при SKIP. Не дублируем исправление. Добавляем отдельную строгую матрицу на базе того же браузерного воспроизводителя.

Команды из studio104: npm install --no-save --ignore-scripts playwright-core@1.55.0; WORKSHOP_BROWSER=chrome WORKSHOP_REQUIRE_CONTEXT_LOSS=1 node context-recovery.cjs; повторить с msedge. Сначала из корня python3 prepare.py. Отдельный workflow сохраняет JSON с checkout SHA, head SHA, browser version, семью проверками, ошибками и PASS/FAIL. В strict режиме отсутствие extension не считается PASS.

Семь проверок: начальный PCF draw, два восстановления, потеря во время upload, восстановление preview dialog, thumbnail, одновременная потеря с переключением/закрытием/открытием каталога. Проверяются реальные WebGL readPixels и ошибки GL; синтетические слои не выдаются за оригинальный пользовательский PCF. Инструментированная временная копия HTML, релиз не изменён. Используется SwiftShader, физический GPU NOT RUN. Сохранение пользовательского PCF после восстановления отдельно НЕ ПРОВЕРЕНО.

Результат: CI запрашивается созданием Draft PR, до просмотра результатов статус NOT RUN. Lazy restore, main, feature/studio-104 не меняются.
