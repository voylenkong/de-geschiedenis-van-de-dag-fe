import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { createConfigState } from '@/composables/useConfig'
import { createPreferencesState } from '@/composables/usePreferences'
import { createStoriesState } from '@/composables/useStories'
import { createRefreshState } from '@/composables/useRefresh'
import { usePullToRefresh } from '@/composables/usePullToRefresh'
import { createLocalPreferencesStore } from '@/services/preferences'
import type { Fetcher } from '@/services/http'
import { config, manifest, jsonResponse } from './fixtures'
import { selectedPreferences, selectedStory } from './stories-fixtures'
import { memoryStorage } from './preferences-fixtures'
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

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => {
    resolve = yes
  })
  return { promise, resolve }
}
async function setup() {
  const context = {
    name: 'old',
    fault: '',
    catalog: manifest(),
    settings: config(),
    hold: null as ReturnType<typeof deferred<Response>> | null,
  }
  const fetcher = vi.fn<Fetcher>().mockImplementation(async (url) => {
    const kind = url.endsWith('app.json')
      ? 'config'
      : url.endsWith('manifest.json')
        ? 'manifest'
        : 'story'
    if (context.fault === 'network-' + kind) throw new Error('Offline')
    if (context.fault === 'http-' + kind) return jsonResponse(null, 503)
    if (context.fault === kind) return jsonResponse({ schemaVersion: 999 })
    if (kind === 'config')
      return jsonResponse({
        ...context.settings,
        app: { ...context.settings.app, name: context.name },
      })
    if (kind === 'manifest') return jsonResponse(context.catalog)
    const parts = new URL(url).pathname.split('/')
    const language = parts[2]!
    const date = parts[3]!
    const value = selectedStory(language, date)
    for (const level of Object.values(value.levels)) level.title = context.name + ' ' + language
    if (context.hold && language === 'nl') return context.hold.promise
    return jsonResponse(value)
  })
  const configuration = createConfigState(() => 'https://example.com', fetcher)
  const storage = memoryStorage(JSON.stringify(selectedPreferences()))
  let day = new Date(2026, 11, 7, 12)
  const now = () => day
  const preferences = createPreferencesState(
    createLocalPreferencesStore(() => storage),
    now,
  )
  const stories = createStoriesState(now)
  await configuration.load()
  await preferences.initialize(configuration.config.value!, configuration.manifest.value!)
  await stories.load({
    manifest: configuration.manifest.value!,
    preferences: preferences.saved.value!,
    date: '2026-12-07',
    content: configuration.content.value!,
  })
  const refresh = createRefreshState(configuration, preferences, stories, now)
  return {
    context,
    fetcher,
    configuration,
    preferences,
    stories,
    storage,
    refresh,
    setDay: (value: Date) => {
      day = value
    },
  }
}

