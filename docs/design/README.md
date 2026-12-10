# History of the Day — design references

This is the consolidated guide to the frontend design references. Five main screens
plus a completed-quiz Reader variant and five state references are editable SVG
at a reference viewport of 390 × 844 CSS px.
Open them directly in a browser; CSS media queries preview dark mode. They are the
agreed visual references under section 4.7 of [REQUIREMENTS.md](../../REQUIREMENTS.md),
not production UI or fixed application dimensions. Historical text, dates, credits,
images and selected answers are examples, not published content.

## Implementation notes

Use the requirements for behaviour and [DESIGN_SYSTEM.md](reference/DESIGN_SYSTEM.md) for
application mappings. Build responsive Vue components, not SVG screenshots. Read
SVG source for layout and labels. Use the manifest, configuration and preferences;
do not hardcode sample languages, dates, stories or selections. All A0–B2 levels
are mandatory contract values. Display actual story images and complete clickable
source titles and credits. Respect Telegram theme and safe areas.

Settings and Stories are the main sections; Reader and Quiz use back navigation.
Archive is inside Stories: arrows flank a date button that opens the calendar,
with Back to today for archive dates. Inside the calendar, a single month/year
picker replaces extra month arrows. The outer arrows still navigate available
story dates. Cards do not repeat the shared date; they
show the quiz count when enabled and a forward arrow. A secondary Refresh stories
button follows the feed in normal scroll flow above the fixed navigation. Pull to
refresh operates only at the top of Stories. Both controls atomically load
configuration, manifest and required stories; failure preserves the previous
dataset and shows Retry above the cards. Refresh is unavailable in Reader/Quiz.

## References

Implemented flow: [persistent single-attempt quiz](proposals/one-attempt-quiz/README.md),
including first-attempt, saved-result, completed-Reader and save-error screens.
Completed quiz scores now persist per language/date/level; unfinished attempts do
not count. The linked flow screens supplement the current screen references.

- [Language settings](reference/screens/01-language-settings.svg) — first launch and preferences.
- [Stories feed](reference/screens/02-stories-feed.svg) — personalized feed.
- [Story Reader](reference/screens/03-story-reader.svg) — scrollable; About and Sources initially collapsed.
- [Quiz](reference/screens/04-quiz.svg) — selected answer example, without correctness feedback.
- [Quiz result](reference/screens/05-quiz-result.svg) — score and correct answers.
- [Reader with completed quiz](reference/screens/06-story-reader-quiz-completed.svg) —
  saved score replaces Start quiz; no repeat-attempt action.
- [States](reference/states/) — loading, empty, error, refreshing and maintenance.

Reader puts language, level and date together in one metadata line, separated by
middle dots, using the same accent colour, font size and weight throughout. The
full-width title and image follow. Back and right-aligned A-minus/A-plus buttons
share the top toolbar. Size buttons use muted
labels and a subtle centre divider, without an outer border or filled background.
The controls may wrap below Back on narrow screens. They step through
Small/Medium/Large with configured sizes, accessible labels, 44px touch targets,
size limits and busy-state locking. Saving feedback and Retry appear below the
title. The buttons obey the font-size feature flag; image attribution stays visible.

## Agreed behaviour

- First launch has no preselected language; selecting one assigns A1. At least one
  active language is required before Save. If all saved selections are disabled,
  open Settings while preserving preferences.
- When editing usable saved preferences, Cancel below Save discards the draft and
  returns to Stories without writing, preserving the archive context. The Stories
  tab also discards edits. Cancel is hidden during required setup and disabled
  while saving. The language-settings SVG shows the editing state with the current
  initial language set, alphabetic ordering and application colour tokens.
- Quiz shows correctness only in Result. Next requires an answer; no previous-question Back
  button is shown. The Story header action still confirms an unfinished exit. Confirmed unfinished exit resets the attempt. Result offers only Back to stories;
  there is no Try again or direct restart action.
- Maintenance blocks other screens with a plain-text message and Retry.
- Archive uses the same feed layout; Back to today works even if today is empty.
- Source panels expand to complete clickable titles. Image attribution stays
  visible regardless of the sources flag; an image failure uses a placeholder.

These are agreed Q-01–Q-14 decisions, not pending proposals. SVG examples do not
override them. Archive, Quiz, refresh and maintenance are implemented in the local
MVP; target Telegram verification remains separate. The SVG files themselves were
not changed during documentation reconciliation; the language-settings reference
was subsequently redrawn on 10 December 2026 for the implemented Cancel action.

## Reference scope and implementation status

The obsolete JPEG reference was removed at the user's request; it is not an
alternative requirement. The design system documents application colours, safe
areas, responsive layout and accessibility, including explicit mappings from the
older SVG colour tokens. Reader font sizes come from administrative configuration
and saved preferences rather than fixed SVG text sizes.

Archive, Quiz/Result, refresh and maintenance were implemented in iterations 07–10
and covered by the [local MVP acceptance](../LOCAL_MVP_ACCEPTANCE.md). That record
does not establish physical Telegram operation or publication of the frontend.
This documentation merge changes explanations and links, not SVG artwork or
product decisions. All design guidance is now in this README and the design system.

Reader's Back to stories label matches the Settings and Stories screen headings:
23px, weight 700, line height 1.3 and the normal theme heading colour.

Quiz uses the shared 23px, weight-700 heading style and theme heading colour for
its Story exit label. Next is the sole bottom action and spans the width.

Quiz result uses the shared screen heading style (23px, weight 700, theme heading
colour) and only Back to stories below the score and answers. Try again and its
restart action have been removed. Reopening a completed language/date/level shows the saved score instead of Start.

Reader image credits collapse to two lines when long. Click the text or Read full
credit to expand; Show less collapses it. Keep a separate Source link accessible
while collapsed. Short credits need no disclosure; feed-card attribution is unchanged.
