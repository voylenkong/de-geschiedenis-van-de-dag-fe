# Persistent single-attempt quiz - implemented screen flow

Requested on 10 December 2026. These editable SVGs illustrate the implemented flow. Local storage and SDK-mock
checks do not replace physical Telegram acceptance.

## Screens

1. [Reader, first attempt](01-reader-first-attempt.svg): Start quiz is available only after a successful stored-result check finds no completed attempt.
2. [Quiz, first attempt](02-quiz-first-attempt.svg): current one-question-at-a-time flow.
3. [Saved result](03-result-saved.svg): score, correct answers and Back to stories; no save-success message.
4. [Reader, completed](04-reader-completed.svg): a non-interactive “Quiz completed /
   Your result: 2 / 3” panel replaces Start quiz, including after reopening the app.
5. [Save error](05-result-save-error.svg): answers remain visible; Retry saving
   retries persistence, never starts a new quiz. Back to stories remains visible but
   disabled until persistence succeeds; no save-success message is shown.

Normal flow: Reader → Quiz → saved Result → Stories → Reader with saved score.
The saved result disables a repeat attempt. Neither completed screen offers Try again.
The score and contents are illustrative. All screens use the existing light/dark
theme tokens and a 390px reference width. Reader canvases are taller to illustrate
scrollable content; mobile layouts remain responsive.

## Implementation decisions (10 December 2026)

- Identity is language + date + level. Only completion counts; unfinished exits
  confirm and reset, and can be restarted.
- Scores persist in separate versioned records in CloudStorage inside Telegram,
  localStorage outside it, without fallback. Preference reset preserves scores.
- Reader checks persistence before offering Start. Read failures offer Retry and
  never assume an empty history. Unknown/corrupt records are preserved.
- Failed result saves retain answers and offer Retry saving before normal return.
- Same-key content edits do not reset completion; no automatic eviction is added.
- This is client storage, not strict identity enforcement across cleared storage,
  browsers or concurrent attempts. Forced close before a failed save is retried
  can lose the unsaved score. Runtime behavior is covered locally with controlled
  storage and SDK mocks. User-reported iPhone/iPad checks are recorded separately
  in the [iteration 16 acceptance matrix](../../../TELEGRAM_ACCEPTANCE.md), within
  its stated limits; exact native versions, Android and real midnight are unverified.
