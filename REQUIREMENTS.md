# History of the Day — MVP requirements

Updated: 11 December 2026.

## 1. Document status

This document consolidates the available discussion from “Choosing Node.js for the project” (`6b12ef8a-d6b8-83eb-940c-9681c5049a73`), the supplied `HISTORY_OF_THE_DAY_FULL_SPECIFICATION.md`, and subsequent user decisions on Q-01–Q-14. All 14 questions are agreed; the decisions below supersede preliminary proposals in the source materials. The historical iteration 12 Markdown report remains in [the documentation](docs/README.md); its machine-readable snapshot was removed during documentation cleanup. Subsequent checks of six nl/en editions and content publication are recorded under T-01–T-03. These are product requirements, separate from agent instructions and the implementation plan.

## 2. MVP purpose and scope

History of the Day is a Telegram Mini App for reading daily stories in selected languages and at individual difficulty levels, with an archive and quizzes. Its original name was De geschiedenis van de dag.

- Initial languages are `nl` and `en`; additional languages are added declaratively.
- There is one independent story per language and date; stories in different languages are not translations.
- Every story contains all mandatory levels A0, A1, A2, B1 and B2. All levels remain available and cannot be removed by an administrator.
- Users select at least one language and a separate level for each; the default level is A1.
- The feed contains stories for selected active languages on the active date; startup uses the current local date.
- Reading, images, sources, font-size adjustment, archive navigation and quizzes with results are available.
- The existing authoring Skill prepares content outside the application; the application loads completed data.

The target reading time is 3–5 minutes per level. Prefer unusual and amusing historical subjects connected to the language's culture; Dutch stories focus on the Netherlands and Dutch-speaking Belgium. The moral is humorous and takes a modern perspective.

A Telegram channel is a shared entry point; personalisation belongs to the Mini App. A bot is not the primary interface, and channel-wide notifications are deferred.

## 3. Architecture and responsibilities

There are two independent repositories:

| Repository | Responsibility |
| --- | --- |
| Application Repository | Frontend, Telegram integration, preferences, navigation, content loading and display |
| Content Repository | Stories, images, language metadata, configuration, validation and publication |

The application and content are published independently through GitHub Actions and GitHub Pages. Content and administrative configuration changes require content publication, not a frontend rebuild. The application repository has no story catalogue. Development proceeds from a local MVP with a separate content HTTP server and localStorage to independent Pages publication and Telegram integration. Recorded acceptance for those stages is linked in section 13 and the [implementation plan](IMPLEMENTATION_PLAN.md). Repository names and URLs are deployment configuration, not business-logic constants.

There is no custom backend or database. Content is available over HTTP. `stories/` is the source of truth for languages and stories; the manifest is generated automatically without manually duplicating catalogue data. Structure is validated before publication and at runtime on the client. Administrative settings live in external configuration; new functionality requires code changes. Keep the architecture simple, without unnecessary dependencies or abstractions.

The Skill is responsible for events, text, quizzes, images, accuracy, sources, licensing and delivering files into `stories/`. It changes only `stories/`, not administrative configuration. Content CI/CD validates structure, generates the manifest and publishes data. The frontend validates downloaded data and implements user flows.

## 4. User preferences and flows

### 4.1. Settings and first launch — Q-01, Q-07

Preferences store selected languages, each language's level and the font-size choice. Use CloudStorage inside Telegram and localStorage outside it through a shared service. A CloudStorage failure must not trigger automatic fallback to localStorage.

```json
{
  "schemaVersion": 1,
  "languages": { "nl": "A1", "en": "B2" },
  "fontSize": "medium"
}
```

This is an example of saved preferences, not initial selection. First launch opens Settings with no languages preselected. At least one active language is mandatory; Save is unavailable without one. Selecting a language initially assigns A1, which the user may change. Successful Save opens Stories. Subsequent launches with valid preferences open today's feed.

Administratively disabling a language hides it and its stories but preserves user preferences; re-enabling restores them. If none of the selected languages remain active, open Settings to choose an available language. A new language appears in Settings after refresh and is not selected automatically.

