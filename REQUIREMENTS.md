# History of the Day — требования к MVP

Дата обновления: 9 декабря 2026 года.

## 1. Статус документа

Документ объединяет доступную часть диалога «Выбор Node.js для проекта» (`6b12ef8a-d6b8-83eb-940c-9681c5049a73`), предоставленную `HISTORY_OF_THE_DAY_FULL_SPECIFICATION.md` и последующие решения пользователя по Q-01–Q-14. Все 14 вопросов согласованы; решения ниже заменяют предварительные предложения исходных материалов. Исторический Markdown-отчёт итерации 12 сохранён в [docs](docs/README.md); его машинный снимок удалён при очистке документации; последующая сверка шести nl/en-выпусков и публикация контента завершены, см. T-01–T-03. Документ является требованиями, а не AGENTS.md или планом реализации.

## 2. Назначение и объём MVP

History of the Day — Telegram Mini App для чтения ежедневных историй на выбранных языках и уровнях сложности, с архивом и викторинами. Первоначальное название — De geschiedenis van de dag.

- Начальные языки — только `nl` и `en`; новые добавляются декларативно.
- На каждый язык и дату существует одна самостоятельная история; истории разных языков не являются переводами.
- Каждая история содержит все обязательные уровни A0, A1, A2, B1, B2. Все уровни всегда доступны и не удаляются администратором.
- Пользователь выбирает минимум один язык и отдельный уровень для каждого; уровень по умолчанию A1.
- Лента содержит истории выбранных активных языков на активную дату; при запуске используется текущая локальная дата.
- Доступны чтение, изображение, источники, изменение шрифта, архив и викторина с результатом.
- Контент готовит существующий skill вне приложения; приложение загружает готовые данные.

Ориентир чтения — 3–5 минут на уровень. Предпочтительны необычные и забавные исторические сюжеты, связанные с культурой соответствующего языка; для нидерландского — Нидерланды и нидерландоязычная Бельгия. Мораль юмористическая, с современной перспективой.

Telegram-канал — общая точка входа; персонализация находится в Mini App. Бот как основной интерфейс не используется, общие уведомления канала отложены.

## 3. Архитектура и ответственность

Два независимых репозитория:

| Репозиторий | Ответственность |
| --- | --- |
| Application Repository, предлагаемое имя `history-of-the-day-app` | Frontend, Telegram, настройки, навигация, загрузка и отображение контента |
| Content Repository, предлагаемое имя `history-of-the-day-content` | Истории, изображения, сведения о языках, конфигурация, валидация и публикация |

Приложение и контент публикуются независимо через GitHub Actions и GitHub Pages. Изменения контента и административных настроек требуют публикации контента, но не пересборки frontend. В репозитории приложения нет каталога историй. Сначала разрабатывается локальный MVP с HTTP-сервером контента и localStorage, затем подключаются GitHub Pages и Telegram.

Собственного backend и базы данных нет. Контент доступен по HTTP. `stories/` — единственный источник истины о языках и историях; manifest генерируется автоматически, ручного дублирования данных нет. Структура строго проверяется перед публикацией и на клиенте. Административные параметры вынесены во внешнюю конфигурацию; новая функциональность требует изменения кода. Архитектура остаётся простой, без лишних зависимостей и абстракций.

Skill отвечает за события, тексты, викторины, изображения, достоверность, источники, лицензии и доставку файлов в `stories/`. Он работает только с `stories/`, не с административной конфигурацией. Content CI/CD проверяет структуру, генерирует manifest и публикует данные. Frontend проверяет загруженные данные и обеспечивает пользовательские сценарии.

## 4. Пользовательские настройки и сценарии

### 4.1. Настройки и первый запуск — Q-01, Q-07

Настройки хранят выбранные языки, уровень каждого и вариант шрифта. В Telegram используется CloudStorage, вне Telegram — localStorage, за единым сервисом. Автоматического fallback CloudStorage → localStorage при ошибке нет.

```json
{
  "schemaVersion": 1,
  "languages": { "nl": "A1", "en": "B2" },
  "fontSize": "medium"
}
```

Это пример сохранённых предпочтений, а не первоначальный выбор. При первом запуске открывается Settings, языки заранее не отмечены. Пользователь выбирает минимум один активный язык; Save без такого выбора недоступна. При выборе языка ему устанавливается A1 с возможностью изменить уровень. После успешного Save открывается лента. При последующем запуске с действительными настройками открывается сегодняшняя лента.

Отключение языка администратором скрывает его и истории, но сохраняет предпочтения пользователя; после включения они восстанавливаются. Если среди выбранных не осталось активных языков, открывается Settings с выбором доступного языка. Новый язык появляется в Settings после обновления и автоматически не выбирается.

Варианты шрифта `small`, `medium`, `large` постоянны, удалить их нельзя. Исходные размеры — 14, 16, 20 px, по умолчанию `medium`. При изменении величин администратором сохранённый вариант применяется к новому размеру. Уровни A0–B2 также постоянны; сценарий удаления уровня и замены предпочтения не применяется.

