import {
  FONT_SIZES,
  LEVELS,
  type AppConfig,
  type ImageCredit,
  type Manifest,
  type Preferences,
  type QuizQuestion,
  type Source,
  type Story,
  type StoryLevel,
} from '@/types/contracts'
import { isCalendarDate } from './dates'

export class ValidationError extends Error {
  constructor(
    public readonly path: string,
    message: string,
  ) {
    super(path + ': ' + message)
    this.name = 'ValidationError'
  }
}
export class UnsupportedSchemaVersionError extends ValidationError {
  constructor(path: string) {
    super(path + '.schemaVersion', 'unsupported schema version')
    this.name = 'UnsupportedSchemaVersionError'
  }
}
function fail(path: string, message: string): never {
  throw new ValidationError(path, message)
}
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function object(value: unknown, path: string): Record<string, unknown> {
  if (!isObject(value)) return fail(path, 'expected object')
  return value
}
function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) return fail(path, 'expected array')
  return value
}
function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) return fail(path, 'expected nonempty string')
  return value
}
function boolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') return fail(path, 'expected boolean')
  return value
}
function number(value: unknown, min: number, max: number, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    return fail(path, 'number outside ' + min + '..' + max)
  }
  return value
}
function integer(value: unknown, min: number, max: number, path: string): number {
  const result = number(value, min, max, path)
  if (!Number.isInteger(result)) return fail(path, 'expected integer')
  return result
}
function oneOf<T extends string | number>(value: unknown, values: readonly T[], path: string): T {
  const result = values.find((candidate) => candidate === value)
  if (result === undefined) return fail(path, 'unsupported value')
  return result
}
function version(value: Record<string, unknown>, path: string): 1 {
  if (value.schemaVersion !== 1) throw new UnsupportedSchemaVersionError(path)
  return 1
}
export function parseDate(value: unknown, path = 'date'): string {
  if (!isCalendarDate(value)) return fail(path, 'expected existing date YYYY-MM-DD')
  return value
}
// Standard ISO 639-1 membership, not a list of supported product languages.
const ISO6391 = new Set(
  'aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu'.split(
    ' ',
  ),
)
export function parseLanguageCode(value: unknown, path = 'language'): string {
  const code = text(value, path)
  if (!ISO6391.has(code)) return fail(path, 'expected ISO 639-1 code')
  return code
}
export function parseImageName(value: unknown, path = 'image'): string {
  const filename = text(value, path)
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(webp|png|jpg|jpeg|gif|svg|avif)$/i.test(filename)) {
    return fail(path, 'expected local image filename')
  }
  return filename
}
function httpUrl(value: unknown, path: string): string {
  const result = text(value, path)
  let parsed: URL
  try {
    parsed = new URL(result)
  } catch {
    return fail(path, 'invalid URL')
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    return fail(path, 'expected public HTTP/HTTPS URL')
  }
  return result
}
function unique<T>(values: T[], path: string): T[] {
  if (new Set(values).size !== values.length) return fail(path, 'duplicate values')
  return values
}

export function parseConfig(input: unknown): AppConfig {
  const p = 'config'
  const value = object(input, p)
  const schemaVersion = version(value, p)
  if (Object.prototype.hasOwnProperty.call(value, 'content'))
    return fail(p + '.content', 'obsolete configuration group')
  const app = object(value.app, p + '.app')
  const learning = object(value.learning, p + '.learning')
  const availableLevels = unique(
    array(learning.availableLevels, p + '.learning.availableLevels').map((level) =>
      oneOf(level, LEVELS, p + '.learning.availableLevels'),
    ),
    p + '.learning.availableLevels',
  )
  if (availableLevels.length !== LEVELS.length)
    return fail(p + '.learning.availableLevels', 'all A0-B2 levels required')
  const features = object(value.features, p + '.features')
  const appearance = object(value.appearance, p + '.appearance')
  const sizes = object(appearance.fontSizes, p + '.appearance.fontSizes')
  const fontSizes = {
    small: number(sizes.small, 12, 32, p + '.appearance.fontSizes.small'),
    medium: number(sizes.medium, 12, 32, p + '.appearance.fontSizes.medium'),
    large: number(sizes.large, 12, 32, p + '.appearance.fontSizes.large'),
  }
  if (!(fontSizes.small < fontSizes.medium && fontSizes.medium < fontSizes.large)) {
    return fail(p + '.appearance.fontSizes', 'sizes must increase')
  }
  const network = object(value.network, p + '.network')
  const maintenance = object(value.maintenance, p + '.maintenance')
  return {
    schemaVersion,
    app: {
      name: text(app.name, p + '.app.name'),
      defaultLocale: oneOf(app.defaultLocale, ['en'], p + '.app.defaultLocale'),
    },
    learning: {
      availableLevels,
      defaultLevel: oneOf(learning.defaultLevel, ['A1'], p + '.learning.defaultLevel'),
    },
    features: {
      archive: boolean(features.archive, p + '.features.archive'),
      quiz: boolean(features.quiz, p + '.features.quiz'),
      pullToRefresh: boolean(features.pullToRefresh, p + '.features.pullToRefresh'),
      sources: boolean(features.sources, p + '.features.sources'),
      fontSizeControl: boolean(features.fontSizeControl, p + '.features.fontSizeControl'),
    },
    appearance: {
      theme: oneOf(appearance.theme, ['auto', 'light', 'dark'], p + '.appearance.theme'),
      defaultFontSize: oneOf(
        appearance.defaultFontSize,
        FONT_SIZES,
        p + '.appearance.defaultFontSize',
      ),
      fontSizes,
    },
    network: {
      requestTimeoutMs: integer(
        network.requestTimeoutMs,
        1000,
        60000,
        p + '.network.requestTimeoutMs',
      ),
      retryAttempts: integer(network.retryAttempts, 0, 3, p + '.network.retryAttempts'),
    },
    maintenance: {
      enabled: boolean(maintenance.enabled, p + '.maintenance.enabled'),
      message: text(maintenance.message, p + '.maintenance.message'),
    },
  }
}