The `small`, `medium` and `large` font choices are permanent and cannot be removed. Initial sizes are 14, 16 and 20 px, with `medium` as default. If an administrator changes their sizes, apply the saved choice to its new size. Levels A0–B2 are also permanent; administrative level removal and replacement of preferences are not supported.

Active date, screen and open story are not restored. Completed quiz scores persist separately; unfinished answers remain session-only.

When saved preferences include at least one currently active language, Settings shows Cancel below Save. Cancel discards unsaved language and level changes, clears any failed-save error, and returns to Stories without writing preferences. Preserve the current archive date using the existing date reconciliation rules. Leaving Settings through the Stories tab has the same discard behaviour. Cancel is unavailable while saving and hidden during first-time setup or when all saved languages are unavailable; these cases still require a valid selection and Save. The [Settings SVG](docs/design/reference/screens/01-language-settings.svg) illustrates editing existing preferences, not initial preselection.

### 4.2. Startup and navigation

At startup, load configuration, the entire manifest and preferences, validate data and determine the local date. Request stories only for the required date and selected active languages; do not preload the archive. Use the user's selected level for each language.

The interface is mobile first. Stories and Settings are the main sections. There are five main screens: Settings, Stories, Story Reader, Quiz and Quiz Result. Navigation is Settings → Save → Stories; Stories ↔ Settings; Stories → Reader → Quiz → Result. Reader and Result can return to Stories; completed results cannot be restarted. Section 4.7 defines the current visual references and adaptation rules and takes precedence over reconstructed text mockups.

### 4.3. Interface language and theme — Q-04

The MVP UI is English regardless of learning languages; `defaultLocale` supports only `en`. A multilingual UI is outside MVP scope.

Inside Telegram, the theme follows Telegram automatically and takes precedence over `appearance.theme`. Outside Telegram, `auto` follows the device's system theme; `light` and `dark` select their respective themes. There is no user theme switch.

### 4.4. Feed and archive — Q-02, Q-06

- Each card contains its image, language, selected level and level-specific title, followed by “3 questions” when Quiz is enabled and a decorative forward arrow. The shared date appears once above the feed, not on each card. Reader retains its date.
- Show only selected active languages. Sort Settings languages and story cards alphabetically by language name.
- Archive is inside Stories: previous/next arrows flank the shared date button. The date text and small calendar icon open the date picker; there is no separate Calendar button. The trigger exposes its current date and expanded state to assistive technology. Archive depth is unrestricted. Inside the calendar, a single month/year picker supports direct month changes; there are no additional previous/next month buttons. The outer date arrows remain.
- The arrows move between dates with at least one story for selected active languages, skipping empty days.
- The date picker permits only those available dates up to and including today.
- Back to today always returns to today, even when it has no stories. Do not substitute yesterday's stories automatically.
- Level changes also apply to archive content.
- Future stories remain hidden until their local date arrives. Administrators cannot disable this rule; `content.hideFutureStories` is excluded from configuration.

Files and manifests may be published in advance. Hiding future dates is a UI restriction, not a confidentiality measure: the files are public.

### 4.5. Reader and attribution - Q-09

Reader displays language, level and date in one metadata line, separated by middle
dots, using identical accent colour, 14px type and weight 600. The full-width
level-specific title follows, then the image, text and moral. Back to stories and
compact A-minus/A-plus controls share the top toolbar. Back matches the Settings
and Stories headings: 23px, weight 700, line height 1.3, normal theme heading colour.

A-minus and A-plus step through the configured Small/Medium/Large choices, with
muted labels, a subtle divider, no outer border or fill, minimum 44px touch targets
and visible keyboard focus. Disable at the corresponding size limit and while
saving. The font-size feature flag hides controls but preserves the saved font.
Font saving feedback and Retry appear below the title. Controls may wrap below
Back on narrow screens. There is no dropdown or visible Text size label.