describe('atomic refresh', () => {
  it('prepares in isolation and publishes config, manifest, date, feed and new cache together', async () => {
    const t = await setup()
    t.preferences.selectDate('2026-12-04')
    const original = t.configuration.state.value
    const oldItems = t.stories.items.value
    const oldClient = t.configuration.content.value!
    const oldStory = await oldClient.loadStory('en', '2026-12-07')
    t.context.name = 'new'
    const gate = deferred<Response>()
    t.context.hold = gate
    const pending = t.refresh.refresh()
    expect(t.refresh.refresh()).toBe(pending)
    await flushPromises()
    expect(t.configuration.state.value).toBe(original)
    expect(t.stories.items.value).toBe(oldItems)
    expect(t.preferences.activeDate.value).toBe('2026-12-04')
    expect(t.refresh.refreshing.value).toBe(true)
    t.preferences.openSettings()
    expect(t.preferences.screen.value).toBe('stories')
    gate.resolve(jsonResponse(selectedStory('nl')))
    await pending
    expect(t.configuration.config.value?.app.name).toBe('new')
    expect(t.preferences.activeDate.value).toBe('2026-12-07')
    expect(t.stories.items.value.every((item) => item.status === 'ready')).toBe(true)
    const client = t.configuration.content.value!
    expect(client).not.toBe(oldClient)
    const calls = t.fetcher.mock.calls.length
    expect(await client.loadStory('en', '2026-12-07')).not.toBe(oldStory)
    expect(t.fetcher.mock.calls.length).toBe(calls)
    await t.stories.load({
      manifest: t.configuration.manifest.value!,
      preferences: t.preferences.saved.value!,
      date: '2026-12-07',
      content: client,
    })
    expect(t.fetcher.mock.calls.length).toBe(calls)
    expect(t.refresh.refreshing.value).toBe(false)
    expect(t.storage.setItem).not.toHaveBeenCalled()
    for (const [, init] of t.fetcher.mock.calls) expect(init.cache).toBe('no-store')
  })
  it.each(['config', 'manifest', 'story', 'network-config', 'http-manifest', 'http-story'])(
    'failure in %s retains the complete old snapshot and cache; Retry commits fresh data',
    async (fault) => {
      const t = await setup()
      t.context.name = 'new'
      t.context.fault = fault
      const snapshot = t.configuration.state.value
      const items = t.stories.items.value
      const old = t.configuration.content.value!
      const cached = await old.loadStory('en', '2026-12-07')
      await t.refresh.refresh()
      expect(t.refresh.error.value).not.toBeNull()
      expect(t.configuration.state.value).toBe(snapshot)
      expect(t.stories.items.value).toBe(items)
      const calls = t.fetcher.mock.calls.length
      expect(await old.loadStory('en', '2026-12-07')).toBe(cached)
      expect(t.fetcher.mock.calls.length).toBe(calls)
      t.context.fault = ''
      await t.refresh.refresh()
      expect(t.refresh.error.value).toBeNull()
      expect(t.configuration.config.value?.app.name).toBe('new')
    },
  )
  it('missing stories is a successful empty today, never yesterday; future dates are not prefetched', async () => {
    const t = await setup()
    t.setDay(new Date(2026, 11, 8, 12))
    t.fetcher.mockClear()
    await t.refresh.refresh()
    expect(t.preferences.activeDate.value).toBe('2026-12-08')
    expect(t.stories.items.value).toEqual([])
    expect(t.fetcher).toHaveBeenCalledTimes(2)
  })
  it('disabled selected languages lead to Settings without deleting their saved preferences', async () => {
    const t = await setup()
    const saved = t.preferences.saved.value
    t.context.catalog = { ...manifest(), languages: [] }
    await t.refresh.refresh()
    expect(t.preferences.screen.value).toBe('settings')
    expect(t.preferences.saved.value).toBe(saved)
    expect(t.stories.items.value).toEqual([])
    expect(t.storage.setItem).not.toHaveBeenCalled()
  })
  it('cancels old work so a late response cannot overwrite a subsequent refresh', async () => {
    const t = await setup()
    const gate = deferred<Response>()
    t.context.hold = gate
    t.context.name = 'discarded'
    const old = t.refresh.refresh()
    await flushPromises()
    t.refresh.cancel()
    t.context.hold = null
    t.context.name = 'latest'
    await t.refresh.refresh()
    const snapshot = t.configuration.state.value
    gate.resolve(jsonResponse(selectedStory('nl')))
    await old
    expect(t.configuration.state.value).toBe(snapshot)
    expect(t.configuration.config.value?.app.name).toBe('latest')
    expect(t.preferences.busy.value).toBe(false)
  })
  it('does not refresh in Settings, Reader, Quiz or with the feature disabled', async () => {
    const t = await setup()
    t.preferences.openSettings()
    t.fetcher.mockClear()
    await t.refresh.refresh()
    expect(t.fetcher).not.toHaveBeenCalled()
    t.preferences.openStories()
    const item = t.stories.items.value[0]!
    if (item.status !== 'ready') throw new Error('Not ready')
    await t.preferences.openStory(item)
    await t.refresh.refresh()
    t.preferences.startQuiz()
    await t.refresh.refresh()
    expect(t.fetcher).not.toHaveBeenCalled()
    t.preferences.requestQuizExit()
    t.preferences.confirmQuizExit()
    t.preferences.closeStory()
    const disabled = config()
    disabled.features.pullToRefresh = false
    await t.preferences.initialize(disabled, manifest())
    await t.refresh.refresh()
    expect(t.fetcher).not.toHaveBeenCalled()
  })
  it('does not publish the wrong today if the local date changes during preparation', async () => {
    const t = await setup()
    const snapshot = t.configuration.state.value
    const gate = deferred<Response>()
    t.context.hold = gate
    const pending = t.refresh.refresh()
    await flushPromises()
    t.setDay(new Date(2026, 11, 8, 12))
    gate.resolve(jsonResponse(selectedStory('nl')))
    await pending
    expect(t.configuration.state.value).toBe(snapshot)
    expect(t.refresh.error.value).not.toBeNull()
  })
})

