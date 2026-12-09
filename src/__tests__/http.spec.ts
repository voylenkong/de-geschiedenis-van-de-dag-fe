import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHttpClient, HttpError, RequestTimeoutError, type Fetcher } from '@/services/http'
import { createContentService, resourceUrls } from '@/services/content'
import { ValidationError } from '@/utils/validation'
import { config, credentialUrl, jsonResponse, manifest, story } from './fixtures'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})
const policy = { requestTimeoutMs: 1000, retryAttempts: 2 }
const identity = (value: unknown) => value

describe('HTTP request lifecycle', () => {
  it('retries network/503 failures, always sends no-store, then returns parsed data', async () => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockRejectedValueOnce(new TypeError('network'))
      .mockResolvedValueOnce(jsonResponse({}, 503))
      .mockResolvedValueOnce(jsonResponse({ success: true }))
    expect(
      await createHttpClient(fetcher).json('https://example.com/data', identity, policy),
    ).toEqual({ success: true })
    expect(fetcher).toHaveBeenCalledTimes(3)
    for (const [, init] of fetcher.mock.calls) {
      expect(init.cache).toBe('no-store')
      expect(init.signal).toBeInstanceOf(AbortSignal)
    }
  })
  it('limits total requests to the original plus retries', async () => {
    const fetcher = vi.fn<Fetcher>().mockRejectedValue(new TypeError('offline'))
    await expect(
      createHttpClient(fetcher).json('https://example.com', identity, policy),
    ).rejects.toThrow('offline')
    expect(fetcher).toHaveBeenCalledTimes(3)
  })
  it.each([400, 401, 403, 404])('does not retry HTTP %s', async (status) => {
    const fetcher = vi.fn<Fetcher>().mockResolvedValue(jsonResponse({}, status))
    await expect(
      createHttpClient(fetcher).json('https://example.com', identity, policy),
    ).rejects.toBeInstanceOf(HttpError)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
  it.each([408, 429, 500, 503])('retries transient HTTP %s', async (status) => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse({}, status))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
    await createHttpClient(fetcher).json('https://example.com', identity, policy)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
  it('does not retry malformed JSON or validation failures', async () => {
    const malformed = vi.fn<Fetcher>().mockResolvedValue(new Response('{'))
    await expect(
      createHttpClient(malformed).json('https://example.com', identity, policy),
    ).rejects.toBeInstanceOf(SyntaxError)
    expect(malformed).toHaveBeenCalledTimes(1)
    const invalid = vi.fn<Fetcher>().mockResolvedValue(jsonResponse({}))
    await expect(
      createHttpClient(invalid).json(
        'https://example.com',
        () => {
          throw new ValidationError('test', 'invalid')
        },
        policy,
      ),
    ).rejects.toBeInstanceOf(ValidationError)
    expect(invalid).toHaveBeenCalledTimes(1)
  })
  it('times out each attempt and aborts even when fetch ignores the signal', async () => {
    vi.useFakeTimers()
    const fetcher = vi.fn<Fetcher>(() => new Promise<Response>(() => {}))
    const result = createHttpClient(fetcher).json('https://example.com', identity, policy)
    const failure = result.catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(3000)
    expect(await failure).toBeInstanceOf(RequestTimeoutError)
    expect(fetcher).toHaveBeenCalledTimes(3)
    for (const [, init] of fetcher.mock.calls) expect(init?.signal?.aborted).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })
  it('timeout includes reading the response body and clears timers after success', async () => {
    vi.useFakeTimers()
    const response = jsonResponse({})
    vi.spyOn(response, 'json').mockImplementation(() => new Promise(() => {}))
    const result = createHttpClient(vi.fn<Fetcher>().mockResolvedValue(response)).json(
      'https://example.com',
      identity,
      { ...policy, retryAttempts: 0 },
    )
    const failure = result.catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(1000)
    expect(await failure).toBeInstanceOf(RequestTimeoutError)
    await createHttpClient(vi.fn<Fetcher>().mockResolvedValue(jsonResponse({}))).json(
      'https://example.com',
      identity,
      policy,
    )
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('resources and content service', () => {
  it('preserves deployment subpaths and validates dynamic path components', () => {
    const urls = resourceUrls('https://example.com/content')
    expect(urls.config).toBe('https://example.com/content/config/app.json')
    expect(urls.story('nl', '2026-12-07')).toBe(
      'https://example.com/content/stories/nl/2026-12-07/story.json',
    )
    expect(urls.image('nl', '2026-12-07', 'image-v2.webp')).toBe(
      'https://example.com/content/stories/nl/2026-12-07/image-v2.webp',
    )
    expect(() => urls.story('../', '2026-12-07')).toThrow(ValidationError)
    expect(() => urls.story('en', '2026-02-30')).toThrow(ValidationError)
    expect(() => urls.image('en', '2026-12-07', '../image.webp')).toThrow(ValidationError)
  })
  it.each([
    undefined,
    '',
    '/content',
    'file:///tmp',
    credentialUrl(),
    'https://example.com/?x=1',
    'https://example.com/#test',
  ])('rejects bad content base URL', (base) => {
    expect(() => resourceUrls(base)).toThrow(ValidationError)
  })
  it('uses bootstrap then validated network policy, fetching manifest without preloading archive', async () => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockResolvedValueOnce(jsonResponse(manifest()))
    const content = createContentService('https://example.com/content/', createHttpClient(fetcher))
    expect(() => content.loadManifest()).toThrow('Configuration must be loaded first')
    await content.loadConfig()
    await content.loadManifest()
    expect(fetcher.mock.calls.map((call) => call[0])).toEqual([
      'https://example.com/content/config/app.json',
      'https://example.com/content/manifest.json',
    ])
  })
  it('first configuration uses 10000ms and two retries', async () => {
    vi.useFakeTimers()
    const fetcher = vi.fn<Fetcher>(() => new Promise<Response>(() => {}))
    const content = createContentService('https://example.com', createHttpClient(fetcher))
    const result = content.loadConfig()
    const failure = result.catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(9999)
    expect(fetcher).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(20001)
    expect(await failure).toBeInstanceOf(RequestTimeoutError)
    expect(fetcher).toHaveBeenCalledTimes(3)
  })
  it('later configuration and manifest requests use the loaded timeout/retry count', async () => {
    vi.useFakeTimers()
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockImplementation(() => new Promise<Response>(() => {}))
    const content = createContentService('https://example.com', createHttpClient(fetcher))
    await content.loadConfig()
    const result = content.loadManifest()
    const failure = result.catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(1000)
    expect(await failure).toBeInstanceOf(RequestTimeoutError)
    expect(fetcher).toHaveBeenCalledTimes(2)
    const next = content.loadConfig()
    const nextFailure = next.catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(1000)
    expect(await nextFailure).toBeInstanceOf(RequestTimeoutError)
    expect(fetcher).toHaveBeenCalledTimes(3)
  })
  it('caches validated stories, coalesces concurrent requests and clears the cache', async () => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockResolvedValueOnce(jsonResponse(story()))
      .mockResolvedValueOnce(jsonResponse(story()))
    const content = createContentService('https://example.com', createHttpClient(fetcher))
    await content.loadConfig()
    const first = content.loadStory('en', '2026-12-07')
    const second = content.loadStory('en', '2026-12-07')
    expect(second).toBe(first)
    const parsed = await first
    expect(await content.loadStory('en', '2026-12-07')).toBe(parsed)
    expect(fetcher).toHaveBeenCalledTimes(2)
    content.clearStoryCache()
    await content.loadStory('en', '2026-12-07')
    expect(fetcher).toHaveBeenCalledTimes(3)
  })
  it('rejects wrong-language stories and never caches failed validation or HTTP errors', async () => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockResolvedValueOnce(jsonResponse({ ...story(), language: 'nl' }))
      .mockResolvedValueOnce(jsonResponse({}, 404))
      .mockResolvedValueOnce(jsonResponse(story()))
    const content = createContentService('https://example.com', createHttpClient(fetcher))
    await content.loadConfig()
    await expect(content.loadStory('en', '2026-12-07')).rejects.toBeInstanceOf(ValidationError)
    await expect(content.loadStory('en', '2026-12-07')).rejects.toBeInstanceOf(HttpError)
    expect(await content.loadStory('en', '2026-12-07')).toEqual(story())
    expect(fetcher).toHaveBeenCalledTimes(4)
  })
})
