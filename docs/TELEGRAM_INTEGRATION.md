# Iteration 15 — Telegram launch and preferences

This is the historical iteration 15 snapshot from 9 December 2026. Later changes
include persistent completed quiz scores and feed credit interaction. For current
checks and native acceptance within user-approved limits, see
[iteration 16](TELEGRAM_ACCEPTANCE.md); exact versions, Android and real midnight
remain unverified.

## Status

Iteration 15 is complete for the implemented client and user-reported iOS checks
on 9 December 2026. The user identified the launch
bot as [@fiveminutestories_bot](https://t.me/fiveminutestories_bot) and confirmed on
9 December 2026 that its Main Mini App is configured with the published application
URL. The user also confirmed that languages, levels and font choice survived
closing and reopening the Mini App. Theme switching also works, as reported by
the user on iOS. Relaunch also returns to today's Stories without restoring the
previous archive/quiz context. The user also confirmed failed offline Save,
retained choices and successful Retry after reconnecting. The Telegram version
has not been provided; exact client versions and broader platform/gesture checks
remain iteration 16/T-04.

The application URL remains:

```text
https://voylenkong.github.io/de-geschiedenis-van-de-dag-fe/
```

## Implementation

- The Telegram SDK is loaded before the application. The service calls WebApp.ready
  when the initial interface mounts. A missing or throwing launch bridge displays
  a Telegram startup error with Retry rather than starting a local-storage session.
- Launch detection uses SDK launch hints or Telegram URL parameters independently
  of theme/API validity. These hints select client integration; they do not prove
  identity, and initData is not used as authentication or logged.
- Preference storage is selected once, on first use: CloudStorage for a Telegram
  launch, localStorage for an ordinary browser. Missing APIs, unsupported clients,
  exceptions, callback errors and timeouts never switch to localStorage.
- CloudStorage uses `history-of-the-day-preferences`, a valid Telegram key. Browser
  storage retains `history-of-the-day.preferences`. Their data is not automatically
  copied between storage systems.
- The versioned preferences schema is unchanged: languages, individual levels and
  font choice only. Active screen/date, story and quiz state are not persisted.
- The cloud key list distinguishes an absent record from an existing empty or
  malformed value. Malformed JSON or unknown schema
  requires explicit Reset settings. Transport/API failures offer Retry without
  deleting or replacing data. Failed writes retain the form or font selection.
- Writes and removal require a successful callback with boolean true. A callback
  timeout uses the validated network.requestTimeoutMs, with the shared bootstrap
  policy available before configuration. Late callbacks do not change app state.
- Telegram theme applies before remote configuration and takes precedence over
  appearance.theme. Existing theme/safe-area listeners update the interface and
  are removed on cleanup. Ordinary browser theme behaviour remains unchanged.

No backend, bot token, dependency, content schema change or automatic preference
migration was introduced. The bot is a launcher; personalisation stays in the Mini App.

## Configure the bot in BotFather

Use the Telegram account that owns @fiveminutestories_bot:

1. Open [@BotFather](https://t.me/BotFather), choose the bot through `/mybots` and
   open its Main Mini App settings. Enable the Main Mini App and enter the HTTPS
   application URL above. Menu wording may vary between BotFather versions.
2. Optionally configure a chat menu button using `/setmenubutton`: select this bot,
   use the same URL and the button text `Open stories`.
3. After the new client build has been deployed, open the bot's Launch app button
   or [the main Mini App link](https://t.me/fiveminutestories_bot?startapp).
   That link requires the Main Mini App setting; a plain website link is not a
   Telegram Mini App launch.

These are account-side steps. No bot token needs to be pasted into the frontend,
GitHub variables or the chat. This task has not sent any BotFather commands.

## Recorded automated checks

Local checks use Node.js 26.14.0/npm 11.21.3. The full suite passed 311 tests, with
two external-corpus tests explicitly skipped. New service/component tests cover:

- Empty, valid, malformed and unsupported cloud settings; read/write/reset errors.
- Missing methods/SDK, unsupported clients, callback acknowledgement and timeout.
- No localStorage access inside Telegram, including API failure and invalid theme data.
- First Settings, failed Save retaining choices, Retry, explicit Reset and failed removal.
- Reader font write failure/Retry without changing saved languages.
- A new app instance restoring preferences while dropping archive/quiz state.
- Telegram ready, launch Retry and themeChanged with priority over the configured theme.

The production Pages build, type checking, artifact verification and read-only
Oxlint/ESLint passed. These checks do not prove operation of native CloudStorage.

## Real-client acceptance procedure

Record the Telegram client/platform/version and results after bot setup:

- Open via the bot, choose languages/levels, save and change Reader font size.
- Close/reopen the Mini App: preferences return; screen/date/quiz do not.
- Change the Telegram theme while the app is open; it updates without resetting state.
- Open the ordinary website separately: it uses localStorage, not the cloud record.
- Verify API failure recovery in a suitable controlled client environment. Do not
  reset a real user's preferences just to manufacture corrupt data for acceptance.

## Published client — 9 December 2026

Commit [1f3e563](https://github.com/voylenkong/de-geschiedenis-van-de-dag-fe/commit/1f3e563344843c58b750a5685060c435a513b168)
passed the mandatory staged secret check and the configured hook, then was pushed
to master. [Workflow 48315644754](https://github.com/voylenkong/de-geschiedenis-van-de-dag-fe/actions/runs/48315644754)
completed build and deployment successfully. Its `frontend-pages` artifact,
ID 16291178804, was downloaded and compared with all four public files by SHA-256
and MIME. Local and CI builds matched. The JavaScript is `assets/index-CF2pqX-R.js`,
SHA-256 `dfc8ab9107b4eef1d77e5caeee09dd850875776798b11d0c9cb55ed945d53a86`.

A fresh isolated Chrome context at 390 × 844 opened the actual public site with
the real SDK script: empty Settings, English/A1 Save, today's feed and reload
restored the browser preference record. There were no console errors, horizontal
overflow or registered Service Workers. This confirms ordinary web behaviour;
it is not native Telegram/CloudStorage acceptance. Temporary tooling and artifacts
remain under ignored logs, outside the published application.

### User-reported Telegram checks — 9 December 2026

- Main Mini App configuration on the published URL: confirmed.
- Languages, individual levels and Large font persisted after closing/reopening:
  confirmed by the user in response to the real-client test instructions.
- Theme switching in the open Mini App: confirmed by the user on iOS.
- Relaunch after an archive story/Quiz: today's Stories opens without restoring
  the previous quiz, confirmed by the user on iOS.
- Offline Save and recovery: the user confirmed an error while Wi-Fi/mobile data
  were disabled, choices retained on screen, then successful Retry after reconnecting.
- Explicit Reset for corrupt/unsupported data, failed removal and strict lack of
  localStorage fallback were verified with controlled SDK tests. Corruption/reset
  was not manufactured in the user's native cloud record.
- Client platform: iOS; version not provided. These are user-reported native
  results, separate from the automated SDK and public browser evidence above.

Native gestures and the final iOS/Android matrix remain iteration 16/T-04.

## References

- [Telegram CloudStorage API](https://core.telegram.org/bots/webapps#cloudstorage).
- [Initializing Mini Apps](https://core.telegram.org/bots/webapps#initializing-mini-apps).
- [Main Mini App and menu-button launch](https://core.telegram.org/bots/webapps#launching-mini-apps).