About this story contains description. About and Sources & credits start collapsed.
Historical sources expand to complete clickable titles and external links.
The sources flag hides historical sources only, never supplied image attribution.

Stories feed image credits initially show at most two lines, with the overflowing
end clipped. The first click on an overflowing credit expands its text without
opening the source or Reader. After expansion, the full credit text is the external
source link when a URL exists; a second click opens it in a new tab. Do not display
separate Source, Read full credit or Show less controls. Without a URL, expanded
text is plain text. Short credits link directly when a URL exists. Expansion uses
a native keyboard-accessible button; after expansion focus moves to the source
link (or plain text container). Recalculate overflow for width/content changes;
reset expansion for a new image or credit. Reader attribution always displays in
full, with its source link, without disclosure. Image errors and sources=false
never remove supplied attribution. Feed credits stay above the full-card Reader
hit area so interacting with them does not open the story.

When Quiz is enabled, Reader first loads the result for this language/date/level.
Show loading status or an error with Retry while unavailable; do not offer Start
until the read succeeds with no completed result. Otherwise replace Start with a
non-interactive Quiz completed / Your result: N / 3 panel. Pull to refresh is not
available in Reader.

### 4.6. Quiz and persistent results - Q-03

Each level has three questions with four options and one correct answer each.
Show one question at a time, its number and progress. Answers may change before
Next; Next is disabled without an answer. Reveal correctness only on Result.
The Story exit label matches the shared 23px bold theme heading style. Next spans
the bottom action row; there is no previous-question Back button. The Story header
action confirms unfinished exit; confirmation clears answers, cancellation keeps them.

Result shows the score out of three, each question, correctness marks and the full
correct answer. Its heading uses the same shared screen-heading style. There is
no Try again or direct result-to-quiz restart. Back to stories is the only normal
result action and retains the originating archive date. During saving, show Saving
your result and disable Back to stories. A failed save keeps the score and answers,
shows the error and Retry saving, and keeps Back to stories disabled. After success,
enable Back to stories without a Result saved message.

One completed attempt is allowed per language code, story date and level. Finishing
the third question computes the score and writes a separate schemaVersion 1 record
with integer score 0..3, keyed as `history-quiz-<language>-<date>-<level>`. Only score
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

### 4.7. Approved visual design — SVG references

The current references are the [design guide and SVG screens](docs/design/README.md) and [design system](docs/design/reference/DESIGN_SYSTEM.md), originally supplied by the user from `C:/Documents/history-of-the-day-design/design`. These are the current visual references; the earlier JPEG reference was removed as obsolete. Mockups are documentation: build the interface with Vue components, not by displaying SVGs in place of it.

- Mobile composition uses a grey background, light surfaces, 23–25px reference headings, 20px spacing and 12px corners. The web palette follows the design system; light primary blue is #176cad for white-text contrast. Dark background is #17212b and surfaces #232e3c. Reader text sizes remain configurable. Screen headings and Reader/Quiz exit labels share 23px, weight 700 and the theme heading colour.
- Settings shows Choose your languages, a surface per language, a checkbox and five A0/A1/A2/B1/B2 buttons. The selected level is distinguishable by colour and radio state. Languages are dynamic and alphabetical, with no first-launch selection and A1 on selection. At least one language is mandatory. Save spans the column and sits at the bottom of the available area; long forms scroll. Cancel follows the rules in section 4.1.
- Stories follows the revised [feed SVG](docs/design/reference/screens/02-stories-feed.svg): compact heading; centred date button between archive arrows; padded cards with wide images around 330:142, “language name · level”, a 19px title, optional quiz count and forward arrow. Cards omit repeated dates, ISO codes and reading-time estimates. Cards open Reader; image attribution uses the feed interaction in section 4.5, with the supplied source link available after expansion.
- A secondary Refresh stories button with an icon follows the last card or the loading, empty or error state in normal scroll flow above the fixed navigation. Disable it while refreshing or otherwise busy; hide it when the refresh feature is disabled. It invokes the same atomic refresh, including return to today from an archive date. Pull to refresh remains available only at the top; its indicator and failed-refresh Retry appear above the cards. The button supports keyboard and desktop users without requiring a touch gesture.
- The Stories / Settings bottom navigation is fixed, labelled and shows the active section. Reserve space and safe-area padding so content and Save remain accessible above it. Reader uses Back to stories without bottom navigation.
- Reader follows section 4.5: matching language/level/date metadata, top-right A-minus/A-plus, a full-width title, full image attribution without clamping, and the saved-score state. Only long feed credits collapse.
- Loading, empty and error states use the shared palette and clear status/Retry controls. Keyboard access, visible focus and minimum 44px touch targets are mandatory, including level choices drawn smaller in SVG examples.
- Wide web layouts use a centred column of at most 640px. Telegram colours and safe areas take precedence inside Telegram; do not imitate its native header. Web retains auto/light/dark without a user theme switch.

