import type { Fetcher } from '@/services/http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { systemTheme } from './theme-fixtures'
import { flushPromises, mount } from '@vue/test-utils'
import { createConfigState } from '@/composables/useConfig'
import { config, jsonResponse, manifest, story } from './fixtures'

// Bind App to an isolated real composable instance for each test.
const binding = vi.hoisted(() => ({
  current: undefined as ReturnType<typeof createConfigState> | undefined,
}))
vi.mock('@/composables/useConfig', async (importOriginal) => {
  const module = await importOriginal<typeof import('@/composables/useConfig')>()
  return {
    ...module,
    useConfig: () => {
      if (!binding.current) throw new Error('Test state is not initialized')
      return binding.current
    },
  }
})
import App from '@/App.vue'

beforeEach(() => {
  vi.stubGlobal('matchMedia', systemTheme().query)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('startup and shared configuration', () => {
  it('retains the configured client and its story cache after startup', async () => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockResolvedValueOnce(jsonResponse(manifest()))
      .mockResolvedValueOnce(jsonResponse(story()))
    const state = createConfigState(() => 'https://example.com', fetcher)
    expect(state.content.value).toBeNull()
    await state.load()
    const content = state.content.value
    expect(content).not.toBeNull()
    const first = await content?.loadStory('en', '2026-12-07')
    expect(await content?.loadStory('en', '2026-12-07')).toBe(first)
    expect(fetcher).toHaveBeenCalledTimes(3)
  })
  it('shows loading, publishes only validated config plus manifest, and does not request stories', async () => {
    let finish: (value: Response) => void = () => {
      throw new Error('Not waiting')
    }
    const fetcher = vi
      .fn<Fetcher>()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve
          }),
      )
      .mockResolvedValueOnce(jsonResponse(manifest()))
    const state = createConfigState(() => 'https://example.com', fetcher)
    binding.current = state
    const wrapper = mount(App, { global: { stubs: { PreferencesShell: true } } })
    expect(wrapper.text()).toContain('Loading')
    expect(wrapper.attributes('aria-busy')).toBe('true')
    expect(state.config.value).toBeNull()
    finish(jsonResponse(config()))
    await flushPromises()
    expect(wrapper.text()).toContain('TEST APP')
    expect(wrapper.find('preferences-shell-stub').exists()).toBe(true)
    expect(wrapper.attributes('aria-busy')).toBe('false')
    expect(state.manifest.value).toEqual(manifest())
    expect(fetcher).toHaveBeenCalledTimes(2)
    await state.load()
    expect(fetcher).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
  it('manifest error shows Retry without publishing the otherwise valid configuration', async () => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockResolvedValueOnce(jsonResponse({ ...manifest(), schemaVersion: 2 }))
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockResolvedValueOnce(jsonResponse(manifest()))
    const state = createConfigState(() => 'https://example.com', fetcher)
    binding.current = state
    const wrapper = mount(App, { global: { stubs: { PreferencesShell: true } } })
    await flushPromises()
    expect(state.state.value.status).toBe('error')
    expect(state.config.value).toBeNull()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(state.state.value.status).toBe('ready')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(fetcher).toHaveBeenCalledTimes(4)
    wrapper.unmount()
  })
  it('configuration failure stops startup before manifest, and Retry reattempts config', async () => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse({ ...config(), schemaVersion: 2 }))
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockResolvedValueOnce(jsonResponse(manifest()))
    const state = createConfigState(() => 'https://example.com', fetcher)
    await state.load()
    expect(state.state.value.status).toBe('error')
    expect(state.config.value).toBeNull()
    expect(fetcher).toHaveBeenCalledTimes(1)
    await state.load()
    expect(state.state.value.status).toBe('ready')
    expect(fetcher).toHaveBeenCalledTimes(3)
  })
  it('missing URL gives error without making a network request', async () => {
    const fetcher = vi.fn<Fetcher>()
    const state = createConfigState(() => undefined, fetcher)
    await state.load()
    expect(state.state.value.status).toBe('error')
    expect(state.config.value).toBeNull()
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('coalesces overlapping startup calls', async () => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockResolvedValueOnce(jsonResponse(manifest()))
    const state = createConfigState(() => 'https://example.com', fetcher)
    const first = state.load()
    expect(state.load()).toBe(first)
    await first
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
})
