# Iteration 14 — frontend publication

## Deployment configuration

The public frontend repository is `voylenkong/de-geschiedenis-van-de-dag-fe`; its
default branch is `master`. The application is published at
[History of the Day](https://voylenkong.github.io/de-geschiedenis-van-de-dag-fe/).
Cloud and browser acceptance completed on 9 December 2026 as recorded below.

The workflow is [.github/workflows/publish.yml](../.github/workflows/publish.yml).
It runs on pull requests and pushes to master, and on manual dispatch. The build
uses Node.js 24.15.0, npm ci, read-only Oxlint/ESLint, unit tests, type checking and
the Vite production build. External Skill checkouts are not required in CI; the
two opt-in corpus tests are skipped when HISTORY_SKILL_ROOT is unset.

PAGES_BASE_PATH is derived from the repository name and supplied to vite.config.ts.
It is a build-process environment variable, defaulting to `/` when unset, so local
development retains its existing URL. It is not a user or content setting.

Set the repository Actions variable `VITE_CONTENT_BASE_URL` to:

```text
https://voylenkong.github.io/de-geschiedenis-van-de-dag-content/
```

This is a public variable, not a secret. The workflow fails when it is missing.
The artifact check requires HTTPS content, the configured URL in the bundle,
correct Pages paths and only the expected frontend files. It rejects local server
URLs, unexpected public files and symlinks. No content corpus, environment files,
source code or source maps are uploaded with the application.

Only a successful master build may upload the `frontend-pages` artifact and deploy
it. Pull requests never deploy. The deploy job requires the build job and owns
Pages/OIDC write permissions; the build job has contents-read permission only.
Deployment uses the separately named `frontend-pages` environment. Active workflow
runs are not cancelled halfway through publication.

GitHub Pages must use GitHub Actions as its publishing source. The workflow checks
existing Pages configuration rather than automatically changing repository
visibility or provisioning Pages with a personal token. No personal token is stored
in the workflow, build environment or application bundle.

## Reproduce the Pages build locally

Run from the frontend root with installed dependencies:

```powershell
$env:VITE_CONTENT_BASE_URL = 'https://voylenkong.github.io/de-geschiedenis-van-de-dag-content/'
$env:PAGES_BASE_PATH = '/de-geschiedenis-van-de-dag-fe/'
try {
    npm.cmd run build
    node scripts/verify-frontend-build.mjs dist $env:PAGES_BASE_PATH $env:VITE_CONTENT_BASE_URL
    npm.cmd run preview -- --host 127.0.0.1 --port 4174 --strictPort
} finally {
    Remove-Item Env:PAGES_BASE_PATH
    Remove-Item Env:VITE_CONTENT_BASE_URL
}
```

Open `http://127.0.0.1:4174/de-geschiedenis-van-de-dag-fe/`. Stop your preview process
with Ctrl+C. Use a separate terminal for these temporary build settings; the example
clears them afterwards. It does not edit `.env.local` or start a content server.
For ordinary development, start Vite with PAGES_BASE_PATH unset.

Content/configuration updates at the same URL are independent of frontend builds.
The app loads them at startup or a successful refresh. Changing the baked-in content
base URL or Pages base path requires a new frontend build. Native Telegram and
CloudStorage remain iterations 15–16.

## Recorded local checks — 9 December 2026

- Pages-path production build and type checking passed on Node.js 26.14.0/npm 11.21.3.
- The artifact verifier accepted index.html, favicon.ico and the hashed JS/CSS files.
  Negative probes rejected a wrong base, local content URL, a different bundled
  content URL and an unexpected `.env` file in a temporary build copy.
- The ordinary unit suite passed 273 tests; two opt-in external-corpus tests were
  explicitly skipped, matching a standalone CI checkout.
- Oxlint/ESLint without fixes passed; workflow YAML parsed successfully.
- After the negative URL fixtures were updated, the same unit suite and build
  passed again. The external audit passed on eight editions and 120 questions;
  both validators still rejected the intentionally credential-bearing URL.
- The mandatory staged secret check initially rejected three literal example
  credential URLs in negative tests/audit probes. Those examples now use the
  standard URL API with public example values; rejection coverage is retained.
  The scanner was not changed or bypassed. The complete candidate passed using a
  temporary Git index; the user's actual index was left unchanged.
- The production preview on port 4174 was checked in an isolated Chrome context
  at 390 × 844: first launch without selections, two languages/A1, Save, today's
  feed, Reader, Large persisted, Quiz/result 3/3, archive, Calendar, refresh back
  to today and reload. The two images loaded; no horizontal overflow or console
  errors were observed. Config, manifest and stories came from the published
  content URL over HTTPS. This is local production-preview acceptance, not public
  frontend acceptance.

## Cloud setup

On 9 December 2026 the frontend repository was private, with master as its default
branch and no Pages site. Actions were enabled. The public content URL was created
as the repository Actions variable VITE_CONTENT_BASE_URL.

Creating a Pages site with `build_type: workflow`, without changing repository
visibility, returned HTTP 422: "Your current plan does not support GitHub Pages
for this repository." The user subsequently explicitly approved making this
frontend repository and its Git history public. Visibility was changed to public,
Pages was enabled with HTTPS and build_type workflow, and the frontend-pages
environment was restricted to deployments from master. The existing content URL
variable was retained. The initial workflow deployment succeeded.

## Cloud acceptance — completed 9 December 2026

- Application commit: [6f25c4c](https://github.com/voylenkong/de-geschiedenis-van-de-dag-fe/commit/6f25c4cb3fdf396d5fe3ef900db76bdd8b1ee45f).
- Workflow: [48292005709](https://github.com/voylenkong/de-geschiedenis-van-de-dag-fe/actions/runs/48292005709), build and deploy both succeeded.
- Runner used Node.js 24.15.0. Cloud logs confirm 273 tests passed and the two
  external-corpus tests were skipped deliberately; lint, type checking, build
  and artifact verification passed. npm ci reported zero vulnerabilities in that run.
- Artifact `frontend-pages`, ID 16279620734, was downloaded from this exact run.
  Every public file matched its artifact bytes and MIME over HTTPS. The local
  production build also matched these four files. No cache-busting query was used.
- `.env`, `.env.local`, `.git/config`, `src/main.ts`, `package.json`, the secret
  scanner, frontend `manifest.json` and frontend `config/app.json` returned 404.
  Application content is served by the separate content site.

| Public file | Bytes | SHA-256 |
| --- | ---: | --- |
| index.html | 631 | `7d11d08442e3d6b1d967e50a4592e0fcc470cd5a94f179d10a8663f55a7aac48` |
| favicon.ico | 4286 | `db74ab0b78338c1f778f8398c45f4103c99aea0e845a3118a7750b4eeafd3445` |
| assets/index-BHab5Yrf.css | 21691 | `58736857ce224a8db1de76b82cb09088e299fb4753f2ea1af252b0eeb83f6a45` |
| assets/index-CE4KhixX.js | 115061 | `8a1c6bf0e158a640382fadb5de0335183248d73656ad2445b02beb9d11d12a98` |

Pages returned `Cache-Control: max-age=600`. These observations establish this
snapshot at the checked edge, not instantaneous global CDN propagation.

### Published browser scenario

An isolated Chrome context opened the public URL with empty storage. Checks used
390 × 844 light, 320 × 740 dark and 1440 × 1000 light viewports.

1. First launch showed Settings with no languages selected and Save disabled.
2. English and Nederlands initially received A1; nl was changed to B2 before Save.
   The feed showed en=A1 and nl=B2 with real HTTPS stories and images.
3. Archive navigation opened 8 December. Reader displayed its English A1 story,
   About, full sources and image credit. Large was saved.
4. Quiz required an answer before Next. Opening and cancelling the exit dialog
   retained the selected answer. Completing the quiz showed 3/3 with correct
   answers; Back to stories preserved the 8 December archive date.
5. Refresh returned to today and fetched configuration, manifest and required
   story JSON from the independent content site. Reload reopened Stories on today
   with en=A1, nl=B2 and Large preserved. Storage contained only preferences,
   not the archive date, quiz attempt or result.

Both story images loaded. No console errors or horizontal overflow were observed;
no Service Worker was registered. Screenshots and temporary tooling remain in
ignored logs rather than the public artifact. User browser storage was not changed.

### Content/configuration refresh without a frontend rebuild

In that isolated public-site tab only, a temporary fetch wrapper supplied a copy
of the real config/manifest representing an older snapshot: a different app name
and no 9 December editions. Refresh applied that copy and showed empty today.
The wrapper was then removed. A second refresh fetched the actual Pages JSON,
restored the real app name and displayed both 9 December stories. The application
JavaScript URL and bytes remained unchanged, and the final reload used ordinary
fetch with no wrapper.

This verifies the deployed client's update behaviour against real published
content. It is a controlled browser test, not a second content deployment or a
claim that a new public story was authored during this acceptance. Actual
independent content publication/catalogue changes were checked in
[iteration 13](CONTENT_PUBLICATION.md). Content source files and public content
were not modified in iteration 14.

Iteration 14 is complete for web publication (AC-01/14/18/19 and the frontend URL
part of T-02). Physical Telegram, CloudStorage and native gestures remain T-04 and
iterations 15–16. The previously recorded editorial content issue remains outside
this deployment. Iteration 14 is also marked complete in IMPLEMENTATION_PLAN.md.
The user clarified that leaving the plan unchanged applied only to the earlier
structural audit; completed implementation iterations must be recorded in it.

## Sources

- [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
- [Vite project Pages base paths](https://vite.dev/guide/static-deploy.html#github-pages).
