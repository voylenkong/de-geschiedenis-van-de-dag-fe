// Verify the actual Vite output before uploading it to GitHub Pages.
import assert from 'node:assert/strict'
import { lstat, readdir, readFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'

const [directory, base, contentBase] = process.argv.slice(2)
assert.ok(
  directory && base && contentBase,
  'Usage: node scripts/verify-frontend-build.mjs <dist> <base-path> <content-url>',
)
assert.match(
  base,
  /^\/(?:[A-Za-z0-9._-]+\/)*$/,
  'Expected an absolute base path with a trailing slash',
)
const content = new URL(contentBase)
assert.equal(content.protocol, 'https:', 'Published content must use HTTPS')
assert.ok(
  !content.username && !content.password && !content.search && !content.hash,
  'Content URL must not contain credentials, query or fragment',
)
assert.ok(
  !['localhost', '127.0.0.1', '[::1]'].includes(content.hostname),
  'Content must be publicly hosted',
)

const root = resolve(directory)
const files = []
async function visit(path = '') {
  for (const entry of await readdir(join(root, path))) {
    const relative = path ? path + '/' + entry : entry
    const info = await lstat(join(root, relative))
    assert.ok(!info.isSymbolicLink(), 'Deployment must not contain links: ' + relative)
    if (info.isDirectory()) {
      assert.equal(relative, 'assets', 'Unexpected deployment directory: ' + relative)
      await visit(relative)
    } else {
      assert.ok(info.isFile(), 'Unexpected deployment entry: ' + relative)
      assert.match(
        relative,
        /^(?:index\.html|favicon\.ico|assets\/[A-Za-z0-9_-]+\.(?:js|css))$/,
        'Unexpected public file: ' + relative,
      )
      files.push(relative)
    }
  }
}
await visit()
assert.ok(
  files.includes('index.html') && files.includes('favicon.ico'),
  'Missing entry page or icon',
)
const html = await readFile(join(root, 'index.html'), 'utf8')
const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1])
assert.ok(references.length, 'Entry page has no resource references')
for (const reference of references) {
  if (reference.startsWith('https://')) continue
  assert.ok(reference.startsWith(base), 'Resource is outside the Pages path: ' + reference)
  assert.ok(files.includes(reference.slice(base.length)), 'Missing entry resource: ' + reference)
}
const scripts = files.filter((path) => path.endsWith('.js'))
assert.ok(scripts.length, 'Missing application JavaScript')
const javascript = (
  await Promise.all(scripts.map((path) => readFile(join(root, path), 'utf8')))
).join('\n')
assert.ok(javascript.includes(contentBase), 'Build does not contain the configured content URL')
assert.ok(
  !/https?:\/\/(?:localhost|127\.0\.0\.1)(?=[:/])/.test(javascript),
  'Production JavaScript contains a local server URL',
)
console.log(JSON.stringify({ result: 'pass', base, contentBase, files: files.sort() }, null, 2))