Active date, screen and open story are not restored. Completed quiz scores persist separately; unfinished answers remain session-only.

### 4.2. Запуск и общая навигация

При запуске загружаются конфигурация, весь manifest и настройки, данные проверяются, определяется локальная дата. Истории запрашиваются только для нужной даты и выбранных активных языков; весь архив заранее не загружается. Для каждого языка используется выбранный уровень.

Интерфейс прежде всего мобильный. Главные разделы Stories и Settings; пять основных экранов: Settings, Stories, Story Reader, Quiz, Quiz Result. Переходы: Settings → Save → Stories; Stories ↔ Settings; Stories → Reader → Quiz → Result. Из Reader и Result можно вернуться к Stories; из Result — повторить Quiz. Основной визуальный референс и правила адаптации зафиксированы в разделе 4.7; он имеет приоритет над реконструированными текстовыми макетами.

### 4.3. Язык интерфейса и тема — Q-04

Интерфейс MVP английский независимо от изучаемых языков; `defaultLocale` поддерживает только `en`. Многоязычный UI в MVP не вводится.

В Telegram тема автоматически следует теме Telegram, с приоритетом над `appearance.theme`. Вне Telegram `auto` следует системной теме устройства, `light` и `dark` задают соответствующую тему. Пользовательского переключателя нет.

### 4.4. Лента и архив — Q-02, Q-06

- Each card contains its image, language, selected level and level-specific title,
  followed by “3 questions” when Quiz is enabled and a decorative forward arrow.
  The shared date appears once above the feed, not on each card. Reader retains its date.
- Показываются только выбранные активные языки; языки в Settings и карточки сортируются по названию языка по алфавиту.
- Archive is inside Stories: previous/next arrows flank the shared date button.
  The date text and small calendar icon open the date picker; there is no separate
  Calendar button. The trigger exposes its current date and expanded state to
  assistive technology. Back to today and unrestricted archive depth are preserved.
  Inside the calendar, a single month/year picker supports direct month changes;
  there are no additional previous/next month buttons. The outer date arrows remain.
- Стрелки идут назад и вперёд по датам, где есть хотя бы одна история для выбранных активных языков, пропуская пустые дни.
- Date picker позволяет выбрать только такие даты не позже сегодняшней.
- Back to today всегда возвращает на сегодня, даже если историй нет. Вчерашние истории автоматически не подставляются.
- Изменение уровня применяется и к архиву.
- Будущие истории всегда скрыты до наступления локальной даты; администратор не может отключить правило. Поле `content.hideFutureStories` исключено из конфигурации.

Файлы и manifest могут публиковаться заранее. Скрытие будущих дат — ограничение интерфейса, а не конфиденциальности: файлы публичны.

### 4.5. Reader и атрибуция — Q-09

Reader показывает язык, уровень, заголовок выбранного уровня, дату, изображение, текст и мораль. `description` находится в About this story. Sources & credits — раскрываемый блок с полными названиями источников и кликабельными ссылками, открываемыми внешне.

Флаг `sources` скрывает только исторические источники. Подпись `imageCredit` у изображения и заданная ссылка на автора или лицензию отображаются всегда при наличии, независимо от флага.

Размер шрифта регулируется при включённой функции; Start quiz доступна при включённой викторине. Pull to refresh в Reader недоступен.

### 4.6. Викторина — Q-03

Для выбранного уровня предусмотрены три вопроса, четыре варианта на вопрос и один правильный ответ. Показывается один вопрос за раз, номер из трёх и прогресс.

- Ответ можно менять до нажатия Next; без выбора Next недоступна.
- Правильность и правильные ответы показываются только на экране результата.
- Back возвращает к предыдущему вопросу с сохранением ответов.
- Выход из незавершённой викторины требует подтверждения; подтверждённый выход сбрасывает ответы.
- The result screen has only Back to stories; no Try again or direct result-to-quiz restart.
- The result screen has only Back to stories; no Try again or direct result-to-quiz restart.

Unfinished attempts remain in session memory; completed scores persist per language/date/level. No extra points system is introduced.

### 4.7. Согласованный визуальный дизайн — набор SVG

Актуальный референс — [набор макетов](docs/design/README.md) и [дизайн-система](docs/design/reference/DESIGN_SYSTEM.md), предоставленные пользователем из C:/Documents/history-of-the-day-design/design. Это единственный действующий визуальный набор; прежний JPEG-референс удалён как устаревший. Макеты — документация; приложение строится Vue-компонентами и не отображает SVG вместо интерфейса.