export function parseManifest(input: unknown): Manifest {
  const value = object(input, 'manifest')
  const schemaVersion = version(value, 'manifest')
  const generatedAt = text(value.generatedAt, 'manifest.generatedAt')
  if (
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(
      generatedAt,
    ) ||
    !isCalendarDate(generatedAt.slice(0, 10)) ||
    !Number.isFinite(Date.parse(generatedAt))
  ) {
    return fail('manifest.generatedAt', 'expected ISO timestamp with timezone')
  }
  const languages = array(value.languages, 'manifest.languages').map((raw, index) => {
    const p = 'manifest.languages[' + index + ']'
    const language = object(raw, p)
    return {
      code: parseLanguageCode(language.code, p + '.code'),
      name: text(language.name, p + '.name'),
      dates: unique(
        array(language.dates, p + '.dates').map((date) => parseDate(date, p + '.dates')),
        p + '.dates',
      ),
    }
  })
  unique(
    languages.map((language) => language.code),
    'manifest.languages',
  )
  return { schemaVersion, generatedAt, languages }
}

function parseQuestion(input: unknown, p: string): QuizQuestion {
  const value = object(input, p)
  const options = array(value.options, p + '.options')
  if (options.length !== 4) return fail(p + '.options', 'expected four options')
  return {
    question: text(value.question, p + '.question'),
    options: [
      text(options[0], p + '.options[0]'),
      text(options[1], p + '.options[1]'),
      text(options[2], p + '.options[2]'),
      text(options[3], p + '.options[3]'),
    ],
    correctIndex: oneOf(value.correctIndex, [0, 1, 2, 3], p + '.correctIndex'),
  }
}
function parseLevel(input: unknown, p: string): StoryLevel {
  const value = object(input, p)
  const quiz = array(value.quiz, p + '.quiz')
  if (quiz.length !== 3) return fail(p + '.quiz', 'expected three questions')
  return {
    title: text(value.title, p + '.title'),
    text: text(value.text, p + '.text'),
    moral: text(value.moral, p + '.moral'),
    quiz: [
      parseQuestion(quiz[0], p + '.quiz[0]'),
      parseQuestion(quiz[1], p + '.quiz[1]'),
      parseQuestion(quiz[2], p + '.quiz[2]'),
    ],
  }
}
function parseCredit(input: unknown): ImageCredit {
  const value = object(input, 'story.imageCredit')
  const result: ImageCredit = { text: text(value.text, 'story.imageCredit.text') }
  if (Object.prototype.hasOwnProperty.call(value, 'url'))
    result.url = httpUrl(value.url, 'story.imageCredit.url')
  return result
}
export function parseStory(input: unknown, expected: { language: string; date: string }): Story {
  const value = object(input, 'story')
  const schemaVersion = version(value, 'story')
  const language = parseLanguageCode(value.language, 'story.language')
  const date = parseDate(value.date, 'story.date')
  if (language !== expected.language || date !== expected.date)
    return fail('story', 'language/date does not match request')
  const sources: Source[] = array(value.sources, 'story.sources').map((raw, index) => {
    const p = 'story.sources[' + index + ']'
    const source = object(raw, p)
    return { title: text(source.title, p + '.title'), url: httpUrl(source.url, p + '.url') }
  })
  if (!sources.length) return fail('story.sources', 'expected at least one source')
  const levels = object(value.levels, 'story.levels')
  const result: Story = {
    schemaVersion,
    language,
    date,
    title: text(value.title, 'story.title'),
    description: text(value.description, 'story.description'),
    image: parseImageName(value.image, 'story.image'),
    sources,
    levels: {
      A0: parseLevel(levels.A0, 'story.levels.A0'),
      A1: parseLevel(levels.A1, 'story.levels.A1'),
      A2: parseLevel(levels.A2, 'story.levels.A2'),
      B1: parseLevel(levels.B1, 'story.levels.B1'),
      B2: parseLevel(levels.B2, 'story.levels.B2'),
    },
  }
  if (Object.prototype.hasOwnProperty.call(value, 'imageCredit'))
    result.imageCredit = parseCredit(value.imageCredit)
  return result
}
export function parsePreferences(input: unknown): Preferences {
  const value = object(input, 'preferences')
  const schemaVersion = version(value, 'preferences')
  const languages = object(value.languages, 'preferences.languages')
  const entries = Object.entries(languages)
  if (!entries.length)
    return fail('preferences.languages', 'expected at least one selected language')
  return {
    schemaVersion,
    languages: Object.fromEntries(
      entries.map(([code, level]) => [
        parseLanguageCode(code, 'preferences.languages'),
        oneOf(level, LEVELS, 'preferences.languages.' + code),
      ]),
    ),
    fontSize: oneOf(value.fontSize, FONT_SIZES, 'preferences.fontSize'),
  }
}