The original design was integrated in iterations 06a and 07–10. Later approved updates include Settings Cancel, the simplified feed/calendar, persistent quiz results and expandable feed credits. Current SVG references reflect those updates; illustrative content is not a production fixture or physical Telegram evidence. Taller feed/Reader canvases illustrate scrolling, not fixed application heights.

## 5. Content Repository organisation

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

This is an illustrative repository name and layout, not a hardcoded deployment identity. Language codes follow ISO 639-1 and match their directories. Dates are valid calendar dates in `YYYY-MM-DD` form. All five levels are in one `story.json`. The image is adjacent to JSON; resolve its name from `image`, rather than assuming the illustrative `image.webp`. Generate `manifest.json` during publication; do not maintain it in the source repository.

Adding a directory with `language.json` adds a language to Settings after publication and refresh; `enabled` controls availability. Renaming updates the display name. Story additions/deletions appear in the catalogue after publication and client refresh. The frontend has no fixed supported-language list.

## 6. Data contracts

### 6.1. language.json

```json
{ "code": "nl", "name": "Nederlands", "enabled": true }
```

All fields are required: `code` and `name` are strings; `enabled` is a boolean. The name is in the language itself. Country flags, sorting order and a level list are not part of this contract.

### 6.2. story.json

| Field | Type and purpose |
| --- | --- |
| schemaVersion | Number; contract version, 1 for the MVP |
| language | String; language code |
| date | String in YYYY-MM-DD form |
| title | String; overall title |
| description | String; historical context and image description |
| image | String; image filename |
| imageCredit | Optional object with required text and optional url |
| sources | Nonempty array of `{ "title": string, "url": string }` objects |
| levels | Object containing all A0, A1, A2, B1 and B2 keys |

All fields except `imageCredit` are required.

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

`imageCredit` remains optional for legacy compatibility. For new stories, the Skill supplies it when attribution is required. Its text is required when the object is present; its URL is optional. Compatibility with the original Skill contract is checked separately.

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

The manifest contains the version, generation time and active languages only, with their codes, names and dates. It does not duplicate titles, images, descriptions or levels. Regenerate it entirely from `stories/`, including deletions. Future dates are permitted in the manifest; the client restricts visibility.

### 6.4. Resource URLs

```text
<contentBaseUrl>/config/app.json
<contentBaseUrl>/manifest.json
<contentBaseUrl>/stories/<language>/<date>/story.json
<contentBaseUrl>/stories/<language>/<date>/<image>
```

Set the base URL through `VITE_CONTENT_BASE_URL`; the local HTTP server uses the same contract.

## 7. Administrative configuration — Q-05, Q-07, Q-08

Administrators change `config/app.json` through GitHub with history and rollback. There is no separate administration panel. `language.json` controls language names/availability; files and the manifest determine story availability; users control preferences; the developer environment supplies the connection URL.

### 7.1. app.json schema version 1

All groups and fields shown below are required. These are the agreed initial values.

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

Runtime validation rules:

