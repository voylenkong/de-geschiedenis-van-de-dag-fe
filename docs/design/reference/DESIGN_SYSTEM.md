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

The table describes web fallback colours, as agreed in section 4.7 of
[REQUIREMENTS.md](../../../REQUIREMENTS.md) and mapped in
[base.css](../../../src/assets/base.css). Original SVGs retain #2481cc for the light
accent and #102233 for dark accent text. The application uses #176cad for white-text
contrast and #17212b for dark accent text. These explicit mappings supersede those
SVG tokens. The language-settings SVG was updated on 10 December 2026 to use the
application tokens and show the implemented Save/Cancel editing state. The Stories
feed SVG also uses these tokens, with a date-picker trigger, no repeated card
dates and a secondary refresh action below the feed.
The Reader SVG uses application tokens too: language/level above the title, a
muted date underneath, and language/level/date separated by middle dots in matching accent typography, with
A-minus/A-plus buttons at the top-right beside Back, followed by the full-width title,
with muted labels and a subtle centre divider, without an outer border or fill.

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
