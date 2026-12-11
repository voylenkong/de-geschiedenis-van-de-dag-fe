# Iteration 16 - Telegram gestures and final acceptance

## Status: complete within agreed limits, 11 December 2026

Baseline: frontend master commit d398f14ce6f6d41fad569341123f42a2b32c295e.
The pre-existing AGENTS.md edit is preserved. No application code, dependency,
commit, push or deployment was changed during this acceptance pass.
Full native acceptance is not claimed. On 11 December the user identified
iPhone/iPad (exact device, OS and Telegram version unknown) and reported
the native results below. The user explicitly accepted completion with the
listed limitations on 11 December 2026; this is not full platform-matrix acceptance.

## Environments and evidence

| Environment | Result |
| --- | --- |
| Windows/PowerShell, Node.js 26.14.0, npm 11.21.3 | Matches package.json engines |
| Vitest/jsdom with controlled HTTP/storage and Telegram SDK mocks | 331 passed, 2 external-corpus tests skipped on 11 December |
| Vite Pages build and artifact verifier | Passed with production content URL and project base path |
| Public GitHub Pages over HTTPS | Frontend HTML, JS, CSS and favicon HTTP 200 and SHA-256 match local Pages build |
| Published content | Config and manifest HTTP 200, CORS *, all feature flags enabled, maintenance off |
| Browser interaction | Not rerun; an HTTP check is not a browser interaction check |
| Telegram iPhone/iPad | User-reported gestures, Reader resume, quiz exit/restart, saved scores/relaunch/level isolation, credit/source links, theme/rotation, offline preferences/result saves and feed refresh recovery passed. Exact device/OS/client versions unknown |
| Telegram Android | No current native evidence |

Commands: npm.cmd run test:unit -- --run; npm.cmd run build;
node scripts/verify-frontend-build.mjs dist /de-geschiedenis-van-de-dag-fe/
https://voylenkong.github.io/de-geschiedenis-van-de-dag-content/;
ESLint and Oxlint without --fix; git diff --check.
The public JS is assets/index-DhC-8nDV.js, SHA-256
2ebc0f8073f612d7fa7593d44a6d340c7b08bbd5c59035b73b271d66b6820e18.
The CSS is assets/index-D6oPEsc8.css, SHA-256
fb725cbf2258ad7930c844915a2c91aeb29f46460ea26fb5441e17cb94eb3142.
The 11 December live manifest contains nl/en editions through 10 December;
there is no edition for 11 December in that snapshot. Empty today is expected.
Use archive 10 December for Reader/Quiz checks without altering production data.

## Gesture review

usePullToRefresh accepts a single downward pull only at scroll top on Stories;
controls/links, horizontal movement, multitouch and cancellation are excluded.
It is not mounted as an enabled gesture in Reader/Quiz/Result. SDK tests cover
eligibility, prevention, release and cleanup; native user-reported results are recorded below.

