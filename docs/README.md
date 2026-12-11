# Frontend documentation

Documentation updated on 11 December 2026. The local MVP and iterations 12–16
are complete within their documented checks. Frontend and content have been
published independently, including public web acceptance of the frontend.
Telegram launch, CloudStorage persistence, theme and offline Save/Retry were
confirmed by the user on iOS. Iteration 16 adds user-reported gesture and current-flow
checks on iPhone/iPad within agreed limits; T-04 remains partial for the broader matrix.

[REQUIREMENTS.md](../REQUIREMENTS.md) defines product behaviour;
[IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md) defines iteration order.
These reports describe specific snapshots, not a new test run of the current code.

Iteration 16 completed within user-approved limits: exact versions, Android and
real midnight remain unverified. Local/SDK and native user-reported evidence are
recorded separately from earlier acceptance snapshots.

| Document | Purpose and evidence scope |
| --- | --- |
| [Project review](PROJECT_REVIEW.md) | Historical local audit and 11 December follow-up: test discovery, tracked English plan and consistency checks |
| [Design](design/README.md) | Consolidated guide to the current SVG references and web/Telegram adaptation |
| [Local MVP acceptance](LOCAL_MVP_ACCEPTANCE.md) | Historical iteration 11 report using synthetic content |
| [Skill compatibility](SKILL_COMPATIBILITY.md) | Historical iteration 12 audit of five Dutch editions and the schema then in use |
| [Content publication](CONTENT_PUBLICATION.md) | Iteration 13 outcome, cloud acceptance links and CDN limitations |
| [Frontend publication](FRONTEND_PUBLICATION.md) | Iteration 14 workflow, deployment configuration and acceptance status |
| [Telegram acceptance](TELEGRAM_ACCEPTANCE.md) | Iteration 16 complete within agreed limits: AC matrix, local/HTTP checks and user-reported iPhone/iPad acceptance; exact versions/Android/real midnight excluded |
| [Telegram integration](TELEGRAM_INTEGRATION.md) | Iteration 15 implementation, BotFather setup, SDK tests and user-confirmed iOS checks |

Current Content Repository reports are maintained separately:

- [Content compatibility](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/blob/main/docs/CONTENT_COMPATIBILITY.md).
- [Pages acceptance](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/blob/main/docs/PAGES_ACCEPTANCE.md).

Do not treat old test counts, fixture datasets or technical checks that were open
at the time as the current project status. Record a new check separately from
historical reports. The old machine-readable iteration 12 snapshot has been removed;
its Markdown report is retained. Public content availability does not
establish publication of the frontend itself or operation in physical Telegram.

Documentation prose is in English. Original edition titles retain their source
language. SVG stories and example content retain their source language. Update SVGs when
needed to reflect approved behaviour; they remain illustrative references rather
than implementation or acceptance evidence.
