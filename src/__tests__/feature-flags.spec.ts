import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createConfigState } from '@/composables/useConfig'
import { createPreferencesState } from '@/composables/usePreferences'
import { createStoriesState } from '@/composables/useStories'
import { createRefreshState } from '@/composables/useRefresh'
import { createLocalPreferencesStore } from '@/services/preferences'
import type { AppConfig } from '@/types/contracts'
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

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 7, 12))
  vi.stubGlobal('matchMedia', systemTheme().query)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
async function render(settings = config(), hasPreferences = true) {
  const context = { settings, fault: '', hold: null as Promise<Response> | null }
  const fetcher = vi.fn<Fetcher>().mockImplementation(async (url) => {
    const kind = url.endsWith('app.json')
      ? 'config'
      : url.endsWith('manifest.json')
        ? 'manifest'
        : 'story'
    if (context.fault === kind) return jsonResponse({ schemaVersion: 999 })
    if (kind === 'config') return context.hold ?? jsonResponse(context.settings)
    if (kind === 'manifest') return jsonResponse(manifest())
    const parts = new URL(url).pathname.split('/')
    const value = selectedStory(parts[2], parts[3])
    value.imageCredit = { text: 'Author and license', url: 'https://example.com/image-credit' }
    return jsonResponse(value)
  })
  const storage = memoryStorage(
    hasPreferences ? JSON.stringify({ ...selectedPreferences(), fontSize: 'large' }) : null,
  )
  const configuration = createConfigState(() => 'https://example.com', fetcher)
  const preferences = createPreferencesState(createLocalPreferencesStore(() => storage))
  const stories = createStoriesState()
  binding.configuration = configuration
  binding.preferences = preferences
  binding.stories = stories
  const refresh = createRefreshState(configuration, preferences, stories)
  const wrapper = mount(App, { attachTo: document.body })
  await flushPromises()
  return { context, fetcher, storage, configuration, preferences, stories, refresh, wrapper }
}
function disabled(): AppConfig {
  const value = config()
  value.features = {
    archive: false,
    quiz: false,
    pullToRefresh: false,
    sources: false,
    fontSizeControl: false,
  }
  return value
}
async function openReader(wrapper: ReturnType<typeof mount>) {
  await wrapper.get('[aria-label="Read en story A0"]').trigger('click')
  await flushPromises()
}