- `schemaVersion` is integer 1; `app.name` is nonempty; `defaultLocale` is only `en`.
- `availableLevels` contains all five A0–B2 levels without duplicates or omissions; `defaultLevel` is A1. Administrative restrictions on levels are not supported.
- Feature flags and `maintenance.enabled` are booleans.
- Theme is `auto`, `light` or `dark`, with the priorities in section 4.3.
- All three font choices are required. Sizes are numbers within 12–32 px, strictly small < medium < large. `defaultFontSize` is one of those choices, initially medium.
- `requestTimeoutMs` is an integer within 1000–60000, initially 10000. `retryAttempts` is an integer within 0–3, initially 2 retries after the first request.
- Configuration bootstrap before remote settings are available uses fixed 10000 ms and two retries.
- `maintenance.message` is nonempty plain text.
- Reject invalid configuration as a whole.

The `content` group with `hideFutureStories` has been removed: future stories are always hidden. Configuration cannot change question/option counts, scoring, navigation, component structure or supported contract versions.

### 7.2. Loading and applying configuration

Load configuration at startup and feed refresh. Components access it through one shared mechanism without duplicating values. Validate it before publication and on the client. Startup without valid configuration shows an error and Retry. A failed refresh retains the previous valid dataset. Public configuration contains no secrets, tokens or passwords.

Disabling archive hides date controls and returns the feed to today. Other flags hide quiz, historical sources, font controls and refresh controls as appropriate. The refresh flag controls both the gesture and the secondary button. The saved font size still applies, and image attribution remains visible.

Maintenance displays a separate screen with the plain-text message and Retry, blocking normal screens. Apply changes at startup or a successful feed refresh. Do not force configuration updates during Reader or Quiz; those flows remain uninterrupted.

## 8. Validation and publication — Q-14

Validate all stories in `stories/`, including disabled languages, and administrative configuration.

| Object | Validation |
| --- | --- |
| JSON | Valid structure and supported version |
| language.code | Matches its directory |
| Date | Existing calendar date in YYYY-MM-DD form |
| story.language and story.date | Match their directories |
| Image | Referenced file exists |
| Sources | At least one, nonempty title, valid HTTP/HTTPS URLs |
| Levels | All A0–B2 |
| Title, text and moral | Nonempty |
| Level quiz | Exactly three questions |
| Question options | Exactly four |
| correctIndex | Integer 0–3 |
| app.json | Matches section 7 |

Any invalid story or configuration cancels the entire publication; the previous publication remains available. Do not silently skip damaged stories. The client validates structure at runtime; TypeScript models do not replace this. The Skill is responsible for historical accuracy and actual external-source availability, rather than the frontend or CI/CD.

Process: scan `stories/` and `language.json`, determine active languages and dates, validate all data/images, regenerate the manifest completely, and deploy one snapshot only after successful validation. JavaScript and standard Node.js capabilities are sufficient for the generator. The manifest contains only active languages.

The public snapshot contains `config/app.json`, `manifest.json`, story JSON and images. Scripts, workflows, README and `language.json` are not client dependencies and need not be published.

## 9. Loading and refresh — Q-12, Q-13

### 9.1. Caching and atomicity

Fetch configuration, manifest and stories with `cache: 'no-store'`. Load the entire manifest. Reuse validated stories in session memory; fetch them again during refresh. Images use normal HTTP caching. Replacing an image requires publishing a new filename and updating `image`.

Refresh is atomic: load and validate configuration, manifest and required stories before replacing displayed data and the story cache together. Any required request failure retains the entire previous valid dataset with an error and Retry. A story absent from the manifest is not an error. Image failure does not cancel refresh; use a placeholder.

Pull to refresh works only at the top of Stories and shows an indicator. A successful refresh loads configuration, manifest and stories for selected languages, replaces the cache, selects the current local date and updates the feed without reloading the application. The secondary Refresh stories button invokes the same operation as described in section 4.7. Do not use `window.location.reload()`. Reader/Quiz/Result have no refresh controls or update banner. No additional gesture library is currently required.

