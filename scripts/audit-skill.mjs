// Read-only audit of external Skill/content repositories. Output is written only
// to an OS temporary directory, which is removed after verification.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer as createHttpServer } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, readdir, copyFile, rm, lstat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join, relative, dirname } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const [skillArgument, contentArgument] = process.argv.slice(2)
if (!skillArgument || !contentArgument || process.argv.length !== 4) {
  throw new Error('Usage: node scripts/audit-skill.mjs <skill-root> <content-root>')
}
const skill = resolve(skillArgument)
const content = resolve(contentArgument)
const root = fileURLToPath(new URL('../', import.meta.url))
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const json = async (path) => JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''))
const levels = ['A0', 'A1', 'A2', 'B1', 'B2']
const report = { sources: {}, languages: [], stories: [], probes: [] }
// Record source versions without embedding historical texts in the frontend.
for (const [label, path] of Object.entries({
  skill: join(skill, 'SKILL.md'),
  contract: join(skill, 'openapi.yaml'),
  contentValidator: join(content, 'scripts/validate.mjs'),
  generator: join(content, 'scripts/generate-manifest.mjs'),
  clientValidator: join(root, 'src/utils/validation.ts'),
  config: join(content, 'config/app.json'),
}))
  report.sources[label] = hash(await readFile(path))

// Check the WebP RIFF container, chunk boundaries and encoded canvas size.
// This is not a full pixel decoder; visual decoding is a separate manual check.
function webp(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
  let dimensions
  for (let offset = 12; offset < bytes.length;) {
    assert.ok(offset + 8 <= bytes.length, 'truncated WebP chunk')
    const type = bytes.toString('ascii', offset, offset + 4)
    const length = bytes.readUInt32LE(offset + 4)
    const start = offset + 8
    assert.ok(start + length + (length % 2) <= bytes.length, 'truncated WebP payload')
    if (type === 'VP8X') {
      assert.ok(length >= 10)
      dimensions = [bytes.readUIntLE(start + 4, 3) + 1, bytes.readUIntLE(start + 7, 3) + 1]
    } else if (type === 'VP8 ' && !dimensions) {
      assert.ok(length >= 10)
      assert.equal(bytes.subarray(start + 3, start + 6).toString('hex'), '9d012a')
      dimensions = [bytes.readUInt16LE(start + 6) & 0x3fff, bytes.readUInt16LE(start + 8) & 0x3fff]
    } else if (type === 'VP8L' && !dimensions) {
      assert.ok(length >= 5)
      assert.equal(bytes[start], 0x2f)
      const bits = bytes.readUInt32LE(start + 1)
      dimensions = [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]
    }
    offset = start + length + (length % 2)
  }
  assert.ok(
    dimensions?.every((dimension) => dimension > 0),
    'missing WebP dimensions',
  )
  return dimensions
}