- Мобильная композиция: серый фон, светлые поверхности, заголовки 23–25px, отступы 20px, скругления 12px. Web-палитра следует дизайн-системе; синий primary затемнён до #176cad для контраста белого текста. Тёмная палитра: фон #17212b, поверхности #232e3c. Размеры Reader по-прежнему задаются конфигурацией.
- Settings: Choose your languages, отдельная поверхность на язык, checkbox и пять кнопок выбора A0/A1/A2/B1/B2, выбранный уровень различим цветом и состоянием radio. Языки динамические, по алфавиту; первоначально ни один не выбран, A1 при включении. Минимум один язык обязателен. Save занимает ширину колонки и располагается внизу доступной области; длинная форма прокручивается.
- Stories follows the revised `02-stories-feed.svg`: compact heading; centred date
  button between archive arrows; padded surface cards with wide images around
  330:142, “language name · level”, a 19px title, optional quiz count and forward
  arrow. Cards omit repeated dates, ISO codes and reading-time estimates. Cards
  open Reader; supplied image attribution and its separate link remain visible.
  A secondary “Refresh stories” button with an icon follows the last card (or the
  loading, empty or error state), in normal scroll flow above the fixed navigation.
  It is disabled while refreshing or otherwise busy and hidden when the refresh
  feature is disabled. It invokes the existing atomic refresh, including return
  to today from an archive date. Pull to refresh remains available only at the top;
  its indicator and failed-refresh Retry remain visible above the cards. The
  button supports keyboard and desktop users without requiring a touch gesture.
- Нижняя Stories / Settings закреплена, с текстовыми подписями и активным акцентом. Контент и Save доступны выше панели с безопасными отступами. В Reader — Back to stories без нижней навигации.
- Reader: компактный заголовок, метаданные, полное изображение, доступный выбор Small/Medium/Large, отдельные поверхности для текста и морали; About this story и Sources & credits изначально свёрнуты и раскрываются. Атрибуция изображения остаётся видимой независимо от sources.
- Loading, empty и error используют общую палитру и понятные статусы/Retry. Управление клавиатурой, видимый фокус и области нажатия минимум 44px обязательны, в том числе для уровней, показанных в SVG меньше этого размера.
- На широком web — центрированная колонка максимум 640px. В Telegram цвета и безопасные отступы клиента имеют приоритет; нативная верхняя панель не имитируется. В web сохраняются auto/light/dark без пользовательского переключателя.

Обновление относится к итерации 06a. Архивные стрелки, Calendar и Back to today вводятся в 07 вместе с действующей навигацией, Quiz/Result/Start quiz — в 08, refresh — в 09, maintenance — в 10. Их макеты уже сохранены для реализации. Устаревшие пометки в исходном README макетов о нерешённых языках/feedback/maintenance не открывают заново Q-01–Q-14. Примеры языков, дат и контента не становятся данными приложения. Физическая проверка Telegram остаётся T-04.

## 5. Организация Content Repository

```text
history-of-the-day-content/
├── config/app.json
├── stories/
│   ├── nl/
│   │   ├── language.json
│   │   └── 2026-12-04/
│   │       ├── story.json
│   │       └── image.webp
│   └── <language-code>/
│       ├── language.json
│       └── <YYYY-MM-DD>/
│           ├── story.json
│           └── <image-file>
├── scripts/generate-manifest.mjs
└── .github/workflows/publish.yml
```

Код языка соответствует ISO 639-1 и каталогу. Дата — существующая календарная дата `YYYY-MM-DD`. Все пять уровней находятся в одном `story.json`. Изображение лежит рядом, имя берётся из `image`; `image.webp` — пример. `manifest.json` создаётся при публикации и не хранится в исходном репозитории.

Добавление каталога с `language.json` добавляет язык в Settings; `enabled` управляет его доступностью. Изменение имени обновляет название. Добавление и удаление истории отражается в каталоге после публикации и обновления клиента. Frontend не содержит фиксированного списка языков.

## 6. Контракты данных

### 6.1. language.json

```json
{ "code": "nl", "name": "Nederlands", "enabled": true }
```

Все поля обязательны: `code` и `name` — строки, `enabled` — boolean. Название на самом языке. Флаги стран, порядок сортировки и перечень уровней в контракт не добавляются.

### 6.2. story.json

| Поле | Тип и назначение |
| --- | --- |
| schemaVersion | Число, версия контракта; MVP — 1 |
| language | Строка, код языка |
| date | Строка YYYY-MM-DD |
| title | Строка, общий заголовок |
| description | Строка, исторический контекст и описание изображения |
| image | Строка, имя файла изображения |
| imageCredit | Необязательный объект: обязательный text, необязательный url |
| sources | Непустой массив объектов `{ "title": string, "url": string }` |
| levels | Объект со всеми ключами A0, A1, A2, B1, B2 |

Все поля, кроме `imageCredit`, обязательны.

```typescript
interface StoryLevel {
  title: string;
  text: string;
  moral: string;
  quiz: [QuizQuestion, QuizQuestion, QuizQuestion];
}
interface QuizQuestion {
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}
```

`imageCredit` необязателен для совместимости со старым контентом. Для новых историй skill формирует его, если изображение требует атрибуции. Соответствие исходному контракту skill проверяется отдельно.