The current client does not call disableVerticalSwipes or enableVerticalSwipes.
[Telegram's API](https://core.telegram.org/bots/webapps#initializing-mini-apps)
provides these methods from version 7.7 and recommends keeping vertical swipes
available unless they conflict with application gestures. Do not blanket-disable
native swipes or label the lack of these calls a confirmed defect before observing
the target client. The normal Telegram header minimise/close actions must remain usable.
Resume currently uses visibilitychange, focus and pageshow; local tests pass,
and native Reader resume was user-confirmed. Exact native event delivery was not
traced; real midnight rollover remains outside this accepted pass.
The app confirms its Story exit action; native header-close confirmation has not
been accepted and beforeunload cannot be treated as proof of that native behaviour.

## User-reported native observations - 11 December 2026

Client: iPhone/iPad, exact device/OS/Telegram version not supplied.
The user initially reported that pulling at the top minimised the Mini App, while
pulling on a story below the calendar refreshed. On clarification, the minimising
pull started on the native Telegram bar containing the bot name and close button.
This is the expected native header action, not an observed app-gesture conflict.
Content pull refresh and native-header minimisation pass this reported scenario;
no swipe suppression or application fix is justified by this observation.
The user also confirmed that a downward pull after scrolling Stories away from
the top only scrolls back up, without Refreshing. Below-top gesture eligibility
passes this reported scenario. Reader/Quiz checks follow below. This is
user-reported evidence, not agent-operated device testing.

### Reader gesture observation

On 11 December the user reported normal text scrolling in Reader; a downward
pull at the very top minimised the Mini App. The precise start surface of that
Reader pull was not specified. No Refreshing indicator was reported. This does
not establish an app-refresh conflict: Reader has no app pull-refresh gesture.
The user then confirmed that expanding the minimised Mini App returned to the
same story in Reader. Reader context preservation passes this reported scenario.
The user confirmed that pulling down on a Quiz question leaves it open without
Refreshing. This Quiz gesture scenario passes by user report. Unfinished-exit
confirmation was subsequently checked as recorded below.

### Unfinished quiz exit: cancellation

On 11 December the user selected an answer, advanced to question 2, opened the
Story exit confirmation and chose Continue quiz. The user confirmed that question
2 remained open. Cancellation preserves the current question in this reported
scenario. The user then confirmed Story exit and restarted via Start quiz;
question 1 opened with no answer selected. Confirmed unfinished exit resets the
attempt and does not consume completion in this reported scenario. Completed-score
persistence was subsequently checked as recorded below.

### Completed result after returning to Reader

On 11 December the user completed the three-question quiz, returned to Stories
and reopened the same story/level. The user confirmed that the same score replaced
Start quiz. This passes the reported completed-result Reader state; exact tuple
and numerical score were not supplied. The user then fully closed and relaunched
the Mini App, reopened the same story/level and confirmed that the same result
remained instead of Start quiz. Completed-score persistence across a native
relaunch passes this reported iPhone/iPad scenario. The user then selected another
previously uncompleted level for the same story and confirmed that Start quiz
appeared instead of the prior level score. Native level isolation passes this
reported scenario; exact tuple/versions and cross-language/date checks remain unreported.

### Feed image-credit rendering and first click

On 11 December the user confirmed on iPhone/iPad that a long feed image credit
initially occupied two lines and the first click expanded it to full text without
opening the source or Reader. This is native user-reported rendering/interaction
evidence, distinct from mocked geometry tests. The user then confirmed that the
second click opened the source and returning to the Mini App preserved the same
feed date. Both the two-step credit interaction and its return context pass this
reported native scenario.

### Theme change with Reader retained

On 11 December the user changed Telegram light/dark appearance and returned to
the Mini App. The user confirmed that the application appearance changed while
the same Reader story stayed open. Native theme updates and Reader context pass
this reported scenario. The user then checked Settings, Stories and Reader while
rotating the device to landscape and back, and confirmed controls/text remained
accessible without overlap or clipping. This is native user-reported layout
evidence for the checked device, not a measured viewport/browser matrix.

### Offline preferences Save and Retry

On 11 December the user opened Settings online, disabled Wi-Fi/mobile data,
changed a level and attempted Save. The user confirmed the error retained the
selection and Retry succeeded after reconnecting. This native user-reported
preference-write recovery passes. Completed-quiz result-write recovery is recorded
separately below; this native observation does not prove lack of local fallback.

### Offline completed-quiz result and Retry saving

On 11 December the user started an uncompleted quiz online, disabled network
and completed it. The user confirmed the result-save error, then successful
Retry saving after reconnecting, retaining the same score and enabling Back to
stories. This native user-reported completed-result write recovery passes.
No forced-close-before-Retry guarantee is inferred from this check.

### Offline feed refresh and atomic recovery

On 11 December the user opened an archive date with loaded cards, disabled
network and selected Refresh stories. The user confirmed that the error retained
the archive date and cards, and Retry after reconnecting successfully returned to
today. Native user-reported refresh rollback/recovery passes this scenario.
This observes visible feed/date behaviour, not a native network trace of every
configuration/manifest request.

### Historical source link and Reader return

On 11 December the user expanded Sources & credits in Reader, opened a historical
source and confirmed that the same Reader story remained after returning to the
Mini App. External historical-source navigation and Reader return pass this
reported native scenario. This does not audit the historical accuracy of sources.

## Reusable native test sequence

Record device OS/version, Telegram version, date/time and pass/fail for each step.
Do not clear or corrupt real user storage to manufacture acceptance conditions.

1. Open https://t.me/fiveminutestories_bot?startapp. At the top of Stories, pull
   downward on content, away from date/buttons/header. Record whether refresh
   runs and whether Telegram also minimises. Confirm the normal header can minimise.
2. Repeat below scroll top, then in Reader and Quiz: no app refresh should occur.
3. Select archive 10 December. In the feed, expand a long image credit, then
   follow its source on the second click. Return and open Reader, change font size
   and open a historical source: Reader/archive context and font should remain intact.
4. Check light/dark Telegram themes, safe areas, orientation and bottom navigation.
5. Start an uncompleted language/date/level quiz. Exit via Story and cancel the
   dialog, then confirm exit: answers survive cancellation and reset on confirmation.
6. Complete an unused quiz tuple. Return and reopen: saved score replaces Start.
   Fully close/reopen the Mini App: today's Stories opens, preferences and completed
   score remain; unfinished answers do not. This consumes one real completed attempt.
7. On an already-loaded form, disable network, attempt Save, wait for error, restore
   network and Retry. Repeat result-write recovery only on an intentionally chosen
   unused tuple; keep the app open until save succeeds. No fallback/false success.
8. Resume from background on today and on an archive date. For a real midnight
   crossing, retain Reader/Quiz; returning updates today without replacing archive.
   Record timestamp and client; simulated jsdom dates are not native evidence.

## Acceptance matrix

All local test paths below are under src/__tests__/. A local/SDK pass is not a
native pass. Historical content/publication evidence is retained as historical,
not rerun or marked newly verified. Remaining items below are explicitly unverified
limits accepted by the user, not successful native checks. They exclude a claim
of full cross-platform final acceptance but do not keep this agreed iteration open.

| AC | Current criterion | Evidence/result | Remaining scope |
| --- | --- | --- | --- |
| AC-01 | Independent content publication | Historical publication reports; public frontend/content HTTP 200 today | No new content deployment exercised |
| AC-02 | Manifest-driven languages | stories-state.spec.ts, preferences-state.spec.ts; prior content publication acceptance | No new native add-language exercise; content generator not rerun |
| AC-03 | Language/level feed | stories-state.spec.ts, stories-feed.spec.ts; native user checked alternate level Reader/quiz state | No native request trace or full language matrix |
| AC-04 | Targeted story requests | stories-state.spec.ts, http.spec.ts | No native request trace |
| AC-05 | Missing stories and empty feed | stories-state.spec.ts, stories-feed.spec.ts; live manifest has no 11 December entry | No separate native empty/missing-language assertion |
| AC-06 | Preference restoration | preferences-state.spec.ts, cloud-preferences.spec.ts, telegram-integration.spec.ts; historical user-reported iOS success | Native settings write recovery checked; fresh preference restoration was not separately rechecked (historical iOS evidence retained) |
| AC-07 | Disabled language preferences | preferences-state.spec.ts, settings.spec.ts | No native administrative disable/re-enable exercise |
| AC-08 | Future dates and day rollover | day-rollover.spec.ts, archive.spec.ts, validation.spec.ts; native Reader resume passed by user report | Real midnight, archive resume across days and event traces not checked |
| AC-09 | Level content and quiz shape | validation.spec.ts, reader.spec.ts, quiz.spec.ts | Native quiz use confirmed; structural contract checks rely on local tests |
| AC-10 | Manifest regeneration | Historical content publication evidence | No fresh content generator acceptance |
| AC-11 | Failed publication preserves previous snapshot | Historical content publication evidence | No deliberate production failure triggered |
| AC-12 | Content/image contract validation | validation.spec.ts plus historical corpus/publication evidence | Two external-corpus tests skipped; no fresh authoring audit |
| AC-13 | Runtime validation | validation.spec.ts, bootstrap.spec.ts | Local pass |
| AC-14 | External configuration and flags | feature-flags.spec.ts, refresh.spec.ts | Native configuration changes not exercised; production configuration unchanged |
| AC-15 | Atomic refresh to today | refresh.spec.ts, feature-flags.spec.ts; native pull at top and offline Retry-to-today passed by user report | Exact client versions unknown; no native request trace |
| AC-16 | Refresh rollback | refresh.spec.ts; native offline refresh kept archive cards/date and recovered after Retry | No native trace of individual config/manifest requests |
| AC-17 | Startup Retry and image placeholder | bootstrap.spec.ts, reader.spec.ts, stories-feed.spec.ts | Native startup failure and image-placeholder cases not separately exercised |
| AC-18 | Static client architecture | Source/workflow inspection; no custom backend or Service Worker introduced | No fresh browser Service Worker inventory |
| AC-19 | CDN and renamed images | Historical Pages/cache evidence; current frontend files match local build SHA-256 | No new content/image replacement deployment |
| AC-20 | Settings/Save/relaunch navigation | settings.spec.ts, telegram-integration.spec.ts; historical user-reported iOS relaunch; native result survived full relaunch | Fresh empty-storage setup and relaunch landing screen not explicitly rechecked |
| AC-21 | Feed metadata and shared date | stories-feed.spec.ts; acceptance wording corrected to approved UI | Feed used natively; no separate per-field visual assertion |
| AC-22 | Archive and calendar | archive.spec.ts; native archive-date use and Refresh-to-today passed by user report | Native month-picker edge cases not separately exercised |
| AC-23 | Reader description/sources/credit | reader.spec.ts, image-credit.spec.ts; native two-click image credit and historical source navigation/return passed | Full description/credit content comparison not audited on device |
| AC-24 | Single completed attempt and saved score | quiz.spec.ts, quiz-results.spec.ts; native score replacement/relaunch, level isolation and write Retry passed | Exact tuple/score/versions and native cross-language/date matrix unreported |
| AC-25 | Pull only at Stories top | refresh.spec.ts gesture eligibility/cancellation; Reader/Quiz integration tests; native top-content pull, below-top scroll, Reader and Quiz gesture scenarios passed | Exact client versions unknown; other clients not checked |
| AC-26 | Initial language selection/A1 | settings.spec.ts, preferences-state.spec.ts | No native empty-storage setup exercise; real preferences were not cleared |
| AC-27 | Unavailable saved languages | preferences-state.spec.ts, settings.spec.ts | No native administrative disable-all-languages exercise |
| AC-28 | Ordering and archive levels | archive.spec.ts, stories-feed.spec.ts, preferences-state.spec.ts; native change to an uncompleted level kept Start available | Alphabetical order and full archive-level matrix not separately checked natively |
| AC-29 | Next/exit/result navigation | quiz.spec.ts, quiz-results.spec.ts; restored missing acceptance row; native Continue quiz retained question 2; confirmed exit restarted question 1 clean | No prior-question Back or retry action added; exact client version unknown |
| AC-30 | English UI and theme | theme.spec.ts, telegram.spec.ts, telegram-integration.spec.ts; historical iOS theme success; native theme change retained Reader on 11 December | Exact client version unknown |
| AC-31 | Configuration constraints | validation.spec.ts, feature-flags.spec.ts | Local pass |
| AC-32 | Feature flags and maintenance | feature-flags.spec.ts, refresh.spec.ts | Native flag/maintenance toggles not exercised; production unchanged |
| AC-33 | Credits independent of sources/font flag | reader.spec.ts, image-credit.spec.ts, reader-preferences.spec.ts; native credit disclosure/source click and rotated layout passed | sources/font feature toggles covered by local/SDK tests, not changed in production |
| AC-34 | Unknown schemas and explicit reset | validation.spec.ts, preferences-store.spec.ts, cloud-preferences.spec.ts, quiz-results.spec.ts | No destructive native corruption/reset exercise |
| AC-35 | Story/storage failures and Retry | stories-feed.spec.ts, cloud-preferences.spec.ts, quiz-results.spec.ts; native offline preferences/result writes and refresh Retry passed | Native startup/story-read and corrupt-record failures not manufactured |
| AC-36 | HTTP cache policy/session cache | http.spec.ts, stories-state.spec.ts, refresh.spec.ts | Native network trace pending |
| AC-37 | Disabled-language publication validation | Historical content publication evidence | No fresh content deployment failure exercise |
| AC-38 | Current design composition | reader/settings/feed component assertions and current SVG review; user confirmed credit rendering and rotated Settings/Stories/Reader layout | No pixel comparison, current browser session or full screen/device matrix |
| AC-39 | Fixed navigation and safe areas | theme/Telegram SDK tests and CSS inspection; user confirmed controls/text without overlap after rotation | Exact device/viewport unknown; other native clients not checked |
| AC-40 | Responsive web/Telegram adaptation | theme.spec.ts, telegram.spec.ts, telegram-integration.spec.ts; user reported portrait/landscape Settings/Stories/Reader passed | Fresh desktop browser and Android matrices not checked |
| AC-41 | Accessibility and theme states | Component/focus/theme tests; user confirmed native theme and rotated layout readability/accessibility of controls | Native screen reader/external keyboard and fresh browser acceptance not checked |

## Technical checks and remaining limits

- T-01: historical corpus/Skill audit in [compatibility report](SKILL_COMPATIBILITY.md)
  and the Content Repository; no fresh external corpus audit (2 tests skipped).
- T-02: current local Node/npm, Pages build, public HTTP/CORS verified. This is
  not a substitute for the older independent-publishing acceptance snapshots.
- T-03: current frontend bytes match public assets. Historical JSON/CDN/image
  replacement checks are in [content publication](CONTENT_PUBLICATION.md) and
  [frontend publication](FRONTEND_PUBLICATION.md); no new content/image deployment.
- T-04: passed for the user-reported iPhone/iPad scenarios above within the
  explicitly accepted limits. It remains partial for the broader target-client
  matrix: exact device/OS/Telegram versions, Android and real midnight behaviour
  have no current acceptance. No claim is made for native SDK event traces,
  native close confirmation, destructive corruption/reset tests or a fresh
  desktop-browser matrix. Prior evidence is in [iteration 15](TELEGRAM_INTEGRATION.md).

No product defect was confirmed on the checked native scenarios in this pass. The
acceptance table had two documentation defects: AC-21 still required per-card dates,
and AC-29 was missing/malformed. Both were aligned with already approved behaviour.

## Agreed completion

On 11 December 2026 the user chose to finish iteration 16 with the listed limits
rather than continue on Android or wait for the full matrix. Native results are
user-reported on iPhone/iPad; exact versions remain unknown. The real midnight
case is covered only by automated tests, not a reported physical-device crossing.
All 41 acceptance criteria have evidence or an explicit unverified remainder.
No code fix, dependency change or production configuration change was needed.
The implementation plan and README record scoped completion, not unrestricted
Telegram/browser certification. No commit, push or deployment was performed.
