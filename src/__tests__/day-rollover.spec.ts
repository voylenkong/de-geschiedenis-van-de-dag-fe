import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createConfigState } from '@/composables/useConfig'
import { createPreferencesState } from '@/composables/usePreferences'
import { createStoriesState } from '@/composables/useStories'
import { untilLocalMidnight } from '@/composables/useDayRollover'
import { createLocalPreferencesStore } from '@/services/preferences'
import type { Fetcher } from '@/services/http'
import { config, manifest, jsonResponse } from './fixtures'
import { selectedStory, selectedPreferences } from './stories-fixtures'
import { memoryStorage } from './preferences-fixtures'
import { systemTheme } from './theme-fixtures'

const binding = vi.hoisted(() => ({
  configuration: undefined as ReturnType<typeof createConfigState> | undefined,
  preferences: undefined as ReturnType<typeof createPreferencesState> | undefined,
  stories: undefined as ReturnType<typeof createStoriesState> | undefined,
}))
vi.mock('@/composables/useConfig', async (original) => ({
  ...(await original<typeof import('@/composables/useConfig')>()),
  useConfig: () => {
    if (!binding.configuration) throw new Error('No config')
    return binding.configuration
  },
}))
vi.mock('@/composables/usePreferences', async (original) => ({
  ...(await original<typeof import('@/composables/usePreferences')>()),
  usePreferences: () => {
    if (!binding.preferences) throw new Error('No preferences')
    return binding.preferences
  },
}))
vi.mock('@/composables/useStories', async (original) => ({
  ...(await original<typeof import('@/composables/useStories')>()),
  useStories: () => {
    if (!binding.stories) throw new Error('No stories')
    return binding.stories
  },
}))
import App from '@/App.vue'

let visibility: DocumentVisibilityState = 'visible'
const wrappers: VueWrapper[] = []
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  vi.setSystemTime(new Date(2026, 11, 7, 12))
  visibility = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  vi.stubGlobal('matchMedia', systemTheme().query)
})
afterEach(() => {
  while (wrappers.length) wrappers.pop()?.unmount()
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})
async function render(pull = true) {
  const settings = config()
  settings.features.pullToRefresh = pull
  const catalog = manifest()
  catalog.languages.forEach((language) => language.dates.push('2026-12-08', '2026-12-09'))
  const context = { settings, catalog, fault: '', hold: null as Promise<Response> | null }
  const fetcher = vi.fn<Fetcher>().mockImplementation(async (url) => {
    const kind = url.endsWith('app.json')
      ? 'config'
      : url.endsWith('manifest.json')
        ? 'manifest'
        : 'story'
    if (context.fault === kind) return jsonResponse({ schemaVersion: 999 })
    if (kind === 'config') return jsonResponse(context.settings)
    if (kind === 'manifest') return jsonResponse(context.catalog)
    const parts = new URL(url).pathname.split('/')
    if (context.hold && parts[2] === 'nl' && parts[3] === '2026-12-08') return context.hold
    return jsonResponse(selectedStory(parts[2], parts[3]))
  })
  const storage = memoryStorage(JSON.stringify(selectedPreferences()))
  const configuration = createConfigState(() => 'https://example.com', fetcher)
  const preferences = createPreferencesState(createLocalPreferencesStore(() => storage))
  const stories = createStoriesState()
  binding.configuration = configuration
  binding.preferences = preferences
  binding.stories = stories
  const wrapper = mount(App, { attachTo: document.body })
  wrappers.push(wrapper)
  await flushPromises()
  return { context, fetcher, storage, configuration, preferences, stories, wrapper }
}
function resume(day = 8) {
  vi.setSystemTime(new Date(2026, 11, day, 12))
  window.dispatchEvent(new Event('focus'))
}