### 6.3. manifest.json

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-07T08:00:00Z",
  "languages": [
    { "code": "nl", "name": "Nederlands", "dates": ["2026-12-04", "2026-12-05"] }
  ]
}
```

Manifest содержит версию, время генерации и только активные языки с кодом, названием и датами. Заголовки, изображения, описания и уровни не дублируются. Он полностью пересоздаётся по `stories/`, включая удаления. Будущие даты допустимы в manifest, видимость ограничивает клиент.

### 6.4. Адреса ресурсов

```text
<contentBaseUrl>/config/app.json
<contentBaseUrl>/manifest.json
<contentBaseUrl>/stories/<language>/<date>/story.json
<contentBaseUrl>/stories/<language>/<date>/<image>
```

Базовый адрес задаётся `VITE_CONTENT_BASE_URL`; локальный HTTP-сервер использует тот же контракт.

## 7. Административная конфигурация — Q-05, Q-07, Q-08

Администратор меняет `config/app.json` через GitHub, с историей и возможностью отката. Отдельной панели нет. Название и доступность языка управляются `language.json`, наличие историй — файлами и manifest, предпочтения — пользователем, URL подключения — окружением разработчика.

### 7.1. Схема app.json версии 1

Все показанные группы и поля обязательны. Значения ниже — согласованные исходные значения.

```json
{
  "schemaVersion": 1,
  "app": { "name": "History of the Day", "defaultLocale": "en" },
  "learning": {
    "availableLevels": ["A0", "A1", "A2", "B1", "B2"],
    "defaultLevel": "A1"
  },
  "features": {
    "archive": true,
    "quiz": true,
    "pullToRefresh": true,
    "sources": true,
    "fontSizeControl": true
  },
  "appearance": {
    "theme": "auto",
    "defaultFontSize": "medium",
    "fontSizes": { "small": 14, "medium": 16, "large": 20 }
  },
  "network": { "requestTimeoutMs": 10000, "retryAttempts": 2 },
  "maintenance": {
    "enabled": false,
    "message": "The application is temporarily unavailable."
  }
}
```

Правила runtime-валидации:

- `schemaVersion` — целое 1; `app.name` — непустая строка; `defaultLocale` — только `en`.
- `availableLevels` содержит все пять A0–B2 без повторов и исключений; `defaultLevel` — A1. Административное ограничение уровней запрещено.
- Feature flags и `maintenance.enabled` — boolean.
- Тема — `auto`, `light`, `dark`, с приоритетами раздела 4.3.
- Все три варианта шрифта обязательны. Размеры — числа 12–32 px, строго small < medium < large. `defaultFontSize` — один из этих вариантов, исходно medium.
- `requestTimeoutMs` — целое 1000–60000, исходно 10000; `retryAttempts` — целое 0–3, исходно 2 повторные попытки после первоначального запроса.
- Первый запрос конфигурации до получения удалённых настроек использует фиксированные 10000 мс и 2 повтора.
- `maintenance.message` — непустой обычный текст.
- Некорректная конфигурация отклоняется целиком.

Группа `content` с `hideFutureStories` удалена: скрытие будущих историй безусловно. Количество вопросов и ответов, алгоритм результата, навигация, структура компонентов и поддерживаемые версии контрактов конфигурацией не меняются.

### 7.2. Загрузка и применение

Конфигурация загружается при запуске и обновлении ленты. Компоненты получают её через единый механизм и не дублируют значения. Проверки обязательны на публикации и клиенте. На первом запуске без корректной конфигурации показываются ошибка и Retry. При ошибке обновления сохраняется прежний корректный набор данных. Публичная конфигурация не содержит секретов, токенов и паролей.

Отключение архива скрывает выбор даты и возвращает ленту на сегодня. Остальные флаги скрывают соответствующие элементы викторины, исторических источников, управления шрифтом и Pull to refresh. Сохранённый размер шрифта продолжает действовать; атрибуция изображения остаётся видимой.

Режим обслуживания показывает отдельный экран с сообщением и Retry, блокируя остальные экраны. Изменения применяются при запуске или успешном обновлении ленты. Во время чтения и викторины конфигурация принудительно не обновляется, поэтому эти действия не прерываются.

## 8. Валидация и публикация — Q-14

Проверяются все истории в `stories/`, включая отключённые языки, и административная конфигурация.

| Объект | Проверка |
| --- | --- |
| JSON | Корректная структура и поддерживаемая версия |
| language.code | Соответствие каталогу |
| Дата | Существующая календарная дата YYYY-MM-DD |
| story.language и story.date | Соответствие каталогам |
| Изображение | Указанный файл существует |
| Источники | Не менее одного, непустой title, корректные HTTP/HTTPS URL |
| Уровни | Все A0–B2 |
| Заголовок, текст, мораль | Непустые |
| Викторина уровня | Ровно три вопроса |
| Варианты вопроса | Ровно четыре |
| correctIndex | Целое 0–3 |
| app.json | Соответствие схеме раздела 7 |

Любая некорректная история или конфигурация отменяет публикацию целиком; предыдущая публикация остаётся доступной. Пропускать повреждённые истории при публикации нельзя. Клиент проверяет структуру во время выполнения, TypeScript-модели этого не заменяют. Достоверность и фактическую доступность внешних ссылок обеспечивает skill, не frontend или CI/CD.

Процесс: сканирование `stories/` и `language.json`, определение активных языков и дат, проверка всех данных и изображений, полная генерация manifest, единый deployment после успешной проверки. Генератору достаточно JavaScript и стандартных возможностей Node.js. Manifest включает только активные языки.

Публичный результат содержит config/app.json, manifest.json, JSON историй и изображения. Скрипты, workflow, README и language.json клиенту не нужны, публиковать их не требуется.

## 9. Загрузка и обновление — Q-12, Q-13

### 9.1. Кеширование и атомарность

Конфигурация, manifest и истории запрашиваются с `fetch` и `cache: 'no-store'`. Manifest загружается целиком. Истории повторно используются из памяти в пределах сессии, при обновлении загружаются заново. Изображения используют стандартное HTTP-кеширование; при замене изображения публикуется новое имя файла и обновляется `image`.

Обновление атомарно: сначала загружаются и проверяются конфигурация, manifest и необходимые истории, затем одновременно заменяются данные на экране и кеш историй. При сбое любого обязательного запроса сохраняется весь предыдущий корректный набор, показываются ошибка и Retry. Отсутствие истории в manifest не является ошибкой. Сбой изображения не отменяет обновление, используется placeholder.

Pull to refresh доступен только на верхней границе прокрутки Stories, с индикатором. Успешное обновление загружает конфигурацию, manifest и истории выбранных языков, заменяет кеш, устанавливает текущую локальную дату и обновляет ленту без перезагрузки приложения. `window.location.reload()` не используется. Принудительного refresh в Reader/Quiz и баннера новой версии нет. Дополнительная библиотека жестов пока не требуется.

GitHub Pages использует CDN; `no-store` не гарантирует мгновенного появления публикации. Политика проверяется интеграционно. Офлайн-кеш, Service Worker, фоновый polling контента и собственная сложная система кеширования не используются.

### 9.2. Смена суток

При наступлении нового дня открытая сегодняшняя лента переходит на новую локальную дату и загружает истории. Если пользователь просматривает архив, выбранная дата сохраняется.

Reader и Quiz не прерываются. При возврате в сегодняшнюю ленту показывается новый день, при возврате в архив сохраняется архивная дата. Те же проверки выполняются при возвращении из свёрнутого приложения. При ошибке загрузки сохраняется прежняя лента и показывается Retry. Проверка смены локальной даты не требует polling контента.

## 10. Ошибки, версии и миграции — Q-10, Q-11

### 10.1. Состояния и ошибки

| Ситуация | Поведение |
| --- | --- |
| На сегодня нет историй | Пустое состояние `No stories for today yet` |
| Для одного языка нет истории в manifest | Остальные истории показываются |
| Manifest/config недоступен или невалиден при запуске | Ошибка и Retry |
| Ошибка обновления | Предыдущие конфигурация и лента сохраняются целиком, Retry |
| Изображение не загрузилось | Placeholder |
| Все выбранные языки отключены | Settings; прежние предпочтения сохраняются |
| Язык включён повторно | Восстановление прежних предпочтений |
| Добавлены/удалены язык или история | Изменения после публикации и успешного обновления, с учётом будущих дат |

При обычной загрузке сбой или невалидность отдельного story.json не скрывает остальные истории: для проблемной истории показываются сообщение и Retry. При обновлении существующей ленты действует атомарность раздела 9.

Ошибка чтения настроек показывает ошибку с Retry и не перезаписывает данные. Повреждённые или неизвестной версии настройки предлагается явно сбросить через Reset settings; до подтверждения они не перезаписываются. При ошибке записи выбор сохраняется на экране, предлагается повтор записи; успешное сохранение не показывается. В Telegram автоматического fallback на localStorage нет.

### 10.2. Изменение схем

В MVP поддерживается `schemaVersion: 1`. Конфигурация, manifest, истории и настройки имеют независимые версии. Неизвестная версия внешних данных отклоняется: при запуске показываются ошибка и Retry, при обновлении сохраняются предыдущие корректные данные. Для настроек неизвестной версии доступен явный Reset settings.

Совместимое расширение, например необязательное поле, которое старый клиент может игнорировать, допускается без повышения версии. Изменение обязательных полей, их типов или смысла требует новой версии.

Порядок несовместимого изменения:

1. Определить новую версию контракта.
2. Обновить приложение для переходной поддержки старой и новой схем с приведением к общей внутренней модели.
3. Опубликовать приложение, затем контент новой версии.
4. Обновить валидатор и генератор manifest в Content Repository для соответствующих контрактов.

Известные старые версии настроек мигрируются автоматически с сохранением выбора. Сброс используется только для неизвестной или повреждённой структуры и требует явного действия пользователя.

## 11. Технологии и предложенная организация frontend

Стек: Vue 3, Composition API, TypeScript, Vite, npm, Fetch API, обычный CSS, Telegram WebApp API, Vitest, Oxlint, ESLint, Prettier. Среда: Windows, PowerShell, IntelliJ IDEA. Локальный web-MVP реализован; результаты приёмки и границы интеграций зафиксированы в [документации](docs/README.md). Актуальное окружение и реализацию нужно проверять перед задачей. Node.js — инструмент разработки и генератора manifest, не собственный backend приложения. Допустимые версии Node.js определяет engines в package.json: `^22.22.2 || ^24.15.0 || >=26.0.0`; записанная локальная среда — Node.js 26.14.0/npm 11.21.3. Публикация frontend проверена в итерации 14; полноценная Telegram-интеграция остаётся отдельным этапом.

Для MVP не используются Vue Router, Pinia, Axios, Tailwind CSS, UI framework и Service Worker. Дополнительные зависимости вводятся только при необходимости.

Предложенные слои: Views/Components для отображения и действий, composables для общего реактивного состояния и логики, Services для HTTP/хранения/Telegram/config, Types для моделей, Utils для дат и валидации. Сервисы — обычные TypeScript-модули без компонентов и реактивного состояния. Контент-сервис загружает и проверяет данные, формирует URL, обрабатывает HTTP-ошибки, но не выбирает языки и уровни пользователя. Состояние composables разделяется между потребителями, а не создаётся заново при каждом вызове.

Предложенные экраны: settings, stories, story, quiz, quiz-result. Возможные composables: useContent, usePreferences, useNavigation, useQuiz, usePullToRefresh, useTheme, useConfig. Для конфигурации предложены types/config.ts и services/config.service.ts. Имена файлов, дерево компонентов и сигнатуры — предложения, не требование создавать все файлы заранее.

## 12. Критерии приёмки

| ID | Проверяемый результат |
| --- | --- |
| AC-01 | Frontend и контент публикуются независимо, новая история доступна без пересборки frontend |
| AC-02 | Новый активный язык обнаруживается по файлам и manifest без изменения кода |
| AC-03 | Лента использует выбранные языки и отдельный уровень каждого |
| AC-04 | Manifest загружается целиком, истории — только для нужной даты и выбранных языков |
| AC-05 | Отсутствие истории одного языка не скрывает остальные; отсутствие всех даёт пустое состояние |
| AC-06 | Языки, уровни и шрифт восстанавливаются из соответствующего хранилища |
| AC-07 | Отключение/включение языка сохраняет прежний выбор и уровень |
| AC-08 | Будущие истории всегда скрыты; новая дата обновляет сегодняшнюю ленту, сохраняет архив и не прерывает Reader/Quiz |
| AC-09 | История содержит выбранный уровень и викторину из трёх вопросов по четыре варианта |
| AC-10 | Добавления, изменения и удаления отражаются в полностью пересозданном manifest |
| AC-11 | Одна невалидная история любого языка или конфигурация блокирует публикацию; прежняя доступна |
| AC-12 | Проверяются каталоги, даты, версии, уровни, викторины, источники и изображения |
| AC-13 | Клиент проверяет внешние данные во время выполнения |
| AC-14 | Конфигурация и флаги применяются без пересборки frontend |
| AC-15 | Pull to refresh атомарно обновляет данные на сегодня без перезагрузки |
| AC-16 | Неудачное обновление сохраняет прежние конфигурацию и ленту целиком |
| AC-17 | На старте при ошибке manifest/config доступны ошибка и Retry; при сбое изображения — placeholder |
| AC-18 | Нет собственного backend, БД, Service Worker и офлайн-кеша |
| AC-19 | Проверены актуальность JSON и обновление изображений с новым именем с учётом CDN |
| AC-20 | Без настроек открыт Settings, после Save — лента; повторный запуск — сегодня |
| AC-21 | Карточка содержит изображение, язык, уровень, заголовок уровня и дату |
| AC-22 | Архив в Stories; стрелки пропускают пустые даты, календарь допускает даты с историями выбранных активных языков до сегодня включительно; Back to today допускает пустую ленту |
| AC-23 | Reader показывает description, полные источники с внешними ссылками и доступную атрибуцию |
| AC-24 | One question at a time; result shows score and correct answers; saved completion prevents a second attempt for that language/date/level and replaces Start quiz in Reader |
| AC-25 | Pull to refresh только наверху Stories, с индикатором, недоступен в Reader/Quiz |
| AC-26 | Начальные языки nl/en без предвыбора; минимум один активный обязателен, при выборе уровень A1 |
| AC-27 | Если все выбранные языки отключены, открыт Settings с сохранением прежних предпочтений |
| AC-28 | Языки и карточки сортируются по названию, изменение уровня действует и в архиве |
- The result screen has only Back to stories; no Try again or direct result-to-quiz restart.
| AC-30 | UI английский; тема следует правилам Telegram/auto/light/dark без пользовательского переключателя |
| AC-31 | Config проверяется по разделу 7; все уровни и варианты шрифта постоянны, hideFutureStories отсутствует |
| AC-32 | Флаги скрывают соответствующие элементы, обслуживание блокирует остальные экраны и показывает сообщение с Retry |
| AC-33 | Атрибуция независима от sources, выбранный размер действует при отключённом управлении шрифтом |
| AC-34 | Неизвестные схемы отклоняются; известные старые настройки мигрируются, неизвестные и повреждённые не перезаписываются без явного сброса |
| AC-35 | Ошибки отдельной истории допускают остальные при обычной загрузке; ошибки хранилища имеют Retry без ложного успеха и fallback |
| AC-36 | Config/manifest/story используют no-store; истории кешируются в памяти сессии и заново загружаются при обновлении |
| AC-37 | Публикация валидирует отключённые языки, manifest содержит только активные |
| AC-38 | Лента, Settings и Reader соответствуют актуальному набору SVG по композиции, иерархии, изображениям, метаданным и акцентам; атрибуция сохранена |
| AC-39 | Нижняя Stories/Settings закреплена, активный раздел различим, safe areas и резерв места исключают перекрытие контента |
| AC-40 | Мобильный и широкий web адаптивны; Telegram chrome не имитируется; контекст Telegram имеет приоритет темы и безопасные отступы |
| AC-41 | Settings/Reader/состояния согласованы визуально, доступны клавиатуре и читаемы в светлом/тёмном оформлении |

## 13. Статус согласования и технические проверки

Все вопросы Q-01–Q-14 закрыты решениями пользователя и отражены выше. Уточнение Q-07 заменяет предложение ограничивать availableLevels из Q-05: все пять уровней обязательны, удаления и автоматической замены уровня из-за административного ограничения нет.

Остаются технические проверки, а не несогласованные пользовательские сценарии:

- **T-01 — выполнена для записанных корпусов, 8 декабря 2026.** [Исторический отчёт итерации 12](docs/SKILL_COMPATIBILITY.md) относится к пяти nl-выпускам и прежней схеме; машинный JSON-снимок больше не хранится. Позднее проверены шесть nl/en-выпусков; действующий Skill уже использует ISO 639-1, прежнее различие BCP 47 устранено. Оставшиеся различия и ограничения записаны в [Content Repository](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/blob/main/docs/CONTENT_COMPATIBILITY.md). Историческая достоверность и права заново не подтверждались; проверка конкретного корпуса не гарантирует совместимость будущих файлов. Контент опубликован и проверен в [итерации 13](docs/CONTENT_PUBLICATION.md). Публикация frontend и физический Telegram — отдельные проверки. Сокращённые примеры с пустыми quiz невалидны.
- **T-02 — выполнена для записанных проверок, 8–9 декабря 2026.** Node.js 26.14.0/npm 11.21.3 проверены локально; workflow использует Node.js 24.15.0. Публичный Content Repository — `voylenkong/de-geschiedenis-van-de-dag-content`, Pages — `https://voylenkong.github.io/de-geschiedenis-van-de-dag-content/`. Frontend опубликован по адресу `https://voylenkong.github.io/de-geschiedenis-van-de-dag-fe/`; пути ресурсов, HTTPS и публичный браузерный сценарий проверены в [итерации 14](docs/FRONTEND_PUBLICATION.md).
- **T-03 — выполнена для записанных публикаций, 8–9 декабря 2026.** Точные артефакты сверены с Pages по HTTPS/MIME/CORS и SHA-256; настоящий HTTP-клиент использует no-store для JSON. Проверены изменения каталога, новое имя изображения, отказ невалидного отключённого языка и восстановление. Pages отдаёт max-age=600; зафиксированные наблюдения одного edge не гарантируют мгновенное глобальное обновление. Доказательства контентной части: [отчёт](docs/CONTENT_PUBLICATION.md). В итерации 14 все четыре публичных файла frontend совпали с точным артефактом CI по SHA-256 и MIME; проверены HTTPS-пути и refresh с опубликованным контентом без пересборки. [Результаты frontend](docs/FRONTEND_PUBLICATION.md).
- **T-04 — частично проверена, 9 декабря 2026.** В [итерации 15](docs/TELEGRAM_INTEGRATION.md) пользователь подтвердил на iOS запуск Mini App, сохранение настроек, смену темы, сброс сессионного контекста и ошибку Save/успешный Retry после восстановления сети. Reset повреждённых данных и отсутствие fallback проверены SDK-тестами. Нативные жесты, конфликт со сворачиванием, точные версии клиентов и матрица iOS/Android остаются итерации 16; один клиент не подтверждает остальные.