function touch(element: Element, type: string, x: number, y: number, count = 1) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', {
    value: Array.from({ length: count }, () => ({ clientX: x, clientY: y })),
  })
  element.dispatchEvent(event)
  return event
}
describe('pull gesture', () => {
  async function render() {
    const enabled = ref(true)
    let top = 0
    const action = vi.fn<() => void>()
    let pull!: ReturnType<typeof usePullToRefresh>
    const wrapper = mount(
      defineComponent({
        setup() {
          const target = ref<HTMLElement | null>(null)
          pull = usePullToRefresh(
            target,
            () => enabled.value,
            action,
            () => top,
          )
          return { target }
        },
        template:
          '<section ref="target"><p>Stories</p><button>Control</button><button class="read-story">Story</button></section>',
      }),
    )
    await flushPromises()
    return {
      wrapper,
      pull,
      action,
      enabled,
      setTop: (value: number) => {
        top = value
      },
    }
  }
  it('claims only a downward pull from top and refreshes on release beyond threshold', async () => {
    const t = await render()
    touch(t.wrapper.get('.read-story').element, 'touchstart', 10, 10)
    const movement = touch(t.wrapper.element, 'touchmove', 12, 170)
    expect(movement.defaultPrevented).toBe(true)
    expect(t.pull.armed.value).toBe(true)
    expect(t.action).not.toHaveBeenCalled()
    touch(t.wrapper.element, 'touchend', 12, 170, 0)
    expect(t.action).toHaveBeenCalledTimes(1)
    expect(t.pull.distance.value).toBe(0)
    t.wrapper.unmount()
  })
  it('ignores mid-scroll starts, short/horizontal pulls, controls, multitouch and cancellation', async () => {
    const t = await render()
    const el = t.wrapper.element
    t.setTop(10)
    touch(el, 'touchstart', 0, 0)
    t.setTop(0)
    touch(el, 'touchmove', 0, 200)
    touch(el, 'touchend', 0, 200, 0)
    for (const [x, y] of [
      [0, 30],
      [200, 100],
    ]) {
      touch(el, 'touchstart', 0, 0)
      touch(el, 'touchmove', x!, y!)
      touch(el, 'touchend', x!, y!, 0)
    }
    touch(t.wrapper.get('button').element, 'touchstart', 0, 0)
    touch(el, 'touchmove', 0, 200)
    touch(el, 'touchend', 0, 200, 0)
    touch(el, 'touchstart', 0, 0)
    touch(el, 'touchmove', 0, 200, 2)
    touch(el, 'touchend', 0, 200, 0)
    touch(el, 'touchstart', 0, 0)
    touch(el, 'touchmove', 0, 200)
    touch(el, 'touchcancel', 0, 200, 0)
    touch(el, 'touchend', 0, 200, 0)
    expect(t.action).not.toHaveBeenCalled()
    t.wrapper.unmount()
  })
  it('cleans up when disabled/unmounted and cancels an already armed gesture', async () => {
    const t = await render()
    const el = t.wrapper.element
    touch(el, 'touchstart', 0, 0)
    touch(el, 'touchmove', 0, 200)
    t.enabled.value = false
    await flushPromises()
    touch(el, 'touchend', 0, 200, 0)
    expect(t.action).not.toHaveBeenCalled()
    expect(t.pull.distance.value).toBe(0)
    t.wrapper.unmount()
    touch(el, 'touchstart', 0, 0)
    touch(el, 'touchmove', 0, 200)
    touch(el, 'touchend', 0, 200, 0)
    expect(t.action).not.toHaveBeenCalled()
  })
})

describe('refresh UI integration', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 7, 12))
    vi.stubGlobal('matchMedia', systemTheme().query)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  it('keeps archive/config/feed on failure, shows Retry, then swaps all without a loading gap', async () => {
    const t = await setup()
    binding.config = t.configuration
    binding.preferences = t.preferences
    binding.stories = t.stories
    t.preferences.selectDate('2026-12-04')
    const wrapper = mount(App, { attachTo: document.body })
    await flushPromises()
    const oldText = wrapper.get('.story-card').text()
    const refresh = wrapper.get('.refresh-button')
    expect(refresh.text()).toBe('Refresh stories')
    expect(
      wrapper.get('.stories-feed').element.compareDocumentPosition(refresh.element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    t.context.name = 'new'
    t.context.fault = 'story'
    await wrapper.get('.refresh-button').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('previous data')
    expect(wrapper.get('.story-card').text()).toBe(oldText)
    expect(t.configuration.config.value?.app.name).toBe('old')
    expect(t.preferences.activeDate.value).toBe('2026-12-04')
    t.context.fault = ''
    const gate = deferred<Response>()
    t.context.hold = gate
    await wrapper.get('.refresh-error button').trigger('click')
    await flushPromises()
    expect(wrapper.get('.refresh-indicator').text()).toContain('Refreshing')
    expect(wrapper.get('.refresh-button').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.story-card').text()).toBe(oldText)
    expect(wrapper.get('.bottom-nav button').attributes('disabled')).toBeDefined()
    gate.resolve(jsonResponse(selectedStory('nl')))
    await flushPromises()
    expect(wrapper.find('.refresh-error').exists()).toBe(false)
    expect(t.preferences.activeDate.value).toBe('2026-12-07')
    expect(wrapper.findAll('.story-card')).toHaveLength(2)
    expect(wrapper.find('.state-panel[role="status"]').exists()).toBe(false)
    expect(document.activeElement?.id).toBe('stories-heading')
    await wrapper.get('img').trigger('error')
    expect(wrapper.find('[aria-label="Image unavailable"]').exists()).toBe(true)
    expect(t.configuration.config.value?.app.name).toBe('new')
    wrapper.unmount()
  })
})
