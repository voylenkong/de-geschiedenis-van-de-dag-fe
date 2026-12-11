# Implementation plan — History of the Day

Updated: 11 December 2026.

## Purpose and status

This tracked project document defines small implementation iterations based on
[REQUIREMENTS.md](REQUIREMENTS.md) and [AGENTS.md](AGENTS.md). It does not introduce
product decisions. Q-01–Q-14 are agreed; technical checks T-01–T-04 have the
specific evidence and limitations recorded in the [documentation index](docs/README.md).

Iterations 01–11, including 06a, completed the local MVP. Iterations 12–15 completed
the recorded content-contract, independent publication and Telegram integration
checks. Iteration 16 is complete within user-approved limits: user-reported
iPhone/iPad acceptance, without exact client versions, Android or a real midnight
crossing. T-04 remains partial for the broader client matrix.

Checked items record completed work within the stated evidence scope, not a new
verification of every platform. Historical reports preserve their original dates,
test counts and datasets. The checklists below reflect subsequent approved product
changes, including saved quiz results and the two-click feed image-credit interaction.

One iteration is one bounded task. Preserve user changes, inspect the actual
runtime and scripts, and record relevant checks and limitations. Content tooling
and stories belong to the separate Content Repository, never inside the frontend.
An iteration does not authorize a commit, push or publication by itself.

## Stage A. Local MVP

### Iteration 01. Environment and local startup

**Scope:** frontend. **Dependencies:** none. **Status:** complete, 7 December 2026.

- [x] Inspect Git, Node.js/npm, package engines and TypeScript/Vite/Vitest configuration without unnecessary dependency updates.
- [x] Verify local Vite HTTP responses, type checking, production build and existing unit tests.
- [x] Document real commands, `VITE_CONTENT_BASE_URL` and the separate content HTTP server.
- [x] Keep the frontend free of bundled stories, backend, Router and Pinia.

Initial evidence: Node.js 26.14.0 / npm 11.21.3; build, linters and the original
single unit test passed. The existing Vite server returned HTTP 200 for the page
and modules. The initial browser launcher failed to find Node.js, so HTTP checks
were not described as visual acceptance. Later visual evidence is recorded separately.

**Requirements:** sections 3 and 11; AC-18; local T-02.

### Iteration 02. Separate content, validation and local HTTP

**Scope:** Content Repository. **Dependencies:** 01 and a separate workspace. **Status:** complete.

- [x] Prepare configuration, nl/en metadata and explicitly synthetic stories with all levels, complete quizzes and separate images.
- [x] Cover gaps, missing-language editions, future dates and dates without stories.
- [x] Validate configuration and every source story, including disabled languages; generate the entire manifest with standard Node.js tools.
- [x] Reflect additions, deletions and disabled languages without a manually maintained manifest.
- [x] Reject invalid dates, paths, images, sources, levels and quizzes without replacing the previous valid output.
- [x] Serve JSON/images over separate HTTP and check CORS for the actual frontend origin.

Synthetic fixtures did not establish Skill compatibility; real-corpus verification
belongs to iteration 12. Publication rollback belongs to iteration 13.

**Requirements:** AC-10–AC-12, AC-37; local T-03 and preparation for T-01.

### Iteration 03. Client contracts, runtime validation and HTTP

**Scope:** frontend. **Dependencies:** 01–02. **Status:** complete.

- [x] Define versioned configuration, manifest, story and preference contracts and validate external data before use.
- [x] Reject unsupported versions, missing levels, invalid font/configuration ranges, dates, source URLs and quiz structures.
- [x] Implement Fetch timeouts/retries, JSON `no-store`, resource URL resolution and session story caching.
- [x] Bootstrap configuration with 10000 ms and two retries, then use validated configuration values.
- [x] Provide shared configuration access and startup loading/error/Retry states without fictitious defaults or archive preloading.

**Checks:** validator, date and controlled HTTP/timer tests.
**Requirements:** AC-04, AC-12, AC-13, AC-17, AC-31, AC-34, AC-36.

### Iteration 04. Settings and localStorage

**Scope:** frontend. **Dependencies:** 03. **Status:** complete.

- [x] Use shared preference state and an isolated localStorage service outside Telegram.
- [x] Show alphabetically sorted languages without initial selection; require at least one active language and assign A1 on first selection.
- [x] Offer all five levels A0–B2 independently for each language.
- [x] Preserve disabled-language preferences; open Settings when no saved selection remains active.
- [x] Retain edits on write failure, offer Retry, and require explicit Reset for corrupt or unknown preference data.
- [x] Save before opening Stories; relaunch on today without restoring navigation or unfinished attempts.

