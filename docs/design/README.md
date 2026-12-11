# History of the Day - design references

Current references reconciled with the application and project documents on 11 December 2026.
[REQUIREMENTS.md](../../REQUIREMENTS.md) defines behaviour;
[DESIGN_SYSTEM.md](reference/DESIGN_SYSTEM.md) defines visual tokens and adaptations.
SVGs are editable illustrations, not application components or pixel-perfect
acceptance evidence. Languages, dates, stories, answers and credits are examples.

## Screens and states

- [Settings](reference/screens/01-language-settings.svg): editing saved preferences,
  with Save and Cancel. First launch has no preselection or Cancel.
- [Stories](reference/screens/02-stories-feed.svg): date opens the calendar; cards
  omit repeated dates; Refresh stories follows the feed.
- [Reader, first attempt](reference/screens/03-story-reader.svg): top size controls,
  matching language/level/date metadata and full image attribution without disclosure.
- [Quiz](reference/screens/04-quiz.svg): current question and progress, Story exit,
  Next only at the bottom, no previous-question Back button.
- [Result](reference/screens/05-quiz-result.svg): score and correct answers;
  Back to stories only, without Try again or Result saved text.
- [Reader, completed quiz](reference/screens/06-story-reader-quiz-completed.svg):
  Quiz completed / Your result: N / 3 replaces Start quiz.
- [Expanded feed image credit](reference/states/feed-image-credit-expanded.svg): full
  attribution inside a feed card; the expanded text links to the source.
- [Loading](reference/states/loading.svg), [empty](reference/states/empty-feed.svg),
  [refreshing](reference/states/pull-to-refresh.svg),
  [startup error](reference/states/error.svg) and
  [maintenance](reference/states/maintenance.svg).
- [Single-attempt flow and save-error screen](proposals/one-attempt-quiz/README.md).
  The directory name is retained for existing links; this flow is implemented.

Main reference viewport is 390 x 844 CSS px. Scrollable Reader drawings use taller
canvases to show the full attribution and content without overlap; they do not
prescribe a fixed application height. SVG media queries preview dark mode. Telegram
uses its actual theme and safe areas, without an imitation Telegram header.

## Current behaviour

Settings languages and Stories cards are sorted by language name. Initial choices
are empty; selecting a language assigns A1. At least one active language is required
before Save. All A0-B2 levels are always supported. Cancel is available only with
usable saved preferences, disabled while saving, discards edits and returns to
Stories without writing. Leaving via the Stories tab also discards edits.
Disabled languages retain preferences; if none of the saved languages are active,
Settings requires a valid selection and Save.

Archive arrows skip empty dates for selected active languages. The date/calendar
icon is one button; the opened calendar has one month/year picker and no extra
month arrows. Back to today returns even to an empty day. Refresh stories is a
secondary action after cards or loading/empty/error states, above the fixed main
navigation. Pull to refresh only starts at the top. Both use the same atomic
refresh, update to today and preserve previous data on failure. The indicator and
error Retry stay above cards. Feature flags hide their respective controls.

Reader shows Back to stories and light A-minus/A-plus controls in the top toolbar.
Back, Settings/Stories headings, Quiz Story exit and Result heading share 23px,
weight 700, line height 1.3 and normal theme heading colour. Metadata uses one
language/level/date line with middle-dot separators, all accent-coloured 14px,
weight 600. The level-specific title is full width below it, followed by the image.
A-minus/A-plus step through configured Small/Medium/Large sizes, with muted labels,
a divider, no outer border or fill, 44px touch targets and visible keyboard focus.
Disable at size limits and while saving. Font save errors and Retry appear below
the title. Controls can wrap below Back; there is no dropdown or visible Text size label.

Long feed image credits initially clamp to two lines. First click expands the
credit without navigation; the full text then becomes the source link, so a
second click opens the source. No separate Source, Read full credit or Show less
controls are shown. Expanded credits without URLs are plain text. Short credits
link directly when available. Reader credits always display in full. Image errors
and the sources flag never hide supplied attribution. Feed credits sit above the
card-wide Reader link so disclosure does not open the story.
About this story and historical Sources & credits start collapsed.

Quiz shows one question at a time; Next requires an answer and does not reveal
correctness early. Story requests confirmation before abandoning an unfinished
attempt. Confirmed exit resets answers; restarting an unfinished attempt is allowed.
Only completion counts, once per language/date/level. Scores persist separately
in CloudStorage inside Telegram and localStorage outside it, without fallback.
Reader checks stored results before showing Start. Read errors offer Retry and
block Start. A saved score replaces Start, including after relaunch. Other levels
have independent results. Result displays questions, correctness and correct
answers, with no repeat action. Saving disables Back to stories; save errors retain
answers and offer Retry saving. After success Back is enabled, without a success
message. Scores persist; unfinished answers and result-detail presentation do not.
Cleared storage, other browsers or concurrent sessions can bypass a client-only
limit; a forced close before a failed save is retried may lose that unsaved result.

## Verification scope

These descriptions follow the current components and storage contracts. Historical
[local MVP acceptance](../LOCAL_MVP_ACCEPTANCE.md),
[publication](../FRONTEND_PUBLICATION.md) and
[Telegram integration](../TELEGRAM_INTEGRATION.md) describe their dated snapshots;
they do not establish fresh visual or native-client acceptance of later changes.
The [iteration 16 acceptance matrix](../TELEGRAM_ACCEPTANCE.md) separately records
user-reported iPhone/iPad checks of the current quiz, credit and gesture flows.
Completion was accepted within limits: exact native versions, Android and a real
midnight crossing remain unverified. This documentation check is not a new browser
or native-client acceptance pass.
This reconciliation changes documentation and illustrations only.