GitHub Pages uses a CDN; `no-store` does not guarantee immediate publication visibility. Verify caching behaviour during integration. There is no offline cache, Service Worker, background content polling or custom complex caching system.

### 9.2. Day rollover

When a new local day begins, an open today feed switches to that date and loads its stories. Preserve a selected archive date.

Do not interrupt Reader, Quiz or their result context. Returning to the today feed uses the new day; returning to archive retains the archive date. Perform the same checks on resume from minimisation. A load failure retains the previous feed and offers Retry. Checking the local date does not require content polling.

## 10. Errors, versions and migrations — Q-10, Q-11

### 10.1. States and errors

| Situation | Behaviour |
| --- | --- |
| No stories today | Empty state: No stories for today yet |
| One language has no story in the manifest | Show the other stories |
| Manifest/config unavailable or invalid at startup | Error and Retry |
| Refresh failure | Retain the complete previous configuration/feed and offer Retry |
| Image load failure | Placeholder; preserve attribution |
| All selected languages disabled | Settings; retain saved preferences |
| Language re-enabled | Restore previous preferences |
| Language/story added or removed | Apply after publication and successful refresh, subject to future-date rules |

During ordinary loading, a failed or invalid individual `story.json` does not hide other stories: show its error and Retry. Refresh of an existing feed follows section 9's atomicity rule.

Preference read failures show an error and Retry without overwriting data. Corrupt or unknown-version preferences offer explicit Reset settings and are not overwritten before confirmation. Write failures retain the selection on screen and offer another save attempt without claiming success. Inside Telegram, do not fall back automatically to localStorage. Quiz-result read/validation/write errors follow section 4.6; preference Reset must not remove scores.

### 10.2. Schema changes

The MVP supports `schemaVersion: 1`. Configuration, manifest, stories, preferences and quiz-result records have independent versions. Reject unknown external-data versions: show an error and Retry at startup; retain the previous valid data on refresh. Unknown preference versions permit explicit Reset settings. Unknown quiz-result versions block Start with Retry and must not be overwritten.

Compatible additions, such as optional fields an older client can ignore, may retain the version. Changes to required fields, their types or meaning require a new version.

For a breaking change:

1. Define the new contract version.
2. Update the application to support both old and new schemas during transition and map them to a common internal model.
3. Publish the compatible application before publishing new-version content.
4. Coordinate the Content Repository validator and manifest generator for the corresponding contracts before that content publication.

Migrate known older preference versions automatically while preserving choices. Reset is for unknown or corrupt structures and requires explicit user action. Do not invent historical schemas to implement speculative migrations.

## 11. Technologies and proposed frontend organisation

Stack: Vue 3, Composition API, TypeScript, Vite, npm, Fetch API, plain CSS, Telegram WebApp API, Vitest, Oxlint, ESLint and Prettier. Recorded development environment: Windows, PowerShell and IntelliJ IDEA. The local web MVP is implemented; acceptance evidence and integration limits are in [the documentation](docs/README.md). Check the actual environment and implementation before starting a task. Node.js is a development/content-generator tool, not a custom application backend. Supported Node.js versions are defined by package.json engines: `^22.22.2 || ^24.15.0 || >=26.0.0`; recorded local versions are Node.js 26.14.0/npm 11.21.3. Frontend publication was accepted in iteration 14; Telegram integration and user-reported iPhone/iPad acceptance were recorded in iterations 15–16 within the limits of T-04.

The MVP does not use Vue Router, Pinia, Axios, Tailwind CSS, a UI framework or Service Worker. Add dependencies only when necessary.

Proposed responsibilities: Views/Components render UI and handle actions; composables own shared reactive state and application logic; Services handle HTTP, storage, Telegram and configuration; Types describe models; Utils contain small date/validation functions. Services are ordinary TypeScript modules without components or reactive state. Content services load/validate data, construct URLs and handle HTTP errors, but do not select the user's languages or levels. Composable state is shared between consumers rather than recreated on every call.