Повторное получение всей ранней переписки не является общим блокирующим условием. Проверки не требуют придумывать новые пользовательские функции.

## 14. Ограничения объёма

В MVP не входят собственный backend, база данных, административная панель, офлайн-кеш, фоновый polling, Service Worker, баннер новой версии и бот как основной интерфейс. Общие уведомления канала отложены. Date, screen and open story are not persisted; completed quiz scores are stored separately.

Отменённые подходы: истории внутри frontend через import.meta.glob, пересборка Vue при каждой истории, обнаружение каталогов через GitHub REST API, ручные списки дат и языков, refresh через window.location.reload(). Используются отдельный Content Repository, HTTP, генерируемый manifest и обновление состояния.

Технические проверки и предложенная организация кода не расширяют согласованный объём продукта.

### Settings cancellation (10 December 2026)

When saved preferences include at least one currently active language, Settings
shows Cancel below Save. Cancel discards unsaved language and level changes,
clears any failed-save error, and returns to Stories without writing preferences.
The current archive date is preserved using the existing date reconciliation rules.
Leaving Settings through the Stories tab has the same discard behaviour. Cancel
is unavailable while saving and hidden during first-time setup or when all saved
languages are unavailable; these cases still require a valid selection and Save.
The updated `docs/design/reference/screens/01-language-settings.svg` illustrates
editing existing preferences, not initial preselection.

