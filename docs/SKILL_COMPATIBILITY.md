# T-01 — historical Skill compatibility audit, iteration 12

This report preserves one specific snapshot: five Dutch editions and the schema
available during iteration 12. It does not describe the current Content Repository
corpus or today's Skill contract. The recorded test counts have not been
retroactively updated. The machine-readable snapshot was removed during documentation
cleanup; the historical findings remain in this Markdown report.

Six nl/en editions were checked later, and the Skill schema moved to ISO 639-1,
so the old BCP 47 difference no longer applies. Subsequent evidence is in the
[Content Repository audit](https://github.com/voylenkong/de-geschiedenis-van-de-dag-content/blob/main/docs/CONTENT_COMPATIBILITY.md)
and [content publication report](CONTENT_PUBLICATION.md). Frontend publication and
physical Telegram remain separate stages. See the [documentation index](README.md).

Checked locally on 8 December 2026. The five nl editions dated 4–8 December in that
snapshot were compatible with the Content Repository generator and client.
Iteration 12 was completed. The Skill/application contracts were not equivalent;
the differences below did not change agreed requirements.

## Materials and reproduction

The source SKILL.md and openapi.yaml (OpenAPI 3.1.1, info.version 1.0.0),
stories/nl/language.json, all five story.json files and their image.webp files were
read. Checks used the existing Content Repository scripts/validate.mjs and
scripts/generate-manifest.mjs, frontend src/utils/validation.ts, HTTP services
and components.

The paths below describe the checked local machine. The script accepts arbitrary
paths to the external repositories without binding business logic to their names.
From the frontend root, with dependencies installed and Node.js available:

```powershell
node scripts/audit-skill.mjs ..\de-geschiedenis-van-de-dag-skill ..\de-geschiedenis-van-de-dag-content
$env:HISTORY_SKILL_ROOT = (Resolve-Path ..\de-geschiedenis-van-de-dag-skill).Path
npm.cmd run test:unit -- --run
Remove-Item Env:HISTORY_SKILL_ROOT
npm.cmd run build
```

The script copies real materials and the existing content configuration into an OS
temporary directory, runs the actual generator, starts a temporary HTTP server on
a random loopback port, and loads the result using the actual client service.
JSON/images are compared byte for byte; client models are compared with the full
source JSON. After checking, the server closes and temporary files are removed.
Source repositories and the running local content server remain unchanged.

The audit originally recorded SHA-256 values for source contracts, validators,
configuration, language.json, story JSON and images, including its authors'
uncommitted changes. That machine-readable snapshot is no longer retained here.
Exact file hashes cannot be recovered from this report alone. Repeat the audit
against the required source revision when file-level evidence is needed.

skill-content.spec.ts reads the external corpus only when HISTORY_SKILL_ROOT is
set. Otherwise its two integration tests are explicitly skipped, so ordinary CI
does not require an external clone. A supplied invalid path or empty/damaged corpus
fails the checks. Real texts/images were not copied into the frontend or bundled
in its production build.

## Audited editions

| Date | Image | WebP bytes | Sources |
| --- | --- | ---: | ---: |
| 2026-12-04 | Nijenbeek castle, 1200 × 900 | 192762 | 10 |
| 2026-12-05 | Johanna on horseback, 431 × 410 | 39494 | 8 |
| 2026-12-06 | Gay-Lussac and Biot in a balloon, 757 × 1000 | 194158 | 5 |
| 2026-12-07 | Hogarth's satirical engraving, 750 × 615 | 198808 | 7 |
| 2026-12-08 | Drawing of a boy bishop, 360 × 500 | 53014 | 8 |

The last edition in that snapshot was “De bisschop en zijn duiveltjes”. Another
previously inspected version for 8 December is not the result of this audit.

For every edition, checks covered version 1, language/calendar date agreement with
the path, required fields, all A0–B2 levels, three questions per level, four nonempty
options, and an integer correctIndex from 0 to 3. All 75 questions had four distinct
options, as required by the Skill. Sources had nonempty full titles and HTTP/HTTPS
URLs. All five images had nonempty imageCredit.text and a link.

The generator created a manifest with one active language and all five dates.
The client loaded config, manifest, every story and image through HTTP. All fields
were preserved, including description, sources, level texts and attribution.
This did not replace testing an English corpus: no real en editions were included
in the checked snapshot.

RIFF/WEBP signature, container size, chunk boundaries and dimensions were checked.
All five files were also decoded and visually inspected. Their stated illustration
types were a later engraving of a place, historical illustration, engraving,
satire and manuscript drawing. The application did not present them as photographic
proof of events. Attribution retained the authors' supplied collection, rights,
cropping and conversion information.

Component tests covered all 25 levels: title, text, moral, description, full source
titles/URLs and credit text/URL. With sources=false, historical sources disappeared
but image credit/link remained. Quiz displayed all 75 questions, preserved the
four options' order and emitted the original answer index.

## Contract differences in the historical snapshot

The source OpenAPI was read directly. This compares its constraints/descriptions;
it is not automatic validation against an OpenAPI metaschema or YAML Schema validator.
Both existing application validators checked the actual JSON. Neither the Skill
nor those validators was changed during the audit.

| Area | Original Skill / openapi.yaml | Requirements and both application validators | Finding |
| --- | --- | --- | --- |
| Language | Description required BCP 47; machine constraints only minLength 2 and a non-whitespace pattern | Lowercase ISO 639-1 only | nl compatible; client/publication rejected en-GB |
| Image filename | const: image.webp | Safe filename from image, with a supported extension | All samples compatible; application accepted replacement.png, outside the Skill contract |
| Attribution | imageCredit optional; text and url required when present | imageCredit and its URL optional; text required when present | All samples had a URL; application accepted its omission |
| Extra fields | additionalProperties: false on all objects | Compatible additional fields ignored | Samples had no extras; an extension did not prove Skill compatibility |
| Options | Four, with uniqueItems: true | Four nonempty strings, no uniqueness constraint | All 75 questions met the stricter Skill rule |
| URL | format uri and case-sensitive pattern ^https?:// | URL parsing, HTTP/HTTPS, embedded credentials rejected | Skill machine schema did not separately prohibit credentials; application rejected them |

Synthetic copies exercised both validators on a regional language tag, another
image name, credit without a URL, an extra field, repeated options and a URL with
credentials. Both also rejected path/date disagreement, missing B2 and correctIndex=4.
These copies were not published and did not modify real files. Skill constraints
in the table were established from the source rather than by running its machine
validator. The audit did not add application option-uniqueness requirements.

The five audited editions fell within the compatible intersection. Arbitrary
future Skill output required the same check before publication. Regional tags and
renaming replacement images required explicit compatibility checks; no automatic
renaming, language conversion or silent contract change was introduced.

## Checks and limitations

- Generator/HTTP-client audit: 5 editions, 25 levels, 75 questions and 9 boundary
  scenarios on both validators passed.
- Unit/component suite with external corpus: 275 tests in 19 files passed.
- Production build, type-check, Oxlint and ESLint without --fix passed.
- Content Repository: npm.cmd run validate checked 6 test editions / 2 active
  languages; npm.cmd test passed 25 tests, including publication rejection on error.

These were structural/local integration checks. Historical accuracy, CEFR quality,
semantic uniqueness of the correct answer, image reuse rights and external-source
availability were not re-established. Public Domain notices came from source
metadata, not a new rights determination by the application. Links were preserved
without abbreviation.

At that point the running Content Repository still used test content and real
materials had not been published. This audit did not check Pages/CDN or physical
Telegram. T-01 was complete for that corpus; content portions of T-02/T-03 were
completed later in [iteration 13](CONTENT_PUBLICATION.md). T-04 remains physical
Telegram verification. This document retains the historical findings, not the
removed machine-readable evidence.