describe('feature flags', () => {
  it.each(['archive', 'quiz', 'pullToRefresh', 'sources', 'fontSizeControl'] as const)(
    'disables only %s while other features remain available',
    async (feature) => {
      const settings = config()
      settings.features[feature] = false
      const t = await render(settings)
      expect(t.wrapper.find('.archive-navigation').exists()).toBe(feature !== 'archive')
      expect(t.wrapper.find('.refresh-controls').exists()).toBe(feature !== 'pullToRefresh')
      await openReader(t.wrapper)
      expect(t.wrapper.find('.start-quiz').exists()).toBe(feature !== 'quiz')
      expect(t.wrapper.find('.sources-panel').exists()).toBe(feature !== 'sources')
      expect(t.wrapper.find('.font-control').exists()).toBe(feature !== 'fontSizeControl')
      expect(t.wrapper.get<HTMLElement>('.reader-copy').element.style.fontSize).toBe('20px')
      expect(t.wrapper.get('figcaption a').text()).toBe('Author and license')
      expect(t.wrapper.get('figcaption a').attributes('href')).toBe(
        'https://example.com/image-credit',
      )
      expect(t.storage.setItem).not.toHaveBeenCalled()
      t.wrapper.unmount()
    },
  )
  it('applies all disabled flags only after successful refresh, returns archive to today and retains the saved font/credit', async () => {
    const t = await render()
    await t.wrapper.get('[aria-label="Previous date"]').trigger('click')
    await flushPromises()
    expect(t.preferences.activeDate.value).toBe('2026-12-04')
    t.context.settings = disabled()
    t.context.fault = 'manifest'
    await t.wrapper.get('.refresh-button').trigger('click')
    await flushPromises()
    expect(t.configuration.config.value?.features.archive).toBe(true)
    expect(t.preferences.activeDate.value).toBe('2026-12-04')
    expect(t.wrapper.find('.archive-navigation').exists()).toBe(true)
    t.context.fault = ''
    await t.wrapper.get('.refresh-error button').trigger('click')
    await flushPromises()
    expect(t.preferences.activeDate.value).toBe('2026-12-07')
    expect(t.wrapper.find('.archive-navigation').exists()).toBe(false)
    expect(t.wrapper.find('.refresh-controls').exists()).toBe(false)
    await openReader(t.wrapper)
    expect(t.wrapper.find('.start-quiz').exists()).toBe(false)
    expect(t.wrapper.find('.sources-panel').exists()).toBe(false)
    expect(t.wrapper.find('.font-control').exists()).toBe(false)
    expect(t.wrapper.get<HTMLElement>('.reader-copy').element.style.fontSize).toBe('20px')
    expect(t.wrapper.find('figcaption a').exists()).toBe(true)
    expect(t.preferences.saved.value?.fontSize).toBe('large')
    expect(t.storage.setItem).not.toHaveBeenCalled()
    t.wrapper.unmount()
  })
})
describe('maintenance lifecycle', () => {
  it('first-time user opens Settings without preselected languages after maintenance ends', async () => {
    const settings = config()
    settings.maintenance = { enabled: true, message: 'Please wait' }
    const t = await render(settings, false)
    expect(t.storage.getItem).not.toHaveBeenCalled()
    t.context.settings = config()
    await t.wrapper.get('button').trigger('click')
    await flushPromises()
    expect(t.wrapper.find('.maintenance').exists()).toBe(false)
    expect(t.wrapper.find('form').exists()).toBe(true)
    expect(t.wrapper.findAll('input:checked')).toHaveLength(0)
    expect(t.wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(t.fetcher.mock.calls.every(([url]) => !url.includes('/stories/'))).toBe(true)
    t.wrapper.unmount()
  })
  it('startup shows message as plain text and blocks all other screens and preferences/stories loading', async () => {
    const settings = disabled()
    settings.maintenance = { enabled: true, message: 'Maintenance\n<img src=x onerror="alert(1)">' }
    const t = await render(settings)
    expect(t.wrapper.get('.message').text()).toBe(settings.maintenance.message)
    expect(t.wrapper.find('.maintenance img').exists()).toBe(false)
    expect(t.wrapper.find('.preferences-shell').exists()).toBe(false)
    expect(t.wrapper.find('nav').exists()).toBe(false)
    expect(t.wrapper.get('button').text()).toBe('Retry')
    expect(t.storage.getItem).not.toHaveBeenCalled()
    expect(t.fetcher).toHaveBeenCalledTimes(2)
    expect(document.activeElement?.id).toBe('maintenance-heading')
    t.wrapper.unmount()
  })
  it('Retry remains available with pullToRefresh=false; errors retain maintenance, changed message is applied, then service reopens', async () => {
    const settings = disabled()
    settings.maintenance = { enabled: true, message: 'Original maintenance' }
    const t = await render(settings)
    t.context.settings = { ...settings, maintenance: { enabled: true, message: 'New message' } }
    t.context.fault = 'config'
    await t.wrapper.get('button').trigger('click')
    await flushPromises()
    expect(t.wrapper.get('.message').text()).toBe('Original maintenance')
    expect(t.wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(t.wrapper.get('button').attributes('disabled')).toBeUndefined()
    t.context.fault = ''
    await t.wrapper.get('button').trigger('click')
    await flushPromises()
    expect(t.wrapper.get('.message').text()).toBe('New message')
    expect(t.storage.getItem).not.toHaveBeenCalled()
    t.context.settings = { ...settings, maintenance: { enabled: false, message: 'Done' } }
    await t.wrapper.get('button').trigger('click')
    await flushPromises()
    expect(t.wrapper.find('.maintenance').exists()).toBe(false)
    expect(t.wrapper.find('.stories-feed').exists()).toBe(true)
    expect(t.wrapper.findAll('.story-card')).toHaveLength(2)
    expect(t.wrapper.find('.refresh-controls').exists()).toBe(false)
    expect(t.storage.setItem).not.toHaveBeenCalled()
    t.wrapper.unmount()
  })
  it('enters maintenance after refresh without needing stories and exits atomically after recovery', async () => {
    const t = await render()
    t.context.settings = {
      ...config(),
      maintenance: { enabled: true, message: 'Temporarily closed' },
    }
    t.context.fault = 'story'
    await t.wrapper.get('.refresh-button').trigger('click')
    await flushPromises()
    expect(t.wrapper.find('.maintenance').exists()).toBe(true)
    expect(t.wrapper.find('.preferences-shell').exists()).toBe(false)
    expect(t.preferences.busy.value).toBe(true)
    t.preferences.openSettings()
    expect(t.preferences.screen.value).toBe('stories')
    t.context.settings = config()
    await t.wrapper.get('button').trigger('click')
    await flushPromises()
    expect(t.wrapper.find('.maintenance').exists()).toBe(true)
    expect(t.wrapper.get('.message').text()).toBe('Temporarily closed')
    expect(t.wrapper.find('[role="alert"]').exists()).toBe(true)
    t.context.fault = ''
    await t.wrapper.get('button').trigger('click')
    await flushPromises()
    expect(t.wrapper.find('.maintenance').exists()).toBe(false)
    expect(t.wrapper.findAll('.story-card')).toHaveLength(2)
    expect(t.preferences.busy.value).toBe(false)
    expect(t.preferences.activeDate.value).toBe('2026-12-07')
    expect(t.storage.setItem).not.toHaveBeenCalled()
    t.wrapper.unmount()
  })
  it('does not request or apply admin changes during Reader or Quiz; next Stories refresh applies maintenance', async () => {
    const t = await render()
    await openReader(t.wrapper)
    t.context.settings = { ...disabled(), maintenance: { enabled: true, message: 'Later' } }
    t.fetcher.mockClear()
    await t.refresh.refresh()
    expect(t.fetcher).not.toHaveBeenCalled()
    expect(t.wrapper.find('.reader').exists()).toBe(true)
    expect(t.wrapper.find('.start-quiz').exists()).toBe(true)
    await t.wrapper.get('.start-quiz').trigger('click')
    await t.wrapper.get('input[value="0"]').setValue(true)
    await t.wrapper.get('.next').trigger('click')
    await t.refresh.refresh()
    expect(t.fetcher).not.toHaveBeenCalled()
    expect(t.preferences.quiz.index.value).toBe(1)
    expect(t.wrapper.find('.quiz').exists()).toBe(true)
    for (const answer of [1, 2]) {
      await t.wrapper.get('input[value="' + answer + '"]').setValue(true)
      await t.wrapper.get('.next').trigger('click')
    }
    await t.wrapper.get('.result-actions button:last-child').trigger('click')
    await flushPromises()
    await t.wrapper.get('.refresh-button').trigger('click')
    await flushPromises()
    expect(t.wrapper.find('.maintenance').exists()).toBe(true)
    expect(t.wrapper.get('.message').text()).toBe('Later')
    t.wrapper.unmount()
  })
  it('coalesces maintenance Retry and retains old message while checking availability', async () => {
    const settings = config()
    settings.maintenance = { enabled: true, message: 'Checking later' }
    const t = await render(settings)
    let release!: (response: Response) => void
    t.context.hold = new Promise((resolve) => {
      release = resolve
    })
    await t.wrapper.get('button').trigger('click')
    await flushPromises()
    expect(t.wrapper.get('button').attributes('disabled')).toBeDefined()
    expect(t.wrapper.get('[role="status"]').text()).toContain('Checking availability')
    const calls = t.fetcher.mock.calls.length
    await t.wrapper.get('button').trigger('click')
    await flushPromises()
    expect(t.fetcher.mock.calls.length).toBe(calls)
    release(jsonResponse(settings))
    await flushPromises()
    expect(t.wrapper.get('.message').text()).toBe('Checking later')
    expect(t.wrapper.get('button').attributes('disabled')).toBeUndefined()
    t.wrapper.unmount()
  })
})