### Reader metadata and text-size placement (10 December 2026)

Reader shows language name, selected level and formatted date together in one
metadata line, separated by middle dots (for example, Nederlands · A1 ·
4 December 2026). All three use the same accent colour, font size and font weight.
The full-width title follows, then the image. Back to stories stays in the top
toolbar, with A-minus/A-plus controls aligned right beside it.
The size controls use muted text and a subtle centre divider, without an outer
border, filled background, dropdown or visible Text size label. A-minus decreases
one step (Large to Medium to Small); A-plus increases one step (Small to Medium to
Large). Use accessible labels Decrease text size and Increase text size, grouped
as Text size. Disable the relevant button at each limit and both while saving.
Each has a minimum 44px touch target and keyboard focus styling. Controls may wrap
below Back on narrow screens and obey the font-size
feature flag. Saving feedback, a failed-save message and Retry appear below the
title. Configurable sizes and preference persistence are unchanged; a failed write
retains the selected size for Retry. The updated 03-story-reader.svg illustrates
this arrangement. Attribution stays beside the image.

Reader's Back to stories label uses the same typography and colour as the Settings
and Stories screen headings: 23px, weight 700, line height 1.3, normal theme heading
colour (not the accent colour). It remains a back-navigation button.

### Quiz header and actions (10 December 2026)

