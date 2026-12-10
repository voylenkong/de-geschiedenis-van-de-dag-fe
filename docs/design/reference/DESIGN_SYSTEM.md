# Design system — agreed reference and application mappings

Mobile first, English UI, Telegram-inspired neutral surfaces. Reference viewport 390 × 844; never fix application dimensions to it. Scroll long content; reserve safe-area space and keep controls reachable.

| Token | Light | Dark |
|---|---|---|
| Background | #f1f3f5 | #17212b |
| Surface | #ffffff | #232e3c |
| Text | #17212b | #f1f5f9 |
| Muted | #64748b | #a9bacb |
| Border | #dce2e8 | #38495b |
| Accent | #176cad | #58a9e8 |
| Accent text | #ffffff | #17212b |
| Selected surface | #e6f2fc | #29465e |
| Success | #16834d | #79d6a2 |
| Error | #b54848 | #ff9b9b |

The table matches [base.css](../../../src/assets/base.css). All current SVGs use
these application tokens, including #176cad for light accent and #17212b for dark
accent text. Earlier SVG tokens #2481cc/#102233 are obsolete.

Reader uses matching accent typography for language/level/date, then a full-width
title. Its A-minus/A-plus controls sit at the top-right beside Back, with muted
labels and a divider, no outer border or fill. Long feed-card credits clamp to two lines and
expand on first click; expanded text links to its source on the next click.
There are no separate Source, Read full credit or Show less controls. Reader attribution
always displays in full, without clamping or disclosure. Quiz has no bottom
Back; Result has no Try again or saved-success label. Completed Reader replaces
Start quiz with a saved-score panel. See the [design guide](../README.md) for the
full behaviour and current screen/state index.

Telegram theme parameters take precedence when available. Outside Telegram,
appearance.theme supports auto/light/dark; auto follows the system theme. There
is no user theme switch. Preserve contrast, especially for primary buttons.

Typography: system sans, reference heading 23–25px, body 15–17px and metadata
12–14px. Reader sizes come from administrative configuration and saved preferences,
initially 14/16/20px with medium selected. Do not copy a fixed SVG text size into
Reader. Reference spacing is 8/12/16/20px, card radius 12px, primary height 48px.
Require accessible labels, keyboard focus, tap targets of at least 44px, and
text/icons as well as colour to indicate selection and correctness.

Feature flags control implemented features, not required image attribution. Use
runtime configuration and preferences, not sample SVG data. The agreed layout is
adaptive: a centred web column of at most 640px, scrolling for long content, a fixed
Stories/Settings navigation area and safe space above it. Reader uses back navigation
without the bottom bar. Telegram chrome is native and must not be imitated.

These are visual and accessibility rules, not pixel-perfect screenshot requirements.
Product behaviour remains governed by REQUIREMENTS.md; mockups do not reopen
agreed questions or add features.
