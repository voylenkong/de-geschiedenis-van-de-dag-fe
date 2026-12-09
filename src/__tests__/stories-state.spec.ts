import { describe, expect, it, vi } from 'vitest'
import { createStoriesState, useStories } from '@/composables/useStories'
import { createContentService } from '@/services/content'
import { createHttpClient, type Fetcher } from '@/services/http'
import type { Story } from '@/types/contracts'
import { config, jsonResponse, manifest } from './fixtures'
import { selectedPreferences, selectedStory, storyClient } from './stories-fixtures'

const now = () => new Date(2026, 11, 7, 12)
function deferred<T>() {
  let resolve: (value: T) => void = () => {
    throw new Error('Not waiting')
  }
  let reject: (error: Error) => void = () => {
    throw new Error('Not waiting')
  }
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
describe('today feed state', () => {
  it('only requests selected active languages with a manifest entry for today, in alphabetic order', async () => {
    const content = storyClient()
    const state = createStoriesState(now)
    const catalog = manifest()
    catalog.languages.reverse()
    catalog.languages.push({ code: 'fr', name: 'Français', dates: ['2026-12-07'] })
    await state.load({
      manifest: catalog,
      preferences: selectedPreferences({ en: 'A0', nl: 'B2', de: 'A1' }),
      date: '2026-12-07',
      content,
    })
    expect(content.loadStory.mock.calls).toEqual([
      ['en', '2026-12-07'],
      ['nl', '2026-12-07'],
    ])
    expect(state.items.value.map((item) => [item.language, item.level, item.status])).toEqual([
      ['en', 'A0', 'ready'],
      ['nl', 'B2', 'ready'],
    ])
    expect(catalog.languages[0]?.code).toBe('nl')
  })
  it('an absent story is not requested or treated as an HTTP error', async () => {
    const state = createStoriesState(now)
    const content = storyClient()
    const catalog = manifest()
    catalog.languages[1]!.dates = ['2026-12-04']
    await state.load({
      manifest: catalog,
      preferences: selectedPreferences(),
      date: '2026-12-07',
      content,
    })
    expect(content.loadStory.mock.calls).toEqual([['en', '2026-12-07']])
    expect(state.items.value.map((item) => item.language)).toEqual(['en'])
  })
  it('empty today never substitutes yesterday or a future date', async () => {
    const state = createStoriesState(now)
    const content = storyClient()
    const catalog = manifest()
    catalog.languages.forEach((language) => {
      language.dates = ['2026-12-06', '2099-12-31']
    })
    await state.load({
      manifest: catalog,
      preferences: selectedPreferences(),
      date: '2026-12-07',
      content,
    })
    expect(state.empty.value).toBe(true)
    expect(state.loading.value).toBe(false)
    expect(content.loadStory).not.toHaveBeenCalled()
  })
  it('never requests or exposes a future story even when it exists in manifest', async () => {
    const state = createStoriesState(now)
    const content = storyClient()
    await state.load({
      manifest: manifest(),
      preferences: selectedPreferences(),
      date: '2099-12-31',
      content,
    })
    expect(state.items.value).toEqual([])
    expect(content.loadStory).not.toHaveBeenCalled()
  })
  it('partial failures leave successful stories available; retry only requests the failed language', async () => {
    const state = createStoriesState(now)
    const content = storyClient()
    content.loadStory
      .mockImplementationOnce(async () => selectedStory('en'))
      .mockRejectedValueOnce(new Error('Failed'))
    await state.load({
      manifest: manifest(),
      preferences: selectedPreferences(),
      date: '2026-12-07',
      content,
    })
    expect(state.items.value.map((item) => item.status)).toEqual(['ready', 'error'])
    expect(state.empty.value).toBe(false)
    await state.retry('nl')
    expect(content.loadStory.mock.calls).toEqual([
      ['en', '2026-12-07'],
      ['nl', '2026-12-07'],
      ['nl', '2026-12-07'],
    ])
    expect(state.items.value.map((item) => item.status)).toEqual(['ready', 'ready'])
  })
  it('distinguishes all failed requests from an empty manifest date', async () => {
    const state = createStoriesState(now)
    const content = storyClient()
    content.loadStory.mockRejectedValue(new Error('Offline'))
    await state.load({
      manifest: manifest(),
      preferences: selectedPreferences(),
      date: '2026-12-07',
      content,
    })
    expect(state.empty.value).toBe(false)
    expect(state.items.value.map((item) => item.status)).toEqual(['error', 'error'])
    expect(state.loading.value).toBe(false)
  })
  it('renders independent completion while another language is still pending', async () => {
    const state = createStoriesState(now)
    const content = storyClient()
    const slow = deferred<Story>()
    content.loadStory
      .mockImplementationOnce(async () => selectedStory('en'))
      .mockReturnValueOnce(slow.promise)
    const loading = state.load({
      manifest: manifest(),
      preferences: selectedPreferences(),
      date: '2026-12-07',
      content,
    })
    await Promise.resolve()
    expect(state.items.value.map((item) => item.status)).toEqual(['ready', 'loading'])
    expect(state.loading.value).toBe(true)
    slow.resolve(selectedStory('nl'))
    await loading
    expect(state.loading.value).toBe(false)
  })
  it('changed levels use the same validated story cache; unchanged navigation does not refetch', async () => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockResolvedValueOnce(jsonResponse(selectedStory('en')))
    const content = createContentService('https://example.com', createHttpClient(fetcher))
    await content.loadConfig()
    const state = createStoriesState(now)
    const request = {
      manifest: manifest(),
      preferences: selectedPreferences({ en: 'A0' }),
      date: '2026-12-07',
      content,
    }
    await state.load(request)
    await state.load(request)
    await state.load({ ...request, preferences: selectedPreferences({ en: 'B2' }) })
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(state.items.value[0]?.level).toBe('B2')
    const item = state.items.value[0]
    expect(item?.status === 'ready' && item.story.levels[item.level].title).toBe('en story B2')
  })
  it('new selection replaces the feed, and late responses cannot resurrect removed cards', async () => {
    const state = createStoriesState(now)
    const content = storyClient()
    const old = deferred<Story>()
    content.loadStory.mockReturnValueOnce(old.promise)
    const request = {
      manifest: manifest(),
      preferences: selectedPreferences({ en: 'A1' }),
      date: '2026-12-07',
      content,
    }
    const first = state.load(request)
    await state.load({ ...request, preferences: selectedPreferences({ nl: 'B2' }) })
    old.resolve(selectedStory('en'))
    await first
    expect(state.items.value.map((item) => item.language)).toEqual(['nl'])
  })
  it('late failures cannot replace a newer language level', async () => {
    const state = createStoriesState(now)
    const content = storyClient()
    const old = deferred<Story>()
    content.loadStory.mockReturnValueOnce(old.promise)
    const request = {
      manifest: manifest(),
      preferences: selectedPreferences({ en: 'A0' }),
      date: '2026-12-07',
      content,
    }
    const first = state.load(request)
    await state.load({ ...request, preferences: selectedPreferences({ en: 'B2' }) })
    old.reject(new Error('Old failure'))
    await first
    expect(state.items.value[0]?.status).toBe('ready')
    expect(state.items.value[0]?.level).toBe('B2')
  })
  it('does not duplicate a pending retry', async () => {
    const state = createStoriesState(now)
    const content = storyClient()
    const wait = deferred<Story>()
    content.loadStory.mockRejectedValueOnce(new Error('Offline')).mockReturnValueOnce(wait.promise)
    await state.load({
      manifest: manifest(),
      preferences: selectedPreferences({ en: 'A1' }),
      date: '2026-12-07',
      content,
    })
    const first = state.retry('en')
    await state.retry('en')
    expect(content.loadStory).toHaveBeenCalledTimes(2)
    wait.resolve(selectedStory())
    await first
    expect(state.items.value[0]?.status).toBe('ready')
  })
  it('uses the local date around the UTC boundary', async () => {
    const date = new Date('2026-12-06T22:30:00Z')
    vi.spyOn(date, 'getFullYear').mockReturnValue(2026)
    vi.spyOn(date, 'getMonth').mockReturnValue(11)
    vi.spyOn(date, 'getDate').mockReturnValue(7)
    const state = createStoriesState(() => date)
    const content = storyClient()
    await state.load({
      manifest: manifest(),
      preferences: selectedPreferences({ en: 'A1' }),
      date: '2026-12-07',
      content,
    })
    expect(content.loadStory).toHaveBeenCalledWith('en', '2026-12-07')
    vi.restoreAllMocks()
  })
  it('shares one feed state across application consumers', () => {
    expect(useStories()).toBe(useStories())
  })
})