The Story exit label matches Settings/Stories headings and Reader Back: 23px,
weight 700, line height 1.3, normal theme heading colour. The bottom Back button
is removed; Next spans the action row. The Story header action still requests
confirmation before abandoning an unfinished quiz. Question progress, answer
selection, result feedback and archive context are unchanged.

### Quiz result actions (10 December 2026)

Quiz result uses the shared screen heading style: 23px, weight 700, line height
1.3 and normal theme heading colour. Keep score and correct-answer feedback.
Remove Try again and its result-to-quiz restart action; Back to stories is the
only result action and preserves the originating archive date. Reader allows a new attempt only for a language/date/level without a completed result.

### Persistent single-attempt quizzes (10 December 2026)

One completed attempt is allowed per language code, story date and level. Finishing
the third question computes the score and writes a separate schemaVersion 1 record
with integer score 0..3, keyed as history-quiz-<language>-<date>-<level>. Only score
is persisted; unfinished answers and result-detail presentation remain session data.
CloudStorage is used inside Telegram, localStorage outside it, without fallback.
Read the result on opening Reader; while loading or on read/validation failure,
Start is unavailable. Retry re-reads without overwriting corrupt/unknown records.
If a result exists, show Quiz completed and Your result: N / 3 instead of Start.
This applies after app relaunch too. Changing the level, language or date uses a
different key; changing content under the same key does not reset completion.
An unfinished exit still confirms and resets the attempt without storing a result.
On completion, show saving status. On failure retain score/answers and offer Retry
saving; disable return navigation until persistence succeeds. Never claim a failed
write succeeded. Existing scores are not overwritten on an ordinary repeated write.
Preference Reset does not delete quiz scores. No result-retention eviction is added.
Storage read, quota or write failures remain explicit; no silent clearing occurs.

This is a client storage guarantee, not server-enforced identity or cross-session
locking: clearing storage, another browser or concurrent sessions can bypass it.
Closing before a failed save is retried can lose that unsaved result. Strict
per-person enforcement and durable unsaved-attempt recovery remain outside scope.

### Reader image-credit disclosure (10 December 2026)

Reader image credits initially show at most two lines, with the overflowing end
clipped. When the credit exceeds two lines, clicking its text or Read full credit
expands the complete attribution; Show less collapses it. Disclosure uses native
keyboard-accessible buttons with expanded-state semantics. If a URL is supplied,
a separate Source link stays directly available while collapsed; expanded text
retains its original external link. Credits without URLs can expand too. Short
credits have no disclosure control. Recalculate for width/content changes and
reset expansion for a new image or credit. Image errors and sources=false never
remove attribution. Feed-card credits retain their existing presentation.
