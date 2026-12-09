# Iteration 14 — frontend publication

## Deployment configuration

The frontend repository is `voylenkong/de-geschiedenis-van-de-dag-fe`; its current
default branch is `master`. The intended project Pages URL is
`https://voylenkong.github.io/de-geschiedenis-van-de-dag-fe/`.
An intended URL is not evidence that the site is already published.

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
variable was retained. The initial workflow deployment is still pending below.

Cloud deployment, exact artifact comparison and browser acceptance are recorded
below only after they have actually completed. The implementation plan remains
unchanged at the user's request; incomplete acceptance must not be checked off.

## Sources

- [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
- [Vite project Pages base paths](https://vite.dev/guide/static-deploy.html#github-pages).
