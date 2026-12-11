# History of the Day — Frontend

A Vue application for reading daily historical stories in selected languages and at individual language levels. It runs in a web browser and as a Telegram Mini App. Stories and administrative configuration are served by a separate Content Repository over HTTP.

## Project status

Published application: [History of the Day](https://voylenkong.github.io/de-geschiedenis-van-de-dag-fe/).

Iteration 14 web publication and public browser acceptance completed on 9 December 2026. See the [publication guide and evidence](docs/FRONTEND_PUBLICATION.md).

The local web MVP implements:

- Settings with user-selected languages, a separate A0–B2 level for each language, and preference storage with explicit error recovery.
- Today's Stories feed and an archive with arrows, a date picker and Back to today.
- Reader with level-specific content, adjustable text size, description, sources and image attribution.
- A three-question Quiz and result screen, exit confirmation, one completed attempt per language/date/level, saved scores and preservation of the originating archive date.
- Atomic refresh of configuration, manifest and feed, retaining the previous snapshot on failure.
- Feature flags, maintenance mode with Retry, local-day rollover and resume handling without interrupting Reader or Quiz.
- Light/dark browser themes and Telegram appearance/safe-area adaptation, checked with SDK mocks.

Frontend and content are published independently through GitHub Actions and Pages. The frontend workflow builds and validates master, then deploys only its verified dist artifact through the frontend-pages environment. Iteration 15 implements CloudStorage inside Telegram and localStorage outside it, without automatic fallback. SDK tests cover launch, storage failures and theme updates. The user confirmed Main Mini App launch, persistence, theme changes and offline Save/Retry on iOS; native scenarios were subsequently checked within the agreed limits in iteration 16. See [Telegram setup and checks](docs/TELEGRAM_INTEGRATION.md).

Iteration 16 completed on 11 December 2026 within user-approved limits. The user
confirmed iPhone/iPad gestures, Reader resume, quiz completion/relaunch/level
isolation, exit/restart, credit/source links, theme/rotation and offline Retry
scenarios. See the [acceptance matrix](docs/TELEGRAM_ACCEPTANCE.md) for evidence.
Exact client versions, Android and a real midnight crossing remain unverified;
this is not full cross-platform acceptance.

See the [documentation index](docs/README.md), [product requirements](REQUIREMENTS.md), [agent instructions](AGENTS.md) and [implementation plan](IMPLEMENTATION_PLAN.md). The plan is tracked with the project and records iteration status and acceptance evidence.

## Prerequisites

Use npm and the existing package-lock.json. The Node.js requirement in package.json is:

```text
^22.22.2 || ^24.15.0 || >=26.0.0
```

Recorded local checks used Node.js 26.14.0 and npm 11.21.3 on Windows/PowerShell. Activate a compatible Node.js version in your terminal and check:

```powershell
node --version
npm.cmd --version
```

The examples use `npm.cmd` to avoid PowerShell restrictions on npm.ps1. On other shells, use `npm`.

For a new clone or dependency restoration, run from the frontend root:

```powershell
npm.cmd ci
```

An existing working dependency installation does not need to be reinstalled for every task.

## Content connection

The frontend does not contain a stories directory and does not discover content through GitHub REST APIs. It reads a generated manifest and fetches only the stories needed for the selected languages and date.

Create `.env.local` in the frontend root using the tracked [.env.example](.env.example) template. Choose a local content server or the published content URL.

### Local content server

```dotenv
VITE_CONTENT_BASE_URL=http://127.0.0.1:8080
```

A separate HTTP server is required for local content; Vite serves only the frontend. The following commands assume the Content Repository is cloned alongside this repository under `de-geschiedenis-van-de-dag-content`. In a separate PowerShell terminal:

```powershell
Set-Location ..\de-geschiedenis-van-de-dag-content
npm.cmd run validate
npm.cmd run build
npm.cmd test
$env:FRONTEND_ORIGIN = 'http://127.0.0.1:5173'
npm.cmd run dev
```

These are Content Repository scripts, not frontend scripts. Consult its [README](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/blob/main/README.md) for its own setup and publication instructions.

The content dev server validates and builds its output before serving `dist/` at `http://127.0.0.1:8080`. It does not watch source changes: rebuild with `npm.cmd run build` in another content-repository terminal after changing content. Use Ctrl+C to stop your server.

Its default allowed frontend origin is `http://127.0.0.1:5173`. If Vite runs on port 5174, set the following **in the content-server terminal before starting it**:

```powershell
$env:FRONTEND_ORIGIN = 'http://127.0.0.1:5174'
npm.cmd run dev
```

Restart your existing content-server process when changing this setting. `localhost`, `127.0.0.1` and different ports are different origins. An HTTP 200 response without a matching Access-Control-Allow-Origin header is still blocked by the browser. If you change the server's `PORT`, also update VITE_CONTENT_BASE_URL.

### Published content

To use the independently published content instead of a local content server:

```dotenv
VITE_CONTENT_BASE_URL=https://voylenkong.github.io/de-geschiedenis-van-de-dag-content/
```

Publication and HTTP acceptance were recorded in iteration 13; see the [publication report](docs/CONTENT_PUBLICATION.md). This option does not publish the frontend or complete Telegram integration. Pages/CDN propagation is not guaranteed to be immediate.

### Environment and HTTP contract

Restart Vite after changing `.env.local`. Vite substitutes environment values into a production build; changing VITE_CONTENT_BASE_URL for an existing build requires rebuilding the frontend. Updating stories or administrative configuration at the same content URL does not require rebuilding it.

`.env.example` is intentionally tracked as a public configuration template. `.env.local` is ignored through `*.local`. All VITE variables are public client configuration: never put credentials or tokens in them.

The configured base URL must expose:

```text
<contentBaseUrl>/config/app.json
<contentBaseUrl>/manifest.json
<contentBaseUrl>/stories/<language>/<YYYY-MM-DD>/story.json
<contentBaseUrl>/stories/<language>/<YYYY-MM-DD>/<image>
```

The client validates configuration, manifest and story data at runtime and rejects unsupported schema versions. A missing or invalid base URL produces an error; no fictional configuration or fallback URL is substituted. For cross-origin access, the content server must allow the actual frontend origin.

## Start the frontend

After configuring the content URL, run from the frontend root:

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open `http://127.0.0.1:5173/`. To use port 5174, change `--port` and configure the local content server's FRONTEND_ORIGIN accordingly. `--strictPort` prevents an unnoticed switch to another port.

Use Ctrl+C to stop your process. If another instance is already running, use its URL or stop your own previous instance rather than terminating an unrelated process.

On first launch, Settings has no preselected languages. Select at least one active language; its initial level is A1. After Save, Stories opens on the current local date. An empty today is valid: use the archive to select an available past edition. The application does not substitute yesterday's stories or show future editions.

## Checks and production preview

For the Pages build, set `PAGES_BASE_PATH` in the build-process environment and
`VITE_CONTENT_BASE_URL` to the published content URL. The workflow derives the base
path from the repository name and reads the content URL from an Actions variable.
See [frontend publication](docs/FRONTEND_PUBLICATION.md) for exact commands, GitHub
setup and acceptance status. Leave PAGES_BASE_PATH unset for ordinary local work.

Commands below are defined in the current package.json:

| Purpose | Command |
| --- | --- |
| Type checking | `npm.cmd run type-check` |
| Production build, including type checking | `npm.cmd run build` |
| Vite build without a separate type check | `npm.cmd run build-only` |
| Unit tests, one run | `npm.cmd run test:unit -- --run` |
| Unit tests in watch mode | `npm.cmd run test:unit` |
| Preview an existing production build | `npm.cmd run preview` |
| Both linters with automatic fixes | `npm.cmd run lint` |
| Rewrite formatting in src/ | `npm.cmd run format` |

A normal verification sequence is:

```powershell
npm.cmd run type-check
npm.cmd run build
npm.cmd run test:unit -- --run
```

Build writes the frontend output to `dist/`. Preview serves that output locally; it does not deploy it or start a content server. The content URL used during the build must remain reachable.

For lint checks without automatic source changes:

```powershell
& .\node_modules\.bin\oxlint.cmd .
& .\node_modules\.bin\eslint.cmd .
```

Both `lint:oxlint` and `lint:eslint` use `--fix`; `lint` runs them together. `format` also rewrites files. Inspect Git status and diff before and after commands that modify files, and preserve existing changes.

Vitest uses jsdom and merges the Vite configuration. TypeScript project references cover application, tooling and test configuration. The `@` alias points to src/. Test coverage includes runtime contracts, request policies, preferences, feed/archive, Reader, Quiz, refresh rollback, flags, maintenance, themes and day rollover. Current test results must come from an actual run; historical counts are retained in acceptance reports rather than presented here as a new verification.

## Optional external-content audit

The external corpus is not bundled into frontend tests. To audit local Skill and Content Repository checkouts, with frontend dependencies installed:

```powershell
node scripts/audit-skill.mjs ..\de-geschiedenis-van-de-dag-skill ..\de-geschiedenis-van-de-dag-content
$env:HISTORY_SKILL_ROOT = (Resolve-Path ..\de-geschiedenis-van-de-dag-skill).Path
try {
    npm.cmd run test:unit -- --run
} finally {
    Remove-Item Env:HISTORY_SKILL_ROOT
}
```

Adjust the paths to existing checkouts. The audit uses a temporary directory and its own temporary HTTP server; it does not modify source stories, configuration or the running content server. Without HISTORY_SKILL_ROOT, the two external-corpus tests are explicitly skipped while ordinary unit tests remain available. A skipped corpus test is not a successful corpus audit.

The [iteration 12 report](docs/SKILL_COMPATIBILITY.md) records five Dutch editions and the contract at that time. The later [Content Repository compatibility report](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/blob/main/docs/CONTENT_COMPATIBILITY.md) records the subsequent nl/en corpus and current contract differences. These checks do not establish historical truth, image rights or compatibility of future files.

## Runtime behaviour and code layout

- `src/types/` defines external contracts and stable level/font choices; `src/utils/` contains runtime validation and local calendar helpers.
- `src/services/` isolates HTTP, content access, preferences, completed quiz results, browser themes and Telegram launch/storage/appearance. It does not select the user's languages or levels.
- `src/composables/` manages shared configuration, preferences, feed personalisation, quiz state, refresh and lifecycle behaviour.
- `src/components/` renders the five main screens and shared controls. Approved references and web/Telegram adaptations are described in the [design guide](docs/design/README.md).

Configuration, manifest and story JSON use request `cache: 'no-store'`; validated stories are cached in session memory. Images use normal HTTP caching, so replacements require a new filename. The client does not preload the archive, maintain an offline cache or poll content in the background.

Ordinary loading isolates individual story failures and offers Retry. Refresh prepares a complete candidate configuration, manifest, feed and cache before applying them together; a required request failure retains the previous snapshot. Missing stories produce an empty state, while image errors use a placeholder. Image attribution remains visible even when historical sources are disabled.

Browser preferences are stored under `history-of-the-day.preferences`; Telegram CloudStorage uses `history-of-the-day-preferences`, because cloud keys do not allow dots. The storage system is selected once and never changed on failure. Languages, per-language levels and font choice are persisted as preferences. Completed quiz scores are stored separately per language/date/level, using schema version 1 records under `history-quiz-<language>-<date>-<level>` in the same selected storage system. Reader reads that key before permitting a quiz; saved scores replace Start quiz. Unfinished attempts remain in memory and can be restarted. Dates, active screens and open stories are not restored. Quiz read errors block Start and offer Retry; result write errors retain answers and offer Retry saving before returning to Stories. Unknown/corrupt quiz records are preserved and block a new attempt; preference Reset does not delete results. Storage failures offer explicit recovery; corrupt or unsupported saved preferences require Reset settings rather than silent replacement.

Quiz completion is remembered while the selected browser or Telegram storage retains
the record. This client-only application cannot enforce a per-person limit after
storage clearing or across concurrent sessions. A forced close before a failed
result write is retried can lose that unsaved result. Storage quota failures are
reported; results are not silently evicted or moved to another storage backend.

Archive dates survive navigation through Reader and Quiz. Local-day rollover and resume update a today context while retaining an archive context and avoiding interruptions to Reader, Quiz or Result. Feature flags and maintenance changes apply at startup or a successful data refresh, not through forced updates while reading.

## Acceptance evidence and remaining integration

- [Project consistency review](docs/PROJECT_REVIEW.md): the 9 December local audit and 11 December follow-up, including test discovery, the tracked English implementation plan and consistency checks.
- [Frontend publication](docs/FRONTEND_PUBLICATION.md): iteration 14 workflow, Pages build settings and deployment acceptance status.
- [Telegram integration](docs/TELEGRAM_INTEGRATION.md): iteration 15 implementation, BotFather setup and user-confirmed iOS acceptance.
- [Telegram acceptance](docs/TELEGRAM_ACCEPTANCE.md): iteration 16 user-reported iPhone/iPad gestures and current flows, accepted within the documented limits.
- [Local MVP acceptance](docs/LOCAL_MVP_ACCEPTANCE.md): historical iteration 11 checks with synthetic content, including browser flows and controlled lifecycle/error scenarios.
- [Skill compatibility](docs/SKILL_COMPATIBILITY.md): historical iteration 12 evidence; later corpus checks are linked separately.
- [Content publication](docs/CONTENT_PUBLICATION.md): iteration 13 Actions/Pages acceptance, rejected invalid publication, catalogue changes, restoration and CDN limitations.

T-01 is complete for the recorded corpora, not all future content. Content portions of T-02/T-03 are complete for their documented snapshots. Iteration 14 established the frontend public URL and verified its artifact bytes, paths and browser flows. Iteration 15 added user-confirmed Telegram/CloudStorage checks on iOS. Iteration 16 added user-reported iPhone/iPad gesture and current-flow checks. T-04 is accepted within those agreed limits and remains partial for the broader client matrix: exact device/OS/Telegram versions, Android and a real midnight crossing remain unverified. Neither SDK mocks nor one reported client establish all-platform acceptance.

## Git hooks and commits

Before every Git commit, read and apply [pre-commit-secret-check](.agents/skills/pre-commit-secret-check/SKILL.md), then run from the repository root:

```powershell
bash scripts/check-staged-secrets.sh
```

Proceed only if the check succeeds. Never bypass a failed check.

For each new clone, enable the tracked pre-commit hook:

```powershell
git config --local core.hooksPath .githooks
```

Inspect and preserve any existing hook configuration and checks when integrating it. Bash is required to run the scanner. Commits, pushes and publication are performed only when requested.

## Dependency maintenance

[Dependabot](.github/dependabot.yml) checks npm and GitHub Actions every Monday at
09:00 Europe/Amsterdam. npm runtime and development minor/patch updates are grouped
separately; Actions minor/patch updates form another group. Major updates remain
individual PRs. Ordinary version updates are limited to two npm PRs and one Actions
PR at a time. GitHub applies a separate limit to security-update PRs.

Dependabot alerts and automated security fixes are enabled in repository settings.
Security fixes are handled separately from the weekly version-update groups.
Automerge is disabled: review and merge updates manually after the existing PR
checks pass. PR checks do not deploy; merging into master triggers the normal
frontend publication workflow.