The five screen roles are settings, stories, story, quiz and quiz-result. Illustrative composables include useContent, usePreferences, useNavigation, useQuiz, usePullToRefresh, useTheme and useConfig; earlier suggestions included types/config.ts and services/config.service.ts. These names, component trees and signatures are proposals, not a requirement to create every file or rename the existing implementation.

## 12. Acceptance criteria

| ID | Verifiable outcome |
| --- | --- |
| AC-01 | Frontend and content publish independently; a new story is available without rebuilding frontend |
| AC-02 | New active languages are discovered through files and the manifest without code changes |
| AC-03 | The feed uses selected languages and an individual level for each |
| AC-04 | Load the entire manifest, but stories only for the required date and selected languages |
| AC-05 | Missing one language's story does not hide others; no stories produces an empty state |
| AC-06 | Languages, levels and font choice are restored from the appropriate storage |
| AC-07 | Disabling/re-enabling a language preserves the previous selection and level |
| AC-08 | Future stories are always hidden; a new day updates the today feed, preserves archive context and does not interrupt Reader/Quiz |
| AC-09 | A story provides the selected level and a quiz with three questions and four options each |
| AC-10 | Additions, changes and deletions appear in a completely regenerated manifest |
| AC-11 | One invalid story in any language, or invalid configuration, blocks publication; the previous publication remains available |
| AC-12 | Validate directories, dates, versions, levels, quizzes, sources and images |
| AC-13 | The client validates external data at runtime |
| AC-14 | Apply configuration and feature flags without rebuilding frontend |
| AC-15 | Pull to refresh atomically loads today's data without reloading the application |
| AC-16 | Failed refresh retains the complete previous configuration and feed |
| AC-17 | Startup manifest/config failures show an error and Retry; image failures use a placeholder |
| AC-18 | No custom backend, database, Service Worker or offline cache |
| AC-19 | Verify JSON freshness and image replacement with a new filename, accounting for CDN behaviour |
| AC-20 | Without preferences, open Settings; successful Save opens the feed; relaunch opens today |
| AC-21 | Cards show image, language, level, level-specific title and optional quiz count; the date appears once above the feed, not per card |
| AC-22 | Archive is inside Stories; arrows skip empty dates; the calendar permits dates with stories for selected active languages up to today; Back to today permits an empty feed |
| AC-23 | Reader shows description, full historical sources with external links and available image attribution |
| AC-24 | One question at a time; Result shows score and correct answers; saved completion prevents a second attempt for that language/date/level and replaces Start quiz in Reader |
| AC-25 | Pull to refresh is available only at the top of Stories, with an indicator, and unavailable in Reader/Quiz |
| AC-26 | Initial languages nl/en have no preselection; at least one active language is mandatory, with A1 assigned on selection |
| AC-27 | If all selected languages are disabled, open Settings while retaining previous preferences |
| AC-28 | Sort languages/cards by language name; level changes apply to archive content too |
| AC-29 | Next requires an answer; no previous-question Back or Try again; correctness is revealed only on Result; confirmed unfinished exit resets answers; only completion consumes the attempt |
| AC-30 | English UI; theme follows Telegram/auto/light/dark rules without a user switch |
| AC-31 | Validate configuration against section 7; all levels/font choices remain permanent; hideFutureStories is absent |
| AC-32 | Flags hide their corresponding controls; maintenance blocks normal screens and shows a message with Retry |
| AC-33 | Attribution is independent of sources; the selected font size applies even with font controls disabled |
| AC-34 | Reject unknown schemas; migrate known older preferences; do not overwrite unknown/corrupt preferences without explicit Reset |
| AC-35 | Individual-story failures allow other stories during ordinary loading; storage failures offer Retry without false success or fallback |
| AC-36 | Config/manifest/story requests use no-store; stories are cached in session memory and fetched again on refresh |
| AC-37 | Publication validates disabled languages; the manifest contains active languages only |
| AC-38 | Feed, Settings and Reader follow the current SVG composition, hierarchy, images, metadata and accents while preserving attribution |
| AC-39 | Fixed Stories/Settings navigation shows the active section; safe areas and reserved spacing prevent content overlap |
| AC-40 | Mobile and wide web layouts adapt; Telegram chrome is not imitated; Telegram theme/safe areas take precedence |
| AC-41 | Settings, Reader and states are visually consistent, keyboard accessible and readable in light/dark themes |

