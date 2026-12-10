import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPreferencesState } from '@/composables/usePreferences'
import { createLocalPreferencesStore, PREFERENCES_KEY } from '@/services/preferences'
import { config, manifest } from './fixtures'
import { memoryStorage, preferences } from './preferences-fixtures'
import { storyClient } from './stories-fixtures'

const binding = vi.hoisted(() => ({
  current: undefined as ReturnType<typeof createPreferencesState> | undefined,
}))
vi.mock('@/composables/usePreferences', async (importOriginal) => {
  const module = await importOriginal<typeof import('@/composables/usePreferences')>()
  return {
    ...module,
    usePreferences: () => {
      if (!binding.current) throw new Error('Test state is not initialized')
      return binding.current
    },
  }
})
import PreferencesShell from '@/components/PreferencesShell.vue'

function render(
  raw: string | null = null,
  catalog = manifest(),
  prepare?: (storage: ReturnType<typeof memoryStorage>) => void,
) {
  const storage = memoryStorage(raw)
  prepare?.(storage)
  const state = createPreferencesState(
    createLocalPreferencesStore(() => storage),
    () => new Date(2026, 11, 7, 12),
  )
  binding.current = state
  const wrapper = mount(PreferencesShell, {
    props: { config: config(), manifest: catalog, content: storyClient() },
    global: { stubs: { StoriesFeed: true } },
  })
  return { storage, state, wrapper }
}
describe('Settings UI', () => {
  it('Cancel discards edits without saving and restores them on reopening', async () => {
    const { wrapper, storage } = render(JSON.stringify(preferences()))
    await flushPromises()
    await wrapper.get('.bottom-nav button:last-child').trigger('click')
    await wrapper.get('input[name="level-en"][value="B1"]').setValue(true)
    await wrapper.get('#language-nl').setValue(false)
    const cancel = wrapper.findAll('button').find((button) => button.text() === 'Cancel')
    expect(cancel).toBeDefined()
    await cancel!.trigger('click')
    await flushPromises()
    expect(wrapper.find('#stories-heading').exists()).toBe(true)
    expect(storage.setItem).not.toHaveBeenCalled()
    await wrapper.get('.bottom-nav button:last-child').trigger('click')
    expect(wrapper.get<HTMLInputElement>('input[name="level-en"]:checked').element.value).toBe(
      preferences().languages.en,
    )
    expect(wrapper.get<HTMLInputElement>('#language-nl').element.checked).toBe(true)
    wrapper.unmount()
  })
  it('first launch has no preselection, alphabetic languages, five levels and required selection', async () => {
    const { wrapper, storage } = render()
    expect(wrapper.text()).toContain('Loading settings')
    await flushPromises()
    expect(
      wrapper.findAll('input[type="checkbox"]').map((input) => input.attributes('value')),
    ).toEqual(['en', 'nl'])
    expect(wrapper.findAll('input:checked')).toHaveLength(0)
    expect(wrapper.findAll('button').some((button) => button.text() === 'Cancel')).toBe(false)
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    await wrapper.get('#language-en').setValue(true)
    expect(wrapper.get<HTMLInputElement>('input[name="level-en"]:checked').element.value).toBe('A1')
    expect(
      wrapper.findAll('input[name="level-en"]').map((input) => input.attributes('value')),
    ).toEqual(['A0', 'A1', 'A2', 'B1', 'B2'])
    await wrapper.get('input[name="level-en"][value="A0"]').setValue(true)
    await wrapper.get('#language-nl').setValue(true)
    await wrapper.get('input[name="level-nl"][value="B2"]').setValue(true)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('#stories-heading').text()).toBe("Today's stories")
    expect(wrapper.get('time').attributes('datetime')).toBe('2026-12-07')
    expect(JSON.parse(storage.values.get(PREFERENCES_KEY) ?? '').languages).toEqual({
      en: 'A0',
      nl: 'B2',
    })
    wrapper.unmount()
  })
  it('disabling the last checkbox disables Save again', async () => {
    const { wrapper } = render()
    await flushPromises()
    await wrapper.get('#language-en').setValue(true)
    await wrapper.get('#language-en').setValue(false)
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('select').exists()).toBe(false)
    wrapper.unmount()
  })
  it('read failure shows Retry without a form or automatic fallback', async () => {
    const { wrapper, storage } = render(JSON.stringify(preferences()), manifest(), (storage) => {
      storage.getItem.mockImplementationOnce(() => {
        throw new Error('Blocked')
      })
    })
    await flushPromises()
    expect(wrapper.text()).toContain('Unable to load settings')
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['Retry'])
    expect(storage.setItem).not.toHaveBeenCalled()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.find('#stories-heading').exists()).toBe(true)
    wrapper.unmount()
  })
  it('unknown version requires explicit Reset settings and failed reset remains retryable', async () => {
    const raw = JSON.stringify({ ...preferences(), schemaVersion: 2 })
    const { wrapper, storage } = render(raw)
    await flushPromises()
    expect(wrapper.text()).toContain('unsupported version')
    expect(storage.values.get(PREFERENCES_KEY)).toBe(raw)
    expect(storage.removeItem).not.toHaveBeenCalled()
    storage.removeItem.mockImplementationOnce(() => {
      throw new Error('Blocked')
    })
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Reset settings')
      ?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('could not be reset')
    expect(storage.values.get(PREFERENCES_KEY)).toBe(raw)
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Retry reset')
      ?.trigger('click')
    await flushPromises()
    expect(wrapper.find('#settings-heading').exists()).toBe(true)
    expect(wrapper.findAll('input:checked')).toHaveLength(0)
    expect(storage.values.has(PREFERENCES_KEY)).toBe(false)
    wrapper.unmount()
  })
  it('write failure keeps selections and level visible, then Retry saves them', async () => {
    const { wrapper, storage } = render()
    await flushPromises()
    await wrapper.get('#language-en').setValue(true)
    await wrapper.get('input[name="level-en"][value="B1"]').setValue(true)
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('Full')
    })
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('could not be saved')
    expect(wrapper.get('button[type="submit"]').text()).toBe('Retry')
    expect(wrapper.get<HTMLInputElement>('#language-en').element.checked).toBe(true)
    expect(wrapper.get<HTMLInputElement>('input[name="level-en"]:checked').element.value).toBe('B1')
    expect(wrapper.find('#stories-heading').exists()).toBe(false)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('#stories-heading').exists()).toBe(true)
    wrapper.unmount()
  })
  it('all selected languages disabled opens Settings, preserves them and restores them on reactivation', async () => {
    const raw = JSON.stringify({ ...preferences(), languages: { nl: 'B2' } })
    const onlyEnglish = {
      ...manifest(),
      languages: manifest().languages.filter((language) => language.code === 'en'),
    }
    const { wrapper, storage } = render(raw, onlyEnglish)
    await flushPromises()
    expect(wrapper.text()).toContain('selected languages are currently unavailable')
    expect(wrapper.find('#language-nl').exists()).toBe(false)
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(storage.values.get(PREFERENCES_KEY)).toBe(raw)
    await wrapper.setProps({ manifest: manifest() })
    expect(wrapper.get<HTMLInputElement>('#language-nl').element.checked).toBe(true)
    expect(wrapper.get<HTMLInputElement>('input[name="level-nl"]:checked').element.value).toBe('B2')
    expect(storage.setItem).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it('no available languages shows an explicit state and cannot save', async () => {
    const { wrapper, storage } = render(null, { ...manifest(), languages: [] })
    await flushPromises()
    expect(wrapper.text()).toContain('No languages are available')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(storage.setItem).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
