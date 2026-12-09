import { describe, expect, it, vi, afterEach } from 'vitest'
import {
  parseConfig,
  parseManifest,
  parsePreferences,
  parseStory,
  UnsupportedSchemaVersionError,
  ValidationError,
} from '@/utils/validation'
import { isCalendarDate, isFutureDate, localDate } from '@/utils/dates'
import type { AppConfig, Story } from '@/types/contracts'
import { config, credentialUrl, manifest, story } from './fixtures'

afterEach(() => vi.restoreAllMocks())
const expected = { language: 'en', date: '2026-12-07' }

describe('configuration validation', () => {
  it('accepts all mandatory fields and boundary values', () => {
    const input = config()
    input.appearance.fontSizes = { small: 12, medium: 16, large: 32 }
    input.network = { requestTimeoutMs: 60000, retryAttempts: 3 }
    expect(parseConfig(input)).toEqual(input)
    input.network = { requestTimeoutMs: 1000, retryAttempts: 0 }
    expect(parseConfig(input)).toEqual(input)
  })
  const invalid: [string, (input: AppConfig) => void][] = [
    [
      'level missing',
      (c) => {
        c.learning.availableLevels.pop()
      },
    ],
    [
      'duplicate level',
      (c) => {
        c.learning.availableLevels[0] = 'A1'
      },
    ],
    [
      'missing font size',
      (c) => {
        Reflect.deleteProperty(c.appearance.fontSizes, 'small')
      },
    ],
    [
      'font order',
      (c) => {
        c.appearance.fontSizes.small = 20
      },
    ],
    [
      'font minimum',
      (c) => {
        c.appearance.fontSizes.small = 11
      },
    ],
    [
      'font maximum',
      (c) => {
        c.appearance.fontSizes.large = 33
      },
    ],
    [
      'nonfinite font',
      (c) => {
        c.appearance.fontSizes.large = Infinity
      },
    ],
    [
      'missing feature',
      (c) => {
        Reflect.deleteProperty(c.features, 'quiz')
      },
    ],
    [
      'timeout low',
      (c) => {
        c.network.requestTimeoutMs = 999
      },
    ],
    [
      'timeout high',
      (c) => {
        c.network.requestTimeoutMs = 60001
      },
    ],
    [
      'fractional timeout',
      (c) => {
        c.network.requestTimeoutMs = 1000.5
      },
    ],
    [
      'negative repeats',
      (c) => {
        c.network.retryAttempts = -1
      },
    ],
    [
      'too many repeats',
      (c) => {
        c.network.retryAttempts = 4
      },
    ],
    [
      'fractional repeats',
      (c) => {
        c.network.retryAttempts = 0.5
      },
    ],
    [
      'blank name',
      (c) => {
        c.app.name = ' '
      },
    ],
    [
      'blank maintenance message',
      (c) => {
        c.maintenance.message = ''
      },
    ],
  ]
  it.each(invalid)('rejects %s', (_, mutate) => {
    const value = config()
    mutate(value)
    expect(() => parseConfig(value)).toThrow(ValidationError)
  })
  it.each([
    null,
    [],
    {},
    { ...config(), content: { hideFutureStories: false } },
    { ...config(), features: { ...config().features, quiz: 'true' } },
    { ...config(), appearance: { ...config().appearance, theme: 'system' } },
    { ...config(), app: { ...config().app, defaultLocale: 'nl' } },
    { ...config(), learning: { ...config().learning, defaultLevel: 'A0' } },
  ])('rejects malformed or unsupported configuration', (value) => {
    expect(() => parseConfig(value)).toThrow(ValidationError)
  })
  it('accepts compatible optional extensions but returns only known validated fields', () => {
    const input = { ...config(), futureOptionalField: { arbitrary: 'data' } }
    expect(parseConfig(input)).toEqual(config())
  })
})

describe('manifest and independent schema versions', () => {
  it('accepts whole manifest, empty languages and future dates without fetching stories', () => {
    expect(parseManifest(manifest())).toEqual(manifest())
    expect(parseManifest({ ...manifest(), languages: [] }).languages).toEqual([])
  })
  it.each([
    { ...manifest(), generatedAt: 'yesterday' },
    { ...manifest(), generatedAt: '2026-02-30T00:00:00Z' },
    { ...manifest(), generatedAt: '2026-12-07T25:00:00Z' },
    { ...manifest(), languages: [...manifest().languages, manifest().languages[0]] },
    {
      ...manifest(),
      languages: [{ code: 'en', name: 'English', dates: ['2026-12-07', '2026-12-07'] }],
    },
    { ...manifest(), languages: [{ code: 'en', name: 'English', dates: ['2026-02-29'] }] },
    { ...manifest(), languages: [{ code: 'zz', name: 'Invalid', dates: [] }] },
    { ...manifest(), languages: [{ code: 'en-GB', name: 'English', dates: [] }] },
    { ...manifest(), languages: [{ code: 'nl', name: ' ', dates: [] }] },
  ])('rejects damaged catalog', (value) => {
    expect(() => parseManifest(value)).toThrow(ValidationError)
  })
  it('does not close the language set to nl/en', () => {
    expect(
      parseManifest({ ...manifest(), languages: [{ code: 'fr', name: 'Français', dates: [] }] })
        .languages[0]?.code,
    ).toBe('fr')
  })
  it('rejects unknown versions for each contract independently', () => {
    for (const parse of [
      () => parseConfig({ ...config(), schemaVersion: 2 }),
      () => parseManifest({ ...manifest(), schemaVersion: 2 }),
      () => parseStory({ ...story(), schemaVersion: 2 }, expected),
      () => parsePreferences({ schemaVersion: 2, languages: { en: 'A1' }, fontSize: 'medium' }),
    ])
      expect(parse).toThrow(UnsupportedSchemaVersionError)
  })
})