## 13. Agreed decisions and technical checks

All Q-01–Q-14 questions are closed by user decisions reflected above. The Q-07 clarification supersedes Q-05's earlier proposal to restrict availableLevels: all five levels are mandatory, with no removal or automatic preference replacement caused by administrative level restrictions.

The following are technical checks, not unresolved product decisions:

- **T-01 — complete for the recorded corpora, 8 December 2026.** The [historical iteration 12 report](docs/SKILL_COMPATIBILITY.md) covers five nl editions and the earlier schema; its machine-readable JSON snapshot is no longer retained. Six nl/en editions were subsequently checked. The current Skill uses ISO 639-1; the earlier BCP 47 difference was resolved. Remaining differences and limitations are recorded in the [Content Repository](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/blob/main/docs/CONTENT_COMPATIBILITY.md). Historical accuracy and rights were not re-established; checking one corpus does not guarantee future-file compatibility. Content publication was checked in [iteration 13](docs/CONTENT_PUBLICATION.md). Frontend publication and physical Telegram are separate checks. Abbreviated examples with empty quizzes are invalid.
- **T-02 — complete for the recorded checks, 8–9 December 2026.** Node.js 26.14.0/npm 11.21.3 were checked locally; the workflow uses Node.js 24.15.0. The public Content Repository is `voylenkong/de-geschiedenis-van-de-dag-content`, with Pages at `https://voylenkong.github.io/de-geschiedenis-van-de-dag-content/`. Frontend is published at `https://voylenkong.github.io/de-geschiedenis-van-de-dag-fe/`; resource paths, HTTPS and the public browser flow were checked in [iteration 14](docs/FRONTEND_PUBLICATION.md).
- **T-03 — complete for the recorded publications, 8–9 December 2026.** Exact artifacts were compared with Pages using HTTPS/MIME/CORS and SHA-256; the real HTTP client uses no-store for JSON. Checks covered catalogue changes, a new image filename, rejection of an invalid disabled-language story and restoration. Pages returned max-age=600; observations from one edge do not guarantee immediate global updates. Content evidence: [publication report](docs/CONTENT_PUBLICATION.md). In iteration 14, all four public frontend files matched the exact CI artifact by SHA-256 and MIME; HTTPS paths and refresh using published content without a frontend rebuild were checked. See [frontend results](docs/FRONTEND_PUBLICATION.md).
- **T-04 — accepted within agreed limits, 11 December 2026; partial for the full client matrix.** The user confirmed iPhone/iPad gestures, Reader resume, unfinished quiz exit/restart, completed-score relaunch persistence and level isolation, image-credit/source navigation, theme/rotation, offline preferences/result saves and feed refresh Retry. See [iteration 16](docs/TELEGRAM_ACCEPTANCE.md). Exact device/OS/Telegram versions, Android and real midnight are unverified. Earlier iOS launch/preferences checks are retained in [iteration 15](docs/TELEGRAM_INTEGRATION.md). Scope-limited completion was explicitly approved; it is not acceptance of every target client.

Recovering the entire early conversation is not a general blocking prerequisite. Technical checks do not require inventing new user-facing functionality.

## 14. Scope boundaries

The MVP excludes a custom backend, database, administration panel, offline cache, background content polling, Service Worker, update banner and a bot as the primary interface. Channel-wide notifications are deferred. Date, screen and open story are not persisted; completed quiz scores are stored separately.

Rejected approaches: stories bundled inside frontend through `import.meta.glob`, rebuilding Vue for every story, directory discovery through the GitHub REST API, manual date/language lists and refresh through `window.location.reload()`. Use the separate Content Repository, HTTP, generated manifest and state updates.

Technical checks and proposed code organisation do not expand the agreed product scope.