Later approved addition: Cancel or the Stories tab discards unsaved edits and
failed-save feedback, preserving the saved archive context. Cancel is hidden during
mandatory setup and disabled while saving. Completed quiz scores are stored separately.

**Requirements:** AC-06, AC-07, AC-20, AC-26–AC-28, AC-34, AC-35.

### Iteration 05. Today's feed

**Scope:** frontend. **Dependencies:** 03–04. **Status:** complete.

- [x] Load only the chosen active languages for local today, sorted by language name and personalised by level.
- [x] Show image, language, level, level title and the enabled quiz indicator on each card; use the shared feed date, without duplicate card dates.
- [x] Hide future editions and show today's empty state without substituting yesterday.
- [x] Distinguish a missing manifest entry from a failed story request; retain other cards and offer individual Retry.
- [x] Show image placeholders while preserving attribution.

**Checks:** personalisation, local/UTC date boundaries, partial failures and empty states.
**Requirements:** AC-03–AC-05, AC-08, AC-17, AC-20, AC-21, AC-28, AC-35.

### Iteration 06. Reader, font size and web theme

**Scope:** frontend. **Dependencies:** 05. **Status:** complete.

- [x] Render the chosen level's title, text, moral, image, metadata, About this story and expandable historical sources.
- [x] Preserve optional legacy image credits and supplied links even when historical sources are disabled.
- [x] Persist small/medium/large font choice and apply configured sizes.
- [x] Support configured auto/light/dark outside Telegram, without a user theme switch or Reader refresh.

Current approved layout: Back and A−/A+ share the top toolbar; language, level and
date share one accent metadata line above the full-width title. Reader attribution
is always displayed in full. Only feed credits collapse.

**Requirements:** AC-06, AC-23, AC-25, AC-30, AC-33.

## Stage B. Complete local features

### Iteration 06a. Approved SVG design for web and Telegram

**Scope:** frontend. **Dependencies:** 06; completed before 07. **Status:** complete.

- [x] Store approved SVG references and connect them to the requirements and [design guide](docs/design/README.md).
- [x] Apply shared typography, surfaces, wide card images, Settings levels and Reader panels.
- [x] Add fixed Stories/Settings navigation, bounded desktop width, safe-area spacing and accessible controls.
- [x] Check mobile/wide layouts, light/dark themes, errors and keyboard focus.
- [x] Adapt Telegram theme and safe areas through the service, with cleanup verified using SDK mocks.

The application uses Telegram's own chrome. SDK checks at this stage did not establish
physical Telegram acceptance; native evidence is in iterations 15–16.

**Requirements:** AC-38–AC-41 and regression checks for the reading/settings flows.

### Iteration 07. Archive in Stories

**Scope:** frontend. **Dependencies:** 06a. **Status:** complete.

- [x] Derive available dates from the manifest for selected active languages; skip empty dates with previous/next arrows.
- [x] Use the date text/calendar icon as one picker trigger, with a month/year picker and no extra month arrows.
- [x] Allow only available dates up to today; impose no archive-depth limit.
- [x] Make Back to today work even when today is empty.
- [x] Preserve archive context through Reader, Settings Cancel and Quiz; apply level changes to archived content.

**Requirements:** AC-04, AC-08, AC-22, AC-28.

### Iteration 08. Quiz and completed results

**Scope:** frontend. **Dependencies:** 06–07. **Status:** complete; later approved persistence/layout changes included.

- [x] Show three questions one at a time, four options, progress and Next disabled until an answer is selected.
- [x] Allow answer changes before Next, reveal correctness only on Result, and provide no previous-question Back button.
- [x] Confirm exit through Story; cancellation preserves the attempt, confirmed unfinished exit resets it and permits a fresh start.
- [x] Permit one completed attempt per language/date/level; store only the completed score separately from preferences.
- [x] Check stored results before enabling Start quiz; block on read/validation failure with Retry and show saved scores, including zero, instead of Start.
- [x] Preserve answers/score on save failure and offer Retry saving; disable Back to stories until saved.
- [x] Show score and full correct answers without Try again or Result saved text; return to the originating feed date.

CloudStorage is used inside Telegram and localStorage outside it, without fallback.
Unfinished attempts are not persisted. This is client-storage completion tracking,
not server-enforced identity or cross-session locking. See the requirements for
storage-clearing, concurrency and forced-close limitations.

**Requirements:** AC-09, AC-24, AC-25, AC-29 and current quiz persistence requirements.

### Iteration 09. Atomic refresh

**Scope:** frontend. **Dependencies:** 07–08. **Status:** complete.