describe('story', () => {
  it('supports optional image credit and credit URL', () => {
    const input = story()
    expect(parseStory(input, expected)).toEqual(input)
    input.imageCredit = { text: 'Test', url: 'https://example.com/credit' }
    expect(parseStory(input, expected)).toEqual(input)
    delete input.imageCredit
    expect(parseStory(input, expected)).toEqual(input)
  })
  const invalid: [string, (input: Story) => void][] = [
    [
      'language mismatch',
      (s) => {
        s.language = 'nl'
      },
    ],
    [
      'date mismatch',
      (s) => {
        s.date = '2026-12-06'
      },
    ],
    [
      'invalid date',
      (s) => {
        s.date = '2026-02-30'
      },
    ],
    [
      'missing level',
      (s) => {
        Reflect.deleteProperty(s.levels, 'B2')
      },
    ],
    [
      'missing description',
      (s) => {
        Reflect.deleteProperty(s, 'description')
      },
    ],
    [
      'blank title',
      (s) => {
        s.title = ''
      },
    ],
    [
      'blank text',
      (s) => {
        s.levels.A0.text = ' '
      },
    ],
    [
      'blank moral',
      (s) => {
        s.levels.B2.moral = ''
      },
    ],
    [
      'two questions',
      (s) => {
        s.levels.A1.quiz.pop()
      },
    ],
    [
      'five options',
      (s) => {
        s.levels.A1.quiz[0].options.push('Extra')
      },
    ],
    [
      'blank option',
      (s) => {
        s.levels.A2.quiz[0].options[0] = ''
      },
    ],
    [
      'empty sources',
      (s) => {
        s.sources = []
      },
    ],
    [
      'unsafe image',
      (s) => {
        s.image = '../image.webp'
      },
    ],
    [
      'remote image',
      (s) => {
        s.image = 'https://example.com/image.webp'
      },
    ],
    [
      'blank credit',
      (s) => {
        s.imageCredit = { text: '' }
      },
    ],
    [
      'unsafe credit URL',
      (s) => {
        s.imageCredit = { text: 'Test', url: 'javascript:alert(1)' }
      },
    ],
  ]
  it.each(invalid)('rejects %s', (_, mutate) => {
    const value = story()
    mutate(value)
    expect(() => parseStory(value, expected)).toThrow(ValidationError)
  })
  it.each([-1, 4, 0.5, '0', null])('rejects invalid correctIndex %s', (correctIndex) => {
    const input = story()
    const value = {
      ...input,
      levels: {
        ...input.levels,
        A0: {
          ...input.levels.A0,
          quiz: [{ ...input.levels.A0.quiz[0], correctIndex }, ...input.levels.A0.quiz.slice(1)],
        },
      },
    }
    expect(() => parseStory(value, expected)).toThrow(ValidationError)
  })
  it.each([
    'javascript:alert(1)',
    'ftp://example.com',
    '/relative',
    'invalid',
    credentialUrl(),
  ])('rejects source URL %s', (url) => {
    expect(() => parseStory({ ...story(), sources: [{ title: 'Test', url }] }, expected)).toThrow(
      ValidationError,
    )
  })
})

describe('preferences and dates', () => {
  it('preserves selected disabled languages independently of manifest', () => {
    const value = { schemaVersion: 1, languages: { nl: 'B2', en: 'A0' }, fontSize: 'large' }
    expect(parsePreferences(value)).toEqual(value)
  })
  it.each([
    { schemaVersion: 1, languages: {}, fontSize: 'medium' },
    { schemaVersion: 1, languages: { en: 'C1' }, fontSize: 'medium' },
    { schemaVersion: 1, languages: { en: 'A1' }, fontSize: 'huge' },
    { schemaVersion: 1, languages: [], fontSize: 'medium' },
    { schemaVersion: 1, languages: { '../': 'A1' }, fontSize: 'medium' },
  ])('rejects preferences without silent replacement', (value) => {
    expect(() => parsePreferences(value)).toThrow(ValidationError)
  })
  it.each(['2024-02-29', '2000-02-29', '2026-12-31'])('accepts calendar date %s', (date) => {
    expect(isCalendarDate(date)).toBe(true)
  })
  it.each([
    '1900-02-29',
    '2026-02-29',
    '2026-13-01',
    '2026-04-31',
    '0000-01-01',
    '2026-1-01',
    '../date',
  ])('rejects calendar date %s', (date) => {
    expect(isCalendarDate(date)).toBe(false)
  })
  it('uses local calendar getters rather than UTC day near midnight', () => {
    const date = new Date('2026-12-06T22:30:00Z')
    vi.spyOn(date, 'getFullYear').mockReturnValue(2026)
    vi.spyOn(date, 'getMonth').mockReturnValue(11)
    vi.spyOn(date, 'getDate').mockReturnValue(7)
    expect(localDate(date)).toBe('2026-12-07')
    expect(isFutureDate('2026-12-08', localDate(date))).toBe(true)
    expect(isFutureDate('2026-12-07', localDate(date))).toBe(false)
    expect(() => localDate(new Date(NaN))).toThrow('Invalid local date')
    expect(() => isFutureDate('invalid', '2026-12-07')).toThrow('Invalid calendar date')
  })
})