const scratch = await mkdtemp(join(tmpdir(), 'history-skill-audit-'))
let vite
let http
try {
  const { build } = await import(pathToFileURL(join(content, 'scripts/generate-manifest.mjs')).href)
  const { validateStory } = await import(pathToFileURL(join(content, 'scripts/validate.mjs')).href)
  const originals = new Map()
  async function snapshot(source, target) {
    const stat = await lstat(source)
    assert.ok(stat.isFile() && !stat.isSymbolicLink(), 'expected ordinary source file: ' + source)
    originals.set(source, hash(await readFile(source)))
    await mkdir(dirname(target), { recursive: true })
    await copyFile(source, target)
  }
  await snapshot(join(content, 'config/app.json'), join(scratch, 'config/app.json'))
  for (const language of await readdir(join(skill, 'stories'), { withFileTypes: true })) {
    assert.ok(language.isDirectory() && !language.isSymbolicLink(), 'expected language directory')
    const languageRoot = join(skill, 'stories', language.name)
    await snapshot(
      join(languageRoot, 'language.json'),
      join(scratch, 'stories', language.name, 'language.json'),
    )
    report.languages.push({
      code: language.name,
      sha256: hash(await readFile(join(languageRoot, 'language.json'))),
    })
    for (const edition of await readdir(languageRoot, { withFileTypes: true })) {
      if (edition.name === 'language.json') continue
      assert.ok(edition.isDirectory() && !edition.isSymbolicLink(), 'expected edition directory')
      const directory = join(languageRoot, edition.name)
      const value = await json(join(directory, 'story.json'))
      // Uses the publication validator, including path/date/language checks.
      validateStory(value, language.name, edition.name, directory)
      for (const name of ['story.json', value.image]) {
        await snapshot(
          join(directory, name),
          join(scratch, 'stories', language.name, edition.name, name),
        )
      }
      report.stories.push({
        language: language.name,
        date: edition.name,
        jsonSha256: hash(await readFile(join(directory, 'story.json'))),
        imageSha256: hash(await readFile(join(directory, value.image))),
        imageBytes: (await readFile(join(directory, value.image))).length,
        dimensions: webp(await readFile(join(directory, value.image))),
        credit: value.imageCredit,
        sources: value.sources.length,
      })
    }
  }
  assert.ok(report.stories.length, 'no real stories found')
  const built = await build(scratch)
  assert.equal(built.storyCount, report.stories.length)
  // Publication must preserve exact JSON and image bytes, not just selected fields.
  for (const file of built.files) {
    assert.deepEqual(
      await readFile(join(scratch, 'dist', file.target)),
      await readFile(file.source),
    )
  }
  vite = await createServer({
    configFile: false,
    root,
    logLevel: 'silent',
    optimizeDeps: { noDiscovery: true },
    resolve: { alias: { '@': join(root, 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
  })
  const { parseStory } = await vite.ssrLoadModule('/src/utils/validation.ts')
  const { createContentService } = await vite.ssrLoadModule('/src/services/content.ts')
  // Serve only the already verified output. Real fetch + HTTP client + parsers,
  // on a random loopback port, without touching the running content server.
  const resources = new Map()
  for (const name of [
    'config/app.json',
    'manifest.json',
    ...built.files.map((file) => file.target),
  ]) {
    resources.set('/' + name.replaceAll('\\', '/'), await readFile(join(scratch, 'dist', name)))
  }
  http = createHttpServer((request, response) => {
    const bytes = resources.get(request.url)
    response.writeHead(bytes ? 200 : 404, {
      'Content-Type': request.url.endsWith('.json') ? 'application/json' : 'image/webp',
      'Cache-Control': 'no-store',
    })
    response.end(bytes)
  })
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  const base = `http://127.0.0.1:${http.address().port}/`
  const service = createContentService(base)
  await service.loadConfig()
  const manifest = await service.loadManifest()
  let questions = 0
  for (const edition of report.stories) {
    const { language, date } = edition
    assert.ok(manifest.languages.find((item) => item.code === language)?.dates.includes(date))
    const original = await json(join(skill, 'stories', language, date, 'story.json'))
    const parsed = await service.loadStory(language, date)
    assert.deepEqual(parsed, original, 'client must preserve all fields of current samples')
    assert.deepEqual(parsed.imageCredit, edition.credit)
    for (const level of levels) {
      for (const question of parsed.levels[level].quiz) {
        assert.equal(new Set(question.options).size, 4, 'Skill requires unique options')
        assert.ok(question.options[question.correctIndex])
        questions++
      }
    }
    const image = await fetch(service.imageUrl(language, date, parsed.image))
    assert.equal(image.status, 200)
    assert.equal(hash(Buffer.from(await image.arrayBuffer())), edition.imageSha256)
  }
  // Synthetic copies expose schema boundaries without modifying real content.
  const sample = await json(
    join(skill, 'stories', report.stories[0].language, report.stories[0].date, 'story.json'),
  )
  const probes = [
    [
      'regional-language',
      (value) => {
        value.language = 'en-GB'
      },
      false,
    ],
    [
      'different-image-name',
      (value) => {
        value.image = 'replacement.png'
      },
      true,
    ],
    [
      'credit-without-url',
      (value) => {
        delete value.imageCredit.url
      },
      true,
    ],
    [
      'additional-field',
      (value) => {
        value.extension = 'test'
      },
      true,
    ],
    [
      'duplicate-options',
      (value) => {
        value.levels.A0.quiz[0].options[1] = value.levels.A0.quiz[0].options[0]
      },
      true,
    ],
    [
      'credential-source-url',
      (value) => {
        const url = new URL('https://example.com/source')
        url.username = 'example'
        url.password = 'example'
        value.sources[0].url = url.href
      },
      false,
    ],
    [
      'wrong-path-date',
      (value) => {
        value.date = '2026-01-01'
      },
      false,
    ],
    [
      'missing-level',
      (value) => {
        delete value.levels.B2
      },
      false,
    ],
    [
      'invalid-correct-index',
      (value) => {
        value.levels.A0.quiz[0].correctIndex = 4
      },
      false,
    ],
  ]
  for (const [name, change, accepted] of probes) {
    const value = structuredClone(sample)
    change(value)
    // Keep the requested language aligned for regional-tag probe only.
    const language = name === 'regional-language' ? value.language : sample.language
    for (const validate of [
      () => validateStory(value, language, sample.date, name),
      () => parseStory(value, { language, date: sample.date }),
    ]) {
      if (accepted) assert.doesNotThrow(validate, name)
      else assert.throws(validate, undefined, name)
    }
    report.probes.push({ name, publicationValidator: accepted, clientValidator: accepted })
  }
  for (const [path, digest] of originals)
    assert.equal(hash(await readFile(path)), digest, 'source changed during audit')
  report.questions = questions
  report.result = 'pass'
  console.log(JSON.stringify(report, null, 2))
} finally {
  if (http)
    await new Promise((done, reject) => http.close((error) => (error ? reject(error) : done())))
  await vite?.close()
  // Restrict recursive removal to the exact temporary child created above.
  const child = relative(resolve(tmpdir()), resolve(scratch))
  assert.ok(
    child.startsWith('history-skill-audit-') && !child.includes('/') && !child.includes('\\'),
  )
  await rm(scratch, { recursive: true, force: true })
}