- [x] Prepare and validate configuration, manifest and required stories before replacing active state and cache.
- [x] Refresh only at the top of Stories; show progress and return to local today after success.
- [x] Keep the previous configuration, feed, date and cache on any required failure; offer Retry above cards.
- [x] Provide the same operation through the secondary button below the feed.
- [x] Prevent refresh in Reader/Quiz/Result and guard against duplicate, stale and cancelled responses.
- [x] Use no reload, polling, Service Worker or update banner; missing editions and image placeholders follow their separate policies.

**Checks:** controlled partial failures, cache replacement, gesture guards and web touch scenarios.
**Requirements:** AC-14–AC-16, AC-25, AC-36; native gesture evidence in iteration 16.

### Iteration 10. Feature flags and maintenance

**Scope:** frontend. **Dependencies:** 09. **Status:** complete.

- [x] Apply archive, quiz, refresh, sources and font-control flags to implemented features.
- [x] Return to today when archive is disabled; preserve saved font size and image attribution independently of their controls/historical sources.
- [x] Block normal screens during maintenance and show the plain-text message with Retry.
- [x] Apply configuration at startup and successful atomic refresh without interrupting Reader or Quiz.
- [x] Preserve the previous usable state when updated configuration cannot be accepted.

**Requirements:** AC-14, AC-31–AC-33.

### Iteration 11. Day rollover and local MVP acceptance

**Scope:** frontend and local HTTP content. **Dependencies:** 10. **Status:** complete, 8 December 2026.

- [x] Handle local midnight and resume without UTC date shifts or background content polling.
- [x] Update a today feed while preserving archive dates and uninterrupted Reader/Quiz/Result context.
- [x] Keep the previous feed and Retry after lifecycle-load failure.
- [x] Exercise Settings → Stories → Reader → Quiz → Result, archive, refresh, flags, errors and relaunch locally.
- [x] Record integration limitations separately from local acceptance.

Evidence: [local MVP acceptance](docs/LOCAL_MVP_ACCEPTANCE.md). At that snapshot,
273 tests passed; type checking, build and read-only linters passed. Controlled
browser time/resume checks are distinct from a real midnight in physical Telegram.

**Requirements:** AC-08, AC-18 and combined local acceptance.

## Stage C. Independent publication and Telegram

### Iteration 12. Real Skill contract and content compatibility

**Scope:** Content Repository and opt-in frontend corpus checks. **Dependencies:** 02–03 and real source materials. **Status:** complete, 8 December 2026.

- [x] Compare the original Skill contract with runtime/content validators without changing its contract.
- [x] Audit five real Dutch editions for 4–8 December, including 25 levels, 75 questions and five decoded WebP images.
- [x] Preserve source JSON/images byte-for-byte and check Reader attribution across all levels.
- [x] Provide reproducible opt-in auditing without bundling the external stories into the frontend.
- [x] Document compatibility differences and separate structural checks from historical accuracy/image-rights responsibilities.

Evidence: [historical Skill compatibility](docs/SKILL_COMPATIBILITY.md).
The obsolete machine-readable audit snapshot was later removed; the report and
reproducible audit remain. Historical counts do not certify every future edition.

**Requirements:** AC-09, AC-12, AC-13, AC-23; T-01.

### Iteration 13. Independent content publication

**Scope:** Content Repository, GitHub Actions/Pages. **Dependencies:** 11–12 and authorised repository access. **Status:** complete, 8 December 2026.

- [x] Publish one validated snapshot through validate → test → build → artifact → deployment; PRs validate without deployment.
- [x] Verify public HTTPS, MIME types, CORS and byte equality against deployment artifacts.
- [x] Exercise temporary story removal/restoration, language rename/disable and an empty language without rebuilding frontend.
- [x] Reject an invalid disabled-language story and verify that the previous publication remains byte-for-byte intact.
- [x] Verify image replacement through a new filename; restore the normal catalogue after acceptance.

Evidence: [content publication](docs/CONTENT_PUBLICATION.md) and the separate
[content Pages acceptance](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/blob/main/docs/PAGES_ACCEPTANCE.md).
The historical snapshot contained six stories and 14 public files. Observed CDN
behaviour does not guarantee immediate global consistency.

**Requirements:** AC-01, AC-02, AC-10–AC-12, AC-19, AC-37; content T-02/T-03.

### Iteration 14. Frontend GitHub Pages publication

**Scope:** frontend, GitHub Actions/Pages. **Dependencies:** 13. **Status:** complete, 9 December 2026.

