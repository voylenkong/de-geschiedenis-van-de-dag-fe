# Local MVP acceptance — History of the Day

This is the historical iteration 11 report. Its synthetic dataset, test counts and
open technical checks refer to that snapshot, not the current published content.
[Skill compatibility](SKILL_COMPATIBILITY.md) and [content publication](CONTENT_PUBLICATION.md)
were completed later. See the [documentation index](README.md) for navigation.
The old ISO 639-1/BCP 47 difference was resolved in a subsequent Skill schema.
This report does not establish physical Telegram operation or frontend publication.

Check date: 8 December 2026. Iteration 11 was completed locally. The evidence covers
web/local HTTP, not deployment or operation in a real Telegram client.

## Environment and checks

- Windows / PowerShell, Europe/Amsterdam; Node.js 26.14.0 and npm 11.21.3 matched
  both repositories' engines. Packages were not updated.
- Frontend: http://127.0.0.1:5174/; separate Content Repository:
  http://127.0.0.1:8080/. Content consisted of 6 explicitly marked fictional nl/en
  stories, not verified historical editions.
- Frontend: npm.cmd run test:unit -- --run passed **273 tests in 18 files**;
  npm.cmd run build passed vue-tsc and production build. Oxlint/ESLint from
  node_modules/.bin passed without --fix.
- Content Repository: npm.cmd run validate checked 6 stories / 2 active languages;
  npm.cmd test passed **25 tests**. Test builds used temporary directories; source
  content and the served dist were unchanged.
- Actual config/manifest/story/image requests returned HTTP 200. JSON used no-store,
  SVG used image/svg+xml and HTTP caching, and CORS allowed origin 5174. This was
  not a CDN check.
- git diff --check passed. Existing user changes in both repositories were preserved.
  No commits, pushes or publication were performed during this acceptance.

## Day rollover

The today context is separate from the selected date and exists only in memory.
An archive date does not accidentally become today; yesterday's today feed does
not turn into an archive context after midnight.

One timer targets the next local midnight, accounting for 23/25-hour DST days.
Hiding the document clears the timer. visibilitychange, focus and pageshow recheck
the date and schedule the next timer; the same day causes no requests. Unmounting
removes handlers and timers. There is no background content polling, Service Worker
or automatic reload.

Today's feed updates through a separately prepared configuration, manifest and story
set. Day rollover still works when pullToRefresh is disabled; the manual gesture
remains hidden. Failure preserves the previous dataset/date and offers Retry.
Repeated events do not create an automatic retry loop for the same failed day.
A new day or explicit Retry permits another attempt. A candidate made obsolete by
another date change is not committed to state.

In archive, knowledge of today's local date updates while the selected date/feed
remain unchanged without requests. Back to today prepares a fresh dataset.
Reader/Quiz/Result preserve content, story, level and answers. Returning from a
today context loads the new day; returning from archive preserves its original
date. Preferences, active date and results are not mixed in storage.

16 new tests covered midnight, DST, UTC/local boundaries, initial preference reading
across midnight, archive, multiple hidden days, Reader/Quiz/Result, failures at all
required stages, Retry with pull disabled, absence of an automatic retry loop,
atomicity, another date change during loading, and cleanup.

## End-to-end browser acceptance

The isolated iteration11-mvp context used 390×844 light and 320×740 dark viewports.
Controlled clocks and network failures existed only in that tab.

| Scenario | Observed result |
| --- | --- |
| First-launch Settings | Nothing selected; Save disabled. en received A1; nl was independently changed to B2. Save opened two cards for 7 December |
| Reader | Correct level/date; Large persisted and applied 20px. About expanded; full sources and attribution remained accessible |
| Quiz → midnight → Result | Clock moved from 7 to 8 December while question two remained open with no new requests; the attempt finished at 3/3 |
| Return to today with error | Invalid manifest preserved both cards and 7 December; Retry loaded an empty 8 December without substituting yesterday |
| Archive and minimization | Reader for 7 December survived controlled hidden/visible/focus/pageshow events crossing into the 9th without requests; Back restored the 7th and card focus |
| Pull to refresh and maintenance | Synthetic touch showed Release to refresh; maintenance blocked screens, Retry cleared it with flags disabled; Calendar/Refresh disappeared and preferences remained |
| localStorage failure | Failed Save kept B1 in the form and previous A1 in storage; Retry saved B1 while nl/B2 and Large remained |
| Relaunch | After removing mocks, the actual current date was 8 December rather than the test's 9 December; languages/levels/font restored, Quiz/result did not |
| Calendar/placeholder | The 5th and future 9th were unavailable; selecting the 6th showed only en/B1. Synthetic image failure displayed a placeholder while preserving attribution |

No console errors or horizontal overflow were observed. Clock, network, visibility
and storage mocks were removed. User tabs/storage outside the isolated context were
not changed. Inspected screenshots were ignored logs/iteration11-*.png artifacts;
the application uses Vue components rather than screenshots.

## Requirements coverage

Local below means tests and web scenarios, excluding unverified integrations.

| Criteria | Result and limits |
| --- | --- |
| AC-01, AC-02 | Independent local repositories/HTTP; generator/client verified discovery of a new language/story without frontend changes. Independent GitHub deployments were not yet checked |
| AC-03–AC-05, AC-09 | Personalization, targeted loading, selected level, partial/empty dates and quiz contract checked locally |
| AC-06, AC-07 | localStorage and restoration of disabled-language preferences checked. Telegram CloudStorage not checked |
| AC-08 | Local dates, future hiding, day rollover, archive and uninterrupted Reader/Quiz checked |
| AC-10–AC-13, AC-37 | Generation/removal, validation of all languages, rejection of invalid local builds and runtime validation checked. CI/deployment not yet checked |
| AC-14–AC-18 | Flags, maintenance, atomic refresh, errors/placeholders and absence of backend/database/Service Worker/offline cache checked locally |
| AC-19 | CDN and published image replacement not yet checked; local HTTP headers confirmed |
| AC-20–AC-24, AC-26–AC-29 | Settings/Stories/Reader/archive/Quiz/Result, relaunch, permanent levels and exit confirmation checked locally |
| AC-25 | Web gesture/indicator, screen restrictions and scrolling checked. Native Telegram gesture not checked |
| AC-30–AC-36 | English UI, browser themes, contracts/flags, attribution/font, storage/HTTP errors and cache checked. Telegram aspects used appearance SDK mocks only |
| AC-38–AC-41 | SVG composition, mobile states, focus/controls and bottom navigation checked in web; wider layout and Telegram appearance mocks covered by earlier checks. Physical clients unconfirmed |

## Checks open at the end of iteration 11

- **T-01:** Real nl samples passed the validator, but full comparison with the Skill
  still needed ISO 639-1/BCP 47, image naming, imageCredit.url and unique Quiz options
  checked. Iteration 12 was next; real stories were not replaced with fixtures or
  copied into the frontend.
- **T-02:** Node/npm, local directories and HTTP addresses checked. Final public
  repository names/URLs and GitHub Pages not yet confirmed.
- **T-03:** Local HTTP, CORS and no-store checked. CDN delay, public content and
  renamed images in deployment remained integration work.
- **T-04:** Physical Telegram iOS/Android, gesture/minimization interaction,
  CloudStorage and API failures unverified. Synthetic web events/SDK mocks are not substitutes.

The local MVP was accepted within this scope. At that time, Skill comparison (12)
was next, followed by publication and Telegram. No deployment occurred in iteration
11; subsequent content cloud acceptance is documented separately.
