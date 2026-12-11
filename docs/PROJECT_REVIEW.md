# Frontend consistency review — 9 December 2026

This review covers the current local frontend working tree, its configuration,
documentation and integration with available local content. It does not publish
either repository or replace earlier acceptance reports.

It was completed before iteration 14 publication. See [frontend publication](FRONTEND_PUBLICATION.md)
for the subsequent cloud deployment and public browser acceptance.

Subsequent documentation update, 11 December 2026: the implementation plan is now
tracked in Git and available in fresh clones. The observations below describe
the earlier review; its original ignore-policy decision has been superseded.

## Corrections

- Vitest was discovering temporary Content Repository test copies under the
  Git-ignored `logs/` directory. Two unrelated suites failed on missing imports
  although the application tests passed. Exclude `logs/**` from Vitest discovery
  and ESLint traversal without deleting the temporary material.
- AGENTS.md now distinguishes the required future CloudStorage integration from
  the current localStorage implementation.
- REQUIREMENTS.md section 11 no longer describes an empty Vue starter or an
  undetermined Node.js version. Its environment summary now matches package.json
  and the recorded project state. Product behaviour and schema versions did not change.

## Verification

| Check | Result |
| --- | --- |
| Node.js / npm | 26.14.0 / 11.21.3; compatible with engines |
| `npm.cmd ls --depth=0` | Passed; installed top-level dependencies satisfy package.json |
| package-lock.json root metadata | Matches package.json name, version, dependencies, devDependencies and engines |
| `npm.cmd run type-check` after configuration changes | Passed |
| `npm.cmd run build` | Passed, including vue-tsc and Vite production output |
| `npm.cmd run test:unit -- --run` with HISTORY_SKILL_ROOT | 275 tests passed in 19 files, no skipped corpus tests |
| Oxlint and ESLint, without fixes | Passed after excluding temporary logs |
| `node scripts/audit-skill.mjs <skill-root> <content-root>` | Passed on eight current external editions, 40 levels and 120 questions |
| SVG parsing | All 10 design references and the source logo parsed successfully |
| Local HTTP | Frontend URL on port 5174 and content config/manifest on port 8080 returned HTTP 200 |

The external audit copied content into an OS temporary directory, ran publication
and client validators, fetched story JSON/images through HTTP, checked image
container structure/dimensions and compared source hashes before/after. It did
not edit the Skill or Content Repository, re-establish image rights/historical
truth, or perform a new visual image-decoding review.

The running local content server allows `http://127.0.0.1:5174`, with JSON response
`Cache-Control: no-store`. A probe from origin 5173 received no CORS permission;
this matches its current server configuration. Starting a frontend on 5173 requires
restarting that server with the matching FRONTEND_ORIGIN, as documented in README.

No new browser acceptance was completed: the IDE-provided Chrome CLI reported
that Node.js was missing from its PATH, despite successful project Node.js commands.
The user explicitly chose to finish this review without new browser acceptance;
no further browser-tool diagnosis was performed. Earlier browser evidence remains
historical evidence only.

## Content issue outside the frontend

The local Content Repository editions `stories/nl/2026-12-09/story.json` and
`stories/en/2026-12-09/story.json` both tell the Seville costume legend. Their
titles, descriptions and A1 opening paragraphs closely correspond across the
two languages, indicating translated versions of the same story. They also use
identical image bytes. This conflicts with REQUIREMENTS.md section 2, which calls
for independent stories rather than translations across languages.

Structural validation and all client tests pass because this is an editorial
constraint, not a JSON-shape check. The authoring Skill/Content Repository needs
to resolve it by supplying independent content under the agreed requirement.
This frontend review does not rewrite user-authored stories, generate replacements
or change the product requirement to legitimise the mismatch. No claim is made
about the current public version of those editions; cloud content was not rechecked.

## Documentation and working-tree checks

All 58 local Markdown links resolved, changed Markdown parsed successfully and
`git diff --check` passed. A file-hash inventory confirmed that only the documented
configuration/documentation files changed; application source, tests, dependencies,
the existing ignore policy and the implementation plan were preserved.

## Implementation plan observations

IMPLEMENTATION_PLAN.md was inspected and left byte-for-byte unchanged.

- The iteration order and recorded completion through iteration 13 match the
  documented project state. Frontend publication and CloudStorage remain future
  work in iterations 14 and 15, respectively; this audit does not implement them.
- Historical iteration 12 evidence describes five Dutch editions; the corpus
  available during this review has eight nl/en editions. Historical iteration 13
  counts likewise describe its recorded publication, not today's corpus.
- The historical successful test runs do not establish that the current default
  command succeeds in a workspace containing later temporary test copies. This
  review found and fixed that discovery regression; the successful rerun above
  is the current evidence.
- The plan is ignored by Git. It is available locally but will not accompany a
  fresh clone unless that repository policy is changed deliberately. This review
  preserves the existing ignore rule.

Physical Telegram/CloudStorage/native gesture checks, frontend Pages publication
and a new cloud/CDN acceptance remain outside this local review. No dependency
updates, commits, pushes or deployments were performed.

## Follow-up consistency check - 11 December 2026

The implementation plan has been rewritten in English and is now tracked in Git.
Its status now includes iterations 14–16 and the accepted limitations of native
acceptance. Its checklists reflect the current shared feed date, Reader layout,
one completed quiz per language/date/level, separately saved scores, and feed-only
two-click image-credit disclosure. README and AGENTS references now describe the
tracked plan. Earlier observations about an ignored plan remain historical.

The review also incorporates the iteration 16 acceptance report and reconciles
its status with the requirements and documentation index. No application code,
dependencies or content sources changed in this follow-up.

Checks on Node.js 26.14.0 / npm 11.21.3:

- Unit tests: 331 passed; two opt-in external-corpus tests skipped.
- Production Pages build, including type checking, and artifact verifier passed.
- ESLint and Oxlint passed without fix options.
- package.json dependencies, devDependencies and engines match the lockfile root.
- All 101 checked local Markdown links resolve; SVG XML parses successfully.
- The plan contains English prose; `git diff --check` passes.

No new interactive browser or physical Telegram checks were performed during
this documentation review. The [iteration 16 report](TELEGRAM_ACCEPTANCE.md)
retains the user-approved limits: unknown exact native versions, no Android check
and no real midnight crossing. Historical corpus/CDN checks were not repeated.