describe('local midnight timer', () => {
  it('updates today atomically across midnight without prefetching future dates', async () => {
    vi.setSystemTime(new Date(2026, 11, 7, 23, 59, 59, 900))
    const t = await render()
    expect(t.preferences.availableDates.value).not.toContain('2026-12-08')
    t.fetcher.mockClear()
    await vi.advanceTimersByTimeAsync(200)
    await flushPromises()
    expect(t.preferences.activeDate.value).toBe('2026-12-08')
    expect(t.preferences.snapshotDay.value).toBe('2026-12-08')
    expect(t.preferences.viewingToday.value).toBe(true)
    expect(t.stories.items.value.map((item) => item.date)).toEqual(['2026-12-08', '2026-12-08'])
    expect(t.fetcher).toHaveBeenCalledTimes(4)
    expect(t.storage.setItem).not.toHaveBeenCalled()
  })
  it.each([
    [2, 29, 23],
    [9, 25, 25],
  ])('uses local calendar midnight across DST (month %i day %i)', (month, day, hours) => {
    vi.stubEnv('TZ', 'Europe/Amsterdam')
    const start = new Date(2026, month, day, 0)
    expect(untilLocalMidnight(start)).toBe(hours * 60 * 60 * 1000 + 1)
  })
  it('does not poll content within the same day and removes listeners/timer on unmount', async () => {
    const t = await render()
    t.fetcher.mockClear()
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000)
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('pageshow'))
    await flushPromises()
    expect(t.fetcher).not.toHaveBeenCalled()
    t.wrapper.unmount()
    wrappers.splice(wrappers.indexOf(t.wrapper), 1)
    expect(vi.getTimerCount()).toBe(0)
    resume()
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(t.fetcher).not.toHaveBeenCalled()
    expect(t.preferences.today.value).toBe('2026-12-07')
  })
})
describe('resume and reading context', () => {
  it('does not mark an old manifest as current if the initial settings read spans midnight', async () => {
    const storage = memoryStorage(JSON.stringify(selectedPreferences()))
    const store = createLocalPreferencesStore(() => storage)
    let finish!: (value: ReturnType<typeof selectedPreferences>) => void
    vi.spyOn(store, 'read').mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const preferences = createPreferencesState(store)
    const pending = preferences.initialize(config(), manifest())
    resume()
    finish(selectedPreferences())
    await pending
    expect(preferences.snapshotDay.value).toBe('2026-12-07')
    expect(preferences.today.value).toBe('2026-12-08')
    expect(preferences.needsDayUpdate.value).toBe(true)
  })
  it('pauses while hidden, catches up only to current day and coalesces visibility/focus/pageshow', async () => {
    const t = await render()
    t.fetcher.mockClear()
    visibility = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(3 * 24 * 60 * 60 * 1000)
    expect(t.fetcher).not.toHaveBeenCalled()
    visibility = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('pageshow'))
    await flushPromises()
    expect(t.preferences.activeDate.value).toBe('2026-12-10')
    expect(t.stories.items.value).toEqual([])
    expect(t.fetcher).toHaveBeenCalledTimes(2)
  })
  it('keeps archive date on resume; Back to today loads a fresh current-day bundle', async () => {
    const t = await render()
    await t.wrapper.get('[aria-label="Previous date"]').trigger('click')
    await flushPromises()
    t.fetcher.mockClear()
    resume()
    await flushPromises()
    expect(t.preferences.today.value).toBe('2026-12-08')
    expect(t.preferences.activeDate.value).toBe('2026-12-04')
    expect(t.preferences.viewingToday.value).toBe(false)
    expect(t.fetcher).not.toHaveBeenCalled()
    await t.wrapper.get('.back-today').trigger('click')
    await flushPromises()
    expect(t.preferences.activeDate.value).toBe('2026-12-08')
    expect(t.fetcher).toHaveBeenCalledTimes(4)
  })
  it.each([true, false])(
    'Reader/Quiz/Result continue across days; today context=%s returns correctly',
    async (today) => {
      const t = await render()
      if (!today) {
        await t.wrapper.get('[aria-label="Previous date"]').trigger('click')
        await flushPromises()
      }
      const sourceDate = t.preferences.activeDate.value
      await t.wrapper.get('[aria-label^="Read en"]').trigger('click')
      const selected = t.preferences.selectedStory.value
      t.fetcher.mockClear()
      resume()
      await flushPromises()
      expect(t.preferences.selectedStory.value).toBe(selected)
      expect(t.preferences.activeDate.value).toBe(sourceDate)
      expect(t.fetcher).not.toHaveBeenCalled()
      await t.wrapper.get('.start-quiz').trigger('click')
      await t.wrapper.get('input[value="0"]').setValue(true)
      await t.wrapper.get('.next').trigger('click')
      resume(9)
      await flushPromises()
      expect(t.preferences.quiz.index.value).toBe(1)
      expect(t.preferences.quiz.answers.value).toEqual([0, null, null])
      expect(t.fetcher).not.toHaveBeenCalled()
      for (const answer of [1, 2]) {
        await t.wrapper.get('input[value="' + answer + '"]').setValue(true)
        await t.wrapper.get('.next').trigger('click')
      }
      expect(t.wrapper.get('.number').text()).toBe('3 / 3')
      await t.wrapper.get('.result-actions button:last-child').trigger('click')
      await flushPromises()
      expect(t.preferences.activeDate.value).toBe(today ? '2026-12-09' : '2026-12-04')
      expect(t.fetcher.mock.calls.length).toBe(today ? 4 : 0)
      expect(t.storage.setItem).not.toHaveBeenCalled()
    },
  )
  it('retains the local calendar date rather than UTC date at the boundary', async () => {
    vi.stubEnv('TZ', 'Europe/Amsterdam')
    vi.setSystemTime(new Date('2026-12-07T22:59:59.900Z'))
    const t = await render()
    expect(t.preferences.today.value).toBe('2026-12-07')
    await vi.advanceTimersByTimeAsync(200)
    await flushPromises()
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-12-07')
    expect(t.preferences.activeDate.value).toBe('2026-12-08')
  })
})
describe('new-day errors and concurrency', () => {
  it.each(['config', 'manifest', 'story'])(
    'retains old bundle after %s failure, does not auto-loop, and Retry works with pull disabled',
    async (fault) => {
      const t = await render(false)
      const previous = t.configuration.state.value
      const items = t.stories.items.value
      t.context.fault = fault
      resume()
      await flushPromises()
      expect(t.configuration.state.value).toBe(previous)
      expect(t.stories.items.value).toBe(items)
      expect(t.preferences.activeDate.value).toBe('2026-12-07')
      expect(t.preferences.viewingToday.value).toBe(true)
      expect(t.wrapper.find('.refresh-button').exists()).toBe(false)
      expect(t.wrapper.get('.refresh-error').text()).toContain('previous data')
      const calls = t.fetcher.mock.calls.length
      window.dispatchEvent(new Event('focus'))
      window.dispatchEvent(new Event('pageshow'))
      document.dispatchEvent(new Event('visibilitychange'))
      await flushPromises()
      expect(t.fetcher.mock.calls.length).toBe(calls)
      t.context.fault = ''
      await t.wrapper.get('.refresh-error button').trigger('click')
      await flushPromises()
      expect(t.preferences.activeDate.value).toBe('2026-12-08')
      expect(t.wrapper.find('.refresh-error').exists()).toBe(false)
    },
  )
  it('preserves old cards until all new-day stories are ready, without a loading gap', async () => {
    const t = await render(false)
    let release!: (response: Response) => void
    t.context.hold = new Promise((resolve) => {
      release = resolve
    })
    resume()
    await flushPromises()
    expect(t.preferences.activeDate.value).toBe('2026-12-07')
    expect(t.stories.items.value.every((item) => item.date === '2026-12-07')).toBe(true)
    expect(t.wrapper.get('.refresh-indicator').text()).toContain('Refreshing')
    expect(t.wrapper.find('.refresh-button').exists()).toBe(false)
    release(jsonResponse(selectedStory('nl', '2026-12-08')))
    await flushPromises()
    expect(t.preferences.activeDate.value).toBe('2026-12-08')
    expect(t.wrapper.findAll('.story-card')).toHaveLength(2)
    expect(t.wrapper.find('.state-panel[role="status"]').exists()).toBe(false)
  })
  it('ignores a prepared day that became stale and then loads the latest day', async () => {
    const t = await render()
    let release!: (response: Response) => void
    t.context.hold = new Promise((resolve) => {
      release = resolve
    })
    resume()
    await flushPromises()
    resume(9)
    release(jsonResponse(selectedStory('nl', '2026-12-08')))
    await flushPromises()
    expect(t.preferences.activeDate.value).toBe('2026-12-09')
    expect(t.stories.items.value.every((item) => item.date === '2026-12-09')).toBe(true)
    expect(t.wrapper.find('.refresh-error').exists()).toBe(false)
  })
  it('choosing archive after a new-day error clears that retry context, without misclassifying today', async () => {
    const t = await render()
    t.context.fault = 'manifest'
    resume()
    await flushPromises()
    await t.wrapper.get('[aria-label="Previous date"]').trigger('click')
    await flushPromises()
    expect(t.preferences.viewingToday.value).toBe(false)
    expect(t.preferences.activeDate.value).toBe('2026-12-04')
    expect(t.wrapper.find('.refresh-error').exists()).toBe(false)
    t.context.fault = ''
    await t.wrapper.get('.back-today').trigger('click')
    await flushPromises()
    expect(t.preferences.activeDate.value).toBe('2026-12-08')
  })
})
