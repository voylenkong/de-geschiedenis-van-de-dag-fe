import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createConfigState } from '@/composables/useConfig'
import { createPreferencesState } from '@/composables/usePreferences'
import { createStoriesState } from '@/composables/useStories'
import { CLOUD_PREFERENCES_KEY } from '@/services/preferences'
import type { Fetcher } from '@/services/http'
import { config, manifest, jsonResponse } from './fixtures'
import { selectedStory, selectedPreferences } from './stories-fixtures'
import { telegramApplication } from './telegram-fixtures'
import { systemTheme } from './theme-fixtures'

const binding = vi.hoisted(() => ({
  config: undefined as ReturnType<typeof createConfigState> | undefined,
  preferences: undefined as ReturnType<typeof createPreferencesState> | undefined,
  stories: undefined as ReturnType<typeof createStoriesState> | undefined,
}))
vi.mock('@/composables/useConfig', async (original) => ({
  ...(await original<typeof import('@/composables/useConfig')>()),
  useConfig: () => {
    if (!binding.config) throw new Error('No config')
    return binding.config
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

const now = () => new Date(2026, 11, 7, 12)
const wrappers: VueWrapper[] = []
const originalUrl = window.location.href
beforeEach(() => {
  vi.stubGlobal('matchMedia', systemTheme().query)
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new Error('localStorage must not be accessed')
  })
})
afterEach(() => {
  while (wrappers.length) wrappers.pop()?.unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', originalUrl)
})
async function render(bridge = telegramApplication(), missingSdk = false) {
  vi.stubGlobal('Telegram', missingSdk ? undefined : { WebApp: bridge.app })
  const settings = config()
  settings.appearance.theme = 'light'
  const fetcher = vi.fn<Fetcher>(async (url) => {
    if (url.endsWith('app.json')) return jsonResponse(settings)
    if (url.endsWith('manifest.json')) return jsonResponse(manifest())
    const match = url.match(/\/stories\/([a-z]{2})\/(\d{4}-\d{2}-\d{2})\/story.json$/)
    if (!match) throw new Error('Unexpected request')
    return jsonResponse(selectedStory(match[1], match[2]))
  })
  const configuration = createConfigState(() => 'https://example.com', fetcher)
  const preferences = createPreferencesState(undefined, now)
  binding.config = configuration
  binding.preferences = preferences
  binding.stories = createStoriesState(now)
  const wrapper = mount(App, { attachTo: document.body })
  wrappers.push(wrapper)
  await flushPromises()
  return { wrapper, bridge, preferences, configuration, fetcher }
}
function button(wrapper: VueWrapper, label: string) {
  const result = wrapper.findAll('button').find((b) => b.text() === label)
  if (!result) throw new Error('Missing button: ' + label)
  return result
}

describe('Telegram application integration (controlled SDK)', () => {
  it('initializes, preserves failed Save choices, retries CloudStorage and restores only preferences on relaunch', async () => {
    const t = await render()
    expect(t.bridge.app.ready).toHaveBeenCalledOnce()
    expect(t.wrapper.findAll('input:checked')).toHaveLength(0)
    await t.wrapper.get('#language-en').setValue(true)
    await t.wrapper.get('input[name="level-en"][value="B2"]').setValue(true)
    vi.mocked(t.bridge.cloud.setItem).mockImplementationOnce((_, __, callback) =>
      callback('offline'),
    )
    await t.wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(t.wrapper.text()).toContain('Your settings could not be saved')
    expect(t.wrapper.get<HTMLInputElement>('input[value="B2"]').element.checked).toBe(true)
    expect(t.bridge.values.has(CLOUD_PREFERENCES_KEY)).toBe(false)
    await t.wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(t.preferences.screen.value).toBe('stories')
    expect(JSON.parse(t.bridge.values.get(CLOUD_PREFERENCES_KEY) ?? '')).toEqual({
      schemaVersion: 1,
      languages: { en: 'B2' },
      fontSize: 'medium',
    })
    t.preferences.selectDate('2026-12-04')
    await flushPromises()
    expect(t.preferences.activeDate.value).toBe('2026-12-04')
    const item = binding.stories?.items.value[0]
    if (!item || item.status !== 'ready') throw new Error('Archive story not loaded')
    await t.preferences.openStory(item)
    t.preferences.startQuiz()
    t.preferences.chooseAnswer(0)
    expect(t.preferences.screen.value).toBe('quiz')
    t.wrapper.unmount()
    wrappers.splice(wrappers.indexOf(t.wrapper), 1)
    const next = await render(t.bridge)
    expect(next.preferences.screen.value).toBe('stories')
    expect(next.preferences.activeDate.value).toBe('2026-12-07')
    expect(next.preferences.saved.value?.languages).toEqual({ en: 'B2' })
    expect(next.preferences.selectedStory.value).toBeNull()
    expect(next.preferences.quiz.answers.value).toEqual([])
  })
  it('retries a cloud read failure without writing defaults or switching storage', async () => {
    const bridge = telegramApplication(JSON.stringify(selectedPreferences()))
    vi.mocked(bridge.cloud.getItem).mockImplementationOnce((_, callback) => callback('offline'))
    const t = await render(bridge)
    expect(t.wrapper.text()).toContain('Unable to load settings')
    expect(bridge.cloud.setItem).not.toHaveBeenCalled()
    expect(bridge.cloud.removeItem).not.toHaveBeenCalled()
    await button(t.wrapper, 'Retry').trigger('click')
    await flushPromises()
    expect(t.preferences.screen.value).toBe('stories')
    expect(t.preferences.saved.value).toEqual(selectedPreferences())
  })
  it('keeps an unsaved font choice in Reader and retries the cloud write', async () => {
    const bridge = telegramApplication(JSON.stringify(selectedPreferences()))
    const t = await render(bridge)
    await t.wrapper.get('.read-story').trigger('click')
    vi.mocked(bridge.cloud.setItem).mockImplementationOnce((_, __, callback) => callback('offline'))
    await t.wrapper.get('[aria-label="Increase text size"]').trigger('click')
    await flushPromises()
    expect(t.wrapper.text()).toContain('Your text size could not be saved')
    expect(t.preferences.screen.value).toBe('story')
    expect(t.wrapper.get('.reader-copy').attributes('style')).toContain('20px')
    expect(JSON.parse(bridge.values.get(CLOUD_PREFERENCES_KEY) ?? '').fontSize).toBe('medium')
    await button(t.wrapper, 'Retry').trigger('click')
    await flushPromises()
    expect(t.preferences.screen.value).toBe('story')
    expect(JSON.parse(bridge.values.get(CLOUD_PREFERENCES_KEY) ?? '')).toEqual({
      ...selectedPreferences(),
      fontSize: 'large',
    })
  })
  it('requires explicit Reset for damaged cloud data and preserves it when removal fails', async () => {
    const bridge = telegramApplication('{')
    const t = await render(bridge)
    expect(t.wrapper.text()).toContain('Saved settings need attention')
    expect(bridge.cloud.removeItem).not.toHaveBeenCalled()
    vi.mocked(bridge.cloud.removeItem).mockImplementationOnce((_, callback) =>
      callback(null, false),
    )
    await button(t.wrapper, 'Reset settings').trigger('click')
    await flushPromises()
    expect(t.wrapper.text()).toContain('Your settings could not be reset')
    expect(bridge.values.get(CLOUD_PREFERENCES_KEY)).toBe('{')
    await button(t.wrapper, 'Retry reset').trigger('click')
    await flushPromises()
    expect(t.wrapper.findAll('input:checked')).toHaveLength(0)
    expect(bridge.values.has(CLOUD_PREFERENCES_KEY)).toBe(false)
  })
  it('uses the Telegram theme before configuration, handles themeChanged and preserves the session', async () => {
    const t = await render(telegramApplication(JSON.stringify(selectedPreferences())))
    const initial = t.preferences.saved.value
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(t.configuration.config.value?.appearance.theme).toBe('light')
    t.bridge.app.colorScheme = 'light'
    t.bridge.app.themeParams.bg_color = '#ffffff'
    t.bridge.fire('themeChanged')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.style.getPropertyValue('--color-background')).toBe('#ffffff')
    expect(t.preferences.saved.value).toBe(initial)
    expect(t.bridge.cloud.getItem).toHaveBeenCalledOnce()
    expect(t.bridge.cloud.setItem).not.toHaveBeenCalled()
  })
  it('shows launch Retry when the Telegram SDK is missing and resumes after it becomes available', async () => {
    window.history.replaceState(null, '', '#tgWebAppPlatform=android')
    const t = await render(undefined, true)
    expect(t.wrapper.text()).toContain('Unable to start in Telegram')
    expect(t.wrapper.get('main').attributes('aria-busy')).toBe('false')
    expect(t.fetcher).not.toHaveBeenCalled()
    vi.stubGlobal('Telegram', { WebApp: t.bridge.app })
    await button(t.wrapper, 'Retry').trigger('click')
    await flushPromises()
    expect(t.wrapper.text()).toContain('Choose your languages')
    expect(t.bridge.app.ready).toHaveBeenCalledOnce()
  })
  it('surfaces a thrown ready call instead of continuing as a browser session', async () => {
    const bridge = telegramApplication()
    bridge.app.ready = () => {
      throw undefined
    }
    const t = await render(bridge)
    expect(t.wrapper.text()).toContain('Unable to start in Telegram')
    expect(t.fetcher).not.toHaveBeenCalled()
    expect(bridge.cloud.getItem).not.toHaveBeenCalled()
  })
})
