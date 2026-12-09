# Iteration 13 — content publication completed

See the [documentation index](README.md) for navigation. The runs and artifacts
below establish their recorded snapshots. This documentation revision is not a
new deployment or repeated runtime acceptance.

Cloud acceptance was completed on 8 December 2026 after the user explicitly
approved making the Content Repository public and publishing a temporary acceptance copy.

- Repository: https://github.com/voylenkong/de-geschiedenis-van-de-dag-content.
- Base URL: https://voylenkong.github.io/de-geschiedenis-van-de-dag-content/.
- [Manifest](https://voylenkong.github.io/de-geschiedenis-van-de-dag-content/manifest.json).
- [Detailed acceptance and Actions runs](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/blob/main/docs/PAGES_ACCEPTANCE.md).

All 14 files in the normal snapshot were compared with the exact downloaded
artifact: SHA-256, HTTPS, MIME and CORS *. The actual client loaded six stories
with no-store for JSON. GitHub Actions and the local suite passed 36 tests.
Source stories/config were unchanged; no fictional texts replaced real stories.

In a runner-only copy, en was disabled and B2 removed. Run
[48152195958](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/actions/runs/48152195958)
failed build as expected and skipped deployment. Previous public bytes and
generatedAt remained unchanged.

With the user's approval, run
[48152720285](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/actions/runs/48152720285)
published a temporary copy exercising removal, renaming, disabling, a new empty
fr language and a new filename for the same WebP. Ordinary URLs and the actual
client confirmed the changes without frontend changes. Run
[48153051249](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/actions/runs/48153051249)
restored all six source editions, nl/en and language names. The temporary image URL
then returned 404; normal resources returned 200 with their original SHA-256 values.

Pages returned Cache-Control: max-age=600 and Age: 0. Request no-store was verified;
it was not the server's response directive. Full catalog verification completed
within approximately 68 seconds after workflow completion; restored verification
within 54 seconds. These are observation upper bounds at one edge, including the
delay before checks, not a promise of immediate global CDN propagation.
No cache-busting query was used.

Content portions of T-02/T-03 and iteration 13 were completed. Iteration 14 and
physical Telegram T-04 had not started. The historical local-preparation report
below is preserved; its formerly open statuses do not describe current publication.

## Historical local preparation

On 8 December 2026, following the user's request to prepare locally, the local
portion was completed. At that stage, the GitHub repository, remote and Pages URL
were not selected and cloud acceptance remained open. Nothing had been committed,
pushed or published during that local-preparation task.

### Content Repository changes

The existing neighbouring de-geschiedenis-van-de-dag-content repository received:

- .github/workflows/publish.yml: PR checks; main validation, tests, build, dist-only
  artifact upload and a separate deployment dependent on build.
- scripts/verify-publication.mjs: artifact and HTTP-resource verification for MIME,
  CORS and SHA-256, recording observed cache headers.
- tests/publication.test.mjs: eight publication/failure checks.
- docs/PUBLISHING.md: GitHub connection steps, commands, CDN limits and then-pending
  cloud acceptance.
- README updates for actual commands and local preparation status.

The artifact contained only manifest, config, stories and referenced images for
active languages. Every language, including disabled ones, was checked. The workflow
had no partial deployment, pre-validation site cleanup, continue-on-error or
always() deployment. Deployment depended on successful build; PRs and manual runs
from another branch did not deploy.

Only deploy received Pages/OIDC permissions. A new push did not cancel an active
publication. Repository names/public URLs were not hardcoded into business logic.
core.hooksPath remained .githooks, and pre-commit checks stayed mandatory.
No commits or new clones occurred during local preparation.

Stories, language.json, config, source validators/generator, package.json and
lockfile were unchanged. The standard generator rebuilt local dist; test materials
were not replaced with real Skill stories at that phase. Frontend code/environment
were unchanged.

### Checks performed at that phase

Environment: Windows/PowerShell, Node.js 26.14.0, npm 11.21.3. CI selected Node.js
24.15.0, compatible with engines. Dependencies were not installed or updated.

From the Content Repository root:

~~~powershell
npm.cmd run validate
npm.cmd test
npm.cmd run build
node scripts/verify-publication.mjs http://127.0.0.1:8080 --origin http://127.0.0.1:5174
~~~

Results:

- validate/build: six test stories and two active languages passed.
- npm test: 33 passed, 0 failed, 0 skipped.
- All 14 files served by the running local HTTP server matched dist by SHA-256,
  returned HTTP 200 and correct MIME. CORS allowed origin 5174. JSON used no-store;
  images used public,max-age=3600. The checked dist had generatedAt
  2026-12-08T13:38:11.114Z.
- Removing B2 in a disabled-language fixture caused build rejection. Previous
  generatedAt and all HTTP-response hashes remained unchanged. This used a temporary
  test dataset, not edits to the running source stories.
- HTTP checks covered adding/removing a story, renaming/disabling/adding a language,
  and a new image filename with new bytes. Old resources were removed from the
  new snapshot; internal files were excluded.
- Publication verification rejected changed bytes, HTTP errors, incorrect MIME,
  missing permissive CORS and accidental source files in an artifact.
- New JS passed node --check; installed Prettier parsed YAML without new
  dependencies. That checked syntax, not GitHub Actions execution.

### Cloud checks open at the local-preparation phase

All four original cloud acceptance items were incomplete because public resources
did not yet exist. Local tests prepared AC-10–AC-12/AC-37 but did not replace AC-19
or actual Pages checks.

After selecting the GitHub repository, the remaining work was to enable Pages
Source: GitHub Actions, push checked sources, obtain a successful run/public URL,
and verify HTTPS/MIME/CORS, previous-publication preservation on rejected input,
catalog changes and CDN delay, including a new image filename.

verify-publication.mjs can check Pages using --dist with the exact unpacked artifact.
A new local build has another generatedAt and is not that run's reference. Request
no-store does not guarantee immediate CDN freshness. Pages response Cache-Control
is not controlled by the local server or a _headers file. The script does not
perform rollback or change the site.

At that earlier stage, T-02 repository names/URLs were unresolved; T-03 covered
local HTTP but not Pages/CDN; T-04 was untouched. Iteration 14 depended on finishing
cloud acceptance in 13. A locally ready workflow was not published content.

The workflow was checked against the
[official GitHub Pages documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
and the READMEs for [checkout](https://github.com/actions/checkout),
[setup-node](https://github.com/actions/setup-node),
[upload-pages-artifact](https://github.com/actions/upload-pages-artifact) and
[deploy-pages](https://github.com/actions/deploy-pages).