- [x] Configure the Vite base path and public content base URL independently of business logic.
- [x] Publish frontend assets with correct HTTPS paths and verify artifact byte equality.
- [x] Exercise public Settings, reading, archive, Quiz, refresh and browser localStorage.
- [x] Check light/dark layouts at 320/390/1440 px without overflow or console errors.
- [x] Verify runtime content/configuration replacement without a frontend rebuild, using controlled browser responses rather than claiming a new content deployment.

Evidence: [frontend publication](docs/FRONTEND_PUBLICATION.md).
[Public application](https://voylenkong.github.io/de-geschiedenis-van-de-dag-fe/).
Historical CI passed 273 tests, with two external-corpus tests explicitly skipped.

**Requirements:** AC-01, AC-14, AC-18, AC-19; frontend URL portion of T-02.

### Iteration 15. Telegram launch, CloudStorage and theme

**Scope:** frontend and Telegram Mini App configuration. **Dependencies:** 14. **Status:** complete, 9 December 2026.

- [x] Configure `@fiveminutestories_bot` Main Mini App and initialise through the isolated Telegram service with Retry.
- [x] Select CloudStorage inside Telegram and localStorage outside it, without automatic fallback.
- [x] Validate storage responses and handle read/write/remove failures, callback timeouts and explicit Reset.
- [x] Give Telegram theme priority and react to theme changes.
- [x] Verify preference persistence, relaunch to today without unfinished navigation/Quiz state, and offline Save/Retry through user-reported iOS checks.

Evidence: [Telegram integration](docs/TELEGRAM_INTEGRATION.md). SDK tests establish
controlled error behaviour; physical checks establish only the user-reported scope.
Later saved quiz results persist separately and are covered by iteration 16.

**Requirements:** AC-06, AC-20, AC-30, AC-34, AC-35; partial T-04.

### Iteration 16. Telegram gestures and final acceptance

**Scope:** published application/content and target Telegram clients. **Dependencies:** 15.
**Status:** complete within user-approved limits, 11 December 2026.

- [x] Record user-reported iPhone/iPad checks: top-of-Stories refresh, ordinary scrolling, native-header minimisation, Reader resume and no Quiz refresh.
- [x] Check unfinished exit/cancel/restart, completed-score persistence across relaunch and independent results for different levels.
- [x] Check feed credit first-click expansion/second-click source navigation, full Reader sources, theme changes and rotation.
- [x] Check offline Settings Save, result Retry saving and atomic refresh recovery without losing existing data.
- [x] Record all AC-01–AC-41 outcomes with evidence scope and unverified remainders.
- [x] Distinguish local/SDK, public HTTP/build and user-reported native evidence in README and the acceptance report.

Evidence: [Telegram acceptance matrix](docs/TELEGRAM_ACCEPTANCE.md).
The recorded local run passed 331 tests; two opt-in external-corpus tests were
skipped. Build/type checks, read-only linters and public asset comparisons passed.
No application defect requiring a code change was found during this iteration.

**Accepted limits:** exact device/OS/Telegram versions were not supplied; Android,
a real midnight crossing and a new desktop browser matrix were not verified.
There was no new external-corpus audit, content/CDN deployment acceptance or
native event/network trace. The user explicitly accepted completion with these
limits. T-04 is partial for the broader matrix; do not describe this as full
cross-platform acceptance.

**Requirements:** AC-01–AC-41; scoped integration acceptance and T-04.

## Verification and maintenance rules

Use scripts actually present in `package.json`; check the actual Node.js/npm
versions against its engines before implementation work. Existing commands are:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local Vite server |
| `npm run type-check` | TypeScript/Vue validation |
| `npm run build` | Type checking and production build |
| `npm run test:unit -- --run` | One unit-test run |
| `npm run preview` | Preview an existing production build |
| `npm run lint` | Oxlint/ESLint with fixes; inspect the diff |
| `npm run format` | Rewrite source formatting; inspect the diff |

Use `npm.cmd` if PowerShell policy blocks npm.ps1. Read-only lint checks can invoke
the installed linters without `--fix`. Content commands belong to that repository's
README. Documentation-only tasks require link/accuracy/Markdown checks rather
than unrelated application tests.

Complete only verified checkboxes. Record date, scope, commands, results, evidence
and remaining limitations when an iteration changes. Keep historical reports as
historical evidence, and link new acceptance separately. Update this tracked plan
when implementing an iteration or incorporating an approved change to its scope.

Before every separately authorised commit, read the
[secret-check skill](.agents/skills/pre-commit-secret-check/SKILL.md) and run
`bash scripts/check-staged-secrets.sh` from the repository root. Proceed only on
success, never bypass failures, and preserve existing hooks when enabling the
tracked hook in a new clone.
