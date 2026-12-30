# История изменений FORGE / Changelog

[Русский README](README.ru.md) · [English README](README.md) · [English release notes](#english)

## v2.6.1 · сохранение данных, гайды и программа

- Переход между разделами не перезаписывает тренировку. При одновременных правках в разных вкладках приложение отклоняет устаревшую запись и предупреждает пользователя.
- Полное удаление данных очищает черновик и вложение, в том числе при незавершённой обработке фото.
- Исправлен выбор видео для жима узким хватом, жима на наклонной, приседа с гирей и гакк-приседа. Для приседа на ящик сохранены название и текстовая подсказка.
- Генератор перераспределяет доступные упражнения, если исходная схема оставляет пустые дни. Старые программы пропускают такие дни без перенумерации.

## v2.6.0 · конструктор упражнений

- Персональные замены на один день или оставшиеся недели с фильтрами исходного генератора и защитой уже выполненных подходов.
- Повторы, подходы и отдых пересчитываются; показывается сравнение плана до и после. Можно вернуть оригинал. Для многосуставных альтернатив явно указан целевой акцент и основная мышца.
- Обновлены недельные объёмы, ссылки на технику, офлайн-загрузка личной программы и отображение истории заменённых упражнений.

## 30 декабря 2026 · v2.5.1

- «Все морепродукты» переименованы в «Ракообразные и моллюски». Рыба исключается отдельным пунктом.
- Сохранённые ограничения не изменяются автоматически; в питании отображается подсказка с переходом к их настройке. История тренировок и офлайн-гиды сохраняются.
- Обновлены README и версия кэша оболочки.

## 28 декабря 2026 · тренировки, анкета и расход энергии

- Ограничены новые записи до 500 кг и 200 повторов; цифровая клавиатура продолжает сохранённое число и допускает явную очистку.
- На главной карточке упражнения появились техника в 3D и обратимый пропуск разминочного подхода.
- Рост мышц и сила выбираются совместно; снижение жира и поддержание остаются отдельными целями. Время тренировок вводится от 20 до 180 минут, объём масштабируется.
- Убрана перекрывающая заголовок тень анкеты. Расширены фильтры аллергенов, добавлен поиск отдельных продуктов каталога.
- Новый оценочный TDEE: BMR + NEAT + EAT + TEF, длительность и частота тренировок, опциональный ручной ввод средних шагов вне зала. Показатели не являются измерениями; для несовершеннолетних взрослые нормы и меню не рассчитываются.
- Проверены 3456 конфигураций питания, 375 длительностей, действующие тесты генератора, Chromium/WebKit, все 58 гидов и офлайн-режим. Состояние `forge_v2` и кэш видео сохранены.

## 25 декабря 2026 · поддержание формы

- Новая отдельная цель «Поддерживать форму» в анкете и настройках тренировок. Генератор снижает рабочий объём, учитывает выбранную схему, время, инвентарь и ограничения; в коротких программах сохраняет приоритет крупных движений.
- Все восемь недель стабильны: нет фазы пика или обязательного увеличения весов; обычно остаётся 2–3 повтора в запасе. Результаты по-прежнему записываются в журнал.
- По умолчанию питание на поддержание калорий, отдельная ручная цель питания не сбрасывается. Предыдущие четыре тренировочные цели не изменены.
- 2160 конфигураций поддержания проверены; 480 конфигураций прежних целей совпали с предыдущей версией. Пройдена анкета и проверено сохранение истории в WebKit и Chromium. Кэш `forge-v26`.

## 25 декабря 2026 · гиря и исправление мобильного интерфейса

- Добавлена гиря в анкету и настройки инвентаря: 16 упражнений для всех 13 групп мышц, включая варианты с единственной гирей. Генератор учитывает травмы, инвентарь и опыт (махи не предлагаются новичкам). Вес одной гири, шаг изменения 2 кг и динамический рисунок Paper.
- Переработана мобильная компоновка: отдельная область прокрутки, нижняя панель в нормальном потоке, компактный таймер в других разделах и при малой высоте экрана. Чат и его поле ввода не перекрывают таймер и навигацию. Учтены безопасные области и визуальная область экрана при появлении и закрытии клавиатуры.
- Регрессионные проверки: 2160 конфигураций генератора; WebKit и Chromium на ширинах 320, 390 и 430 px, прокрутка, переходы между страницами, виртуальная клавиатура и управление отдыхом. Фоновый Web Push по-прежнему подключён; его сервер не изменялся.
- Cache `forge-v25`, состояние `forge_v2` и адрес приложения сохранены. Существующие программы не меняются сами; для гирь добавь инвентарь в настройках.

## 24 декабря 2026 · Paper + фоновые уведомления

### Новый дизайн

- **Тренировки:** общий прогресс рабочих подходов, отдельная карточка активного упражнения, выпадающий список и полный список упражнений с отметками выполнения. Крупные поля веса и повторов, кнопки +/− с шагом 2,5 кг и 1 повтор, привычная цифровая клавиатура и кнопка записи подхода.
- **Визуализация:** компактная гантель с пропорциональными весу головками, навесной турник с широким хватом вместо условного рисунка подтягиваний, сохранены графика штанги, стек тренажёра и визуальный таймер отдыха.
- **Питание:** дневная норма, кольцевая диаграмма долей энергии, карточки БЖУ, раскрывающиеся приёмы пищи с калориями и граммовками, обновление меню и быстрый переход к оценке еды по фото.
- **Прогресс:** суммарное число тренировок, рабочих подходов и тоннаж, карточка лучшего результата с прибавкой и графиком по неделям, список упражнений и история с датами, длительностью и объёмом.
- **«Спросить»:** стартовая карточка, подсказки для быстрых вопросов, обновлённые сообщения, состояние ожидания, ошибки и поле ввода с фотографией.
- Интерфейс обновлён с сохранением светлой, тёмной и автоматической темы. Данные не переносятся в новый ключ: `forge_v2`, адрес PWA и манифест сохранены.

### Отдых и уведомления

- Добавлена опциональная настройка фонового сигнала: **Настройки → Отдых → Включить уведомления**; тест на 10 секунд.
- Новый отдельный Cloudflare Worker `forge-rest`: `/key` выдаёт публичный ключ VAPID, `/timer` создаёт, продлевает или отменяет таймер. SQLite Durable Object запускает отправку Web Push по alarm. Случайный токен, ревизии, лимиты и список разрешённых push-служб защищают от устаревших запросов и произвольных адресов.
- При пропуске отдыха или его изменении серверный таймер отменяется или переносится. Без сети локальный таймер остаётся рабочим.
- Service worker показывает фиксированное уведомление, открывает приложение при нажатии и не воспроизводит второй звук поверх встроенного сигнала, если приложение видно.
- Исправлена несовместимость `redirect: "error"` с датой совместимости Workers: применяется `manual`, редиректы не выполняются. Добавлена безопасная диагностика HTTP-статуса push без адресов и токенов. VAPID-ключ сохранён, повторная подписка не нужна.
- Проверены подпись VAPID, расписание, продление, отмена, ревизии, отсутствие перехода по редиректам и обработчик service worker. На проде служба доставки вернула HTTP 201; получение уведомления на iPhone подтверждено.
- Cache обновлён до `forge-v24`. Программа, рацион, журнал, настройки и установленный ярлык сохраняются при обычном обновлении.

Коммиты: [`5dd1f13`](https://github.com/feadal/forge/commit/5dd1f1306e7ca468c688ffc0c4c02be260b67e8d), [`381a734`](https://github.com/feadal/forge/commit/381a7345e28452a0a7b50b71b2c2afc8f42f50d1), [`bf6a6b4`](https://github.com/feadal/forge/commit/bf6a6b4), [`6e5cbe2`](https://github.com/feadal/forge/commit/6e5cbe2).

## Октябрь 2026 · помощник и надёжность

- «Спросить»: вопросы о технике и рационе, фото еды, новый чат, обработка ошибок и повторное согласие при изменении поставщиков.
- Переключение между Gemini и Cloudflare Workers AI при недоступности моделей и исчерпании квот; лимиты запросов и защита статистики.
- Анонимный ежедневный пинг установок, дата готовой программы, закрытая страница `/stats`, учёт успешных запросов к помощнику. Cookie для уменьшения двойного подсчёта при установке PWA.
- Исправления генератора: ограничения инвентаря и здоровья, лимиты тренировки, объём основных мышц. Уточнения журнала, подсчёта массы тела в прогрессе, обработки повреждённых данных, фокуса и доступности.
- Новая визуализация нагрузки штанги, гантелей и стеков; автоматическая, светлая и тёмная темы.

## Июль–август 2026 · тренировочный цикл

- Быстрая запись подходов с подстановкой предыдущих результатов, разные типы подходов, разминка, длительность сессии, итог и личные рекорды.
- Настраиваемое время отдыха, цифровая клавиатура, графики e1RM, подбор стартового веса.
- Улучшение рационов и порций, более разнообразные источники жиров; логотип с наковальней.

Полная история: [GitHub commits](https://github.com/feadal/forge/commits/main/).

---

## English

### v2.6.1 · storage, guides and workout plans

- Navigation no longer overwrites workouts. Stale cross-tab saves trigger a warning.
- Full deletion clears unsent drafts and attachments, including pending image decodes.
- Ask recognizes close-grip and incline presses, goblet and hack squats. Box squats retain their specific name and text cue.
- New plans redistribute available movements when a day would be empty. Existing plans skip empty days without changing history keys.

### v2.6.0 · exercise constructor

- Per-session or remaining-week substitutions with the generator's eligibility filters and protection for recorded sets.
- Revised reps, sets and rest; before/after preview and original-exercise restore. Compound alternatives disclose the target emphasis and primary muscle.
- Updated weekly volumes, exercise-guide entry points, offline program downloads and history display.

### December 30, 2026 · v2.5.1

- Renamed the combined shellfish exclusion to “Crustaceans and molluscs”; fish remains a separate choice.
- Existing saved choices are unchanged; a visible notice links to dietary settings. Workout history and downloaded guides are preserved.
- Updated the READMEs and shell cache version.

### 28 December 2026 · Training, questionnaire and energy expenditure

- Bounded new set entries, persistent keypad digits with clear action, direct 3D guidance and reversible warm-up skipping.
- Compatible muscle/strength choices, custom 20–180 minute duration and scaled session budget, no wizard shadow covering text.
- Expanded allergen and individual catalogue food exclusions; estimated TDEE separates BMR, NEAT, EAT and TEF with optional manually entered non-exercise steps. Adult targets/menus are not generated for minors.
- Verified in Chromium and WebKit, including existing 58 guides and offline playback; existing workout and video data are preserved.


### December 25, 2026 · maintain fitness

- Independent training goal: lower working volume, steady eight-week plan, no mandatory load progression or peak; typically 2–3 reps in reserve. Existing training history stays intact.
- Defaults to maintenance calories without overriding a manually selected nutrition goal. Verified 2,160 maintenance combinations, 480 unchanged legacy configurations and the questionnaire/settings flows in WebKit and Chromium. Cache `forge-v26`.

### December 25, 2026 · kettlebell and mobile layout

- Kettlebell equipment option and 16 new exercises spanning 13 muscle groups; single-bell routines, experience/limitation filters, 2 kg increments and scalable artwork.
- Independent page scrolling, in-flow bottom navigation, compact rest timer on other pages and short viewports, separate Ask composer and conversation scroll, keyboard and safe-area handling.
- Verified 2,160 generator configurations and mobile layout in WebKit and Chromium at 320, 390 and 430 px. Same push backend, storage key and PWA address; cache updated to `forge-v25`.

### December 24, 2026 · Paper + background notifications

- **Workout:** set progress, active exercise card, selector and full exercise list, large +/− controls (2.5 kg / one rep), keypad and quick logging. Proportional dumbbell artwork and wide-grip wall-mounted pull-up bar.
- **Nutrition:** calorie target with macro energy ring, macro cards, expandable meal cards with portions, menu refresh and photo estimation shortcut.
- **Progress:** total sessions, working sets and volume; personal record card with gain and graph, exercise breakdown and recent session history.
- **Ask:** updated welcome, suggested questions, chat, waiting/error states and photo composer. Paper layout spans all four areas with light, dark and automatic themes.
- **Background rest:** opt-in Web Push with a ten-second test, dedicated `forge-rest` Worker, VAPID, Durable Object alarms, revision ordering and scheduling/extension/cancellation. Offline local timer remains available; system notification sound depends on device settings.
- Fixed Workers redirect compatibility using manual, non-following redirects; safe HTTP-status diagnostics; retained VAPID key. Production push accepted (HTTP 201) and delivery confirmed on iPhone. Automated tests cover the timer, signing, endpoint restrictions, redirects and notification handling.
- Service worker cache `forge-v24`, same PWA identity and `forge_v2` storage. Existing installations and history remain intact during normal updates.

### October 2026 · assistant and reliability

- Ask with photo support, consent, new chat, model fallback and error handling; Gemini and Workers AI.
- Anonymous install statistics, authenticated `/stats`, program-ready date, daily successful Ask totals and duplicate-install mitigation via cookie.
- Workout generation and logging fixes, injury/equipment/session constraints, body-weight progress, storage handling, accessibility and cache/network reliability. Equipment artwork and theme selector.

### July–August 2026 · training cycle

- Fast logging, prefilled sets, warm-ups, session timer, post-workout summary and records; configurable rest, keypad, e1RM charts and starting-weight finder.
- Improved nutrition portions and food variety; anvil logo.

[Complete commit history](https://github.com/feadal/forge/commits/main/).
