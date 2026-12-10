import { describe, expect, it, vi } from 'vitest'
import { createPreferencesState, usePreferences } from '@/composables/usePreferences'
import {
  createLocalPreferencesStore,
  PREFERENCES_KEY,
  type PreferencesStore,
} from '@/services/preferences'
import { config, manifest } from './fixtures'
import { memoryStorage, preferences } from './preferences-fixtures'
import { localDate } from '@/utils/dates'

const today = new Date(2026, 11, 7, 12)
function setup(raw: string | null = null) {
  const storage = memoryStorage(raw)
  const store = createLocalPreferencesStore(() => storage)
  return { storage, state: createPreferencesState(store, () => today) }
}
describe('preference application state', () => {
  it('discards failed and unsaved edits when leaving Settings without writing or losing archive context', async () => {
    const { state, storage } = setup(JSON.stringify(preferences()))
    await state.initialize(config(), manifest())
    const date = state.availableDates.value.find((date) => date < localDate(today))
    if (!date) throw new Error('Archive fixture required')
    state.selectDate(date)
    state.openSettings()
    state.selectLanguage('nl', false)
    state.setLevel('en', 'B1')
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('Full')
    })
    await state.save()
    expect(state.writeError.value).toBeTruthy()
    expect(state.canCancelSettings.value).toBe(true)
    state.openStories()
    expect(state.screen.value).toBe('stories')
    expect(state.activeDate.value).toBe(date)
    expect(state.draft.value).toEqual(preferences())
    expect(state.saved.value).toEqual(preferences())
    expect(state.writeError.value).toBeNull()
    expect(storage.setItem).toHaveBeenCalledTimes(1)
    state.openSettings()
    expect(state.draft.value).toEqual(preferences())
  })
  it('cannot cancel required setup or escape while a save is pending', async () => {
    const { state } = setup()
    await state.initialize(config(), manifest())
    expect(state.canCancelSettings.value).toBe(false)
    state.selectLanguage('en', true)
    state.openStories()
    expect(state.screen.value).toBe('settings')
    const write = vi.fn<PreferencesStore['write']>()
    let finish!: () => void
    write.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    const editing = createPreferencesState({
      read: async () => preferences(),
      write,
      reset: async () => {},
    })
    await editing.initialize(config(), manifest())
    editing.openSettings()
    editing.setLevel('en', 'B1')
    const pending = editing.save()
    expect(editing.canCancelSettings.value).toBe(false)
    editing.openStories()
    expect(editing.screen.value).toBe('settings')
    finish()
    await pending
    expect(editing.saved.value?.languages.en).toBe('B1')
  })
  it('starts without selected languages, uses config default font and requires an active language', async () => {
    const { state, storage } = setup()
    const settings = config()
    settings.appearance.defaultFontSize = 'small'
    await state.initialize(settings, manifest())
    expect(state.phase.value).toBe('ready')
    expect(state.screen.value).toBe('settings')
    expect(state.draft.value).toEqual({ schemaVersion: 1, languages: {}, fontSize: 'small' })
    expect(state.saved.value).toBeNull()
    expect(state.canSave.value).toBe(false)
    await state.save()
    expect(storage.setItem).not.toHaveBeenCalled()
    state.openStories()
    expect(state.screen.value).toBe('settings')
  })
  it('chooses A1 by default, changes levels separately, and navigates only after saving', async () => {
    const { state, storage } = setup()
    await state.initialize(config(), manifest())
    state.selectLanguage('nl', true)
    state.selectLanguage('en', true)
    expect(state.draft.value?.languages).toEqual({ nl: 'A1', en: 'A1' })
    state.setLevel('nl', 'B2')
    state.setLevel('en', 'A0')
    expect(state.saved.value).toBeNull()
    await state.save()
    expect(state.saved.value?.languages).toEqual({ nl: 'B2', en: 'A0' })
    expect(state.screen.value).toBe('stories')
    expect(state.activeDate.value).toBe(localDate(today))
    const record = JSON.parse(storage.values.get(PREFERENCES_KEY) ?? '')
    expect(Object.keys(record).sort()).toEqual(['fontSize', 'languages', 'schemaVersion'])
  })
  it('restores persisted selections/font but initializes screen and day for the new session', async () => {
    const { state } = setup(JSON.stringify(preferences()))
    await state.initialize(config(), manifest())
    expect(state.screen.value).toBe('stories')
    expect(state.activeDate.value).toBe(localDate(today))
    expect(state.saved.value).toEqual(preferences())
    state.openSettings()
    const nextSession = createPreferencesState(
      createLocalPreferencesStore(() => memoryStorage(JSON.stringify(preferences()))),
      () => new Date(2026, 11, 8, 12),
    )
    await nextSession.initialize(config(), manifest())
    expect(nextSession.screen.value).toBe('stories')
    expect(nextSession.activeDate.value).toBe('2026-12-08')
  })
  it('sorts by language name and never preselects newly available languages', async () => {
    const { state } = setup(JSON.stringify(preferences()))
    const catalog = manifest()
    catalog.languages.reverse()
    catalog.languages.push({ code: 'fr', name: 'Français', dates: [] })
    await state.initialize(config(), catalog)
    expect(state.languages.value.map((language) => language.code)).toEqual(['en', 'fr', 'nl'])
    expect(state.draft.value?.languages.fr).toBeUndefined()
    expect(catalog.languages[0]?.code).toBe('nl')
  })
  it('keeps preferences when all selected languages are disabled and merges a new active selection', async () => {
    const original = { ...preferences(), languages: { nl: 'B2' as const } }
    const { state, storage } = setup(JSON.stringify(original))
    const onlyEnglish = {
      ...manifest(),
      languages: manifest().languages.filter((language) => language.code === 'en'),
    }
    await state.initialize(config(), onlyEnglish)
    expect(state.screen.value).toBe('settings')
    expect(state.allSelectedUnavailable.value).toBe(true)
    expect(state.canSave.value).toBe(false)
    expect(state.saved.value).toEqual(original)
    expect(storage.setItem).not.toHaveBeenCalled()
    state.selectLanguage('en', true)
    await state.save()
    expect(state.saved.value).toEqual({ ...original, languages: { nl: 'B2', en: 'A1' } })
    await state.initialize(config(), manifest())
    expect(state.draft.value?.languages.nl).toBe('B2')
    expect(state.saved.value?.fontSize).toBe('large')
  })
  it('returns to Settings when the current manifest disables the only selected language', async () => {
    const { state, storage } = setup(JSON.stringify({ ...preferences(), languages: { nl: 'A2' } }))
    await state.initialize(config(), manifest())
    expect(state.screen.value).toBe('stories')
    await state.initialize(config(), { ...manifest(), languages: [] })
    expect(state.screen.value).toBe('settings')
    expect(state.draft.value?.languages.nl).toBe('A2')
    expect(state.canSave.value).toBe(false)
    await state.initialize(config(), manifest())
    expect(state.draft.value?.languages.nl).toBe('A2')
    expect(state.hasSavedActiveLanguage.value).toBe(true)
    expect(storage.getItem).toHaveBeenCalledTimes(1)
    expect(storage.setItem).not.toHaveBeenCalled()
  })
  it('explicit deselection removes an active language but preserves disabled preferences', async () => {
    const original = {
      ...preferences(),
      languages: { en: 'A0' as const, nl: 'B2' as const, fr: 'A2' as const },
    }
    const { state } = setup(JSON.stringify(original))
    await state.initialize(config(), manifest())
    state.openSettings()
    state.selectLanguage('en', false)
    await state.save()
    expect(state.saved.value?.languages).toEqual({ nl: 'B2', fr: 'A2' })
    state.selectLanguage('en', true)
    expect(state.draft.value?.languages.en).toBe('A1')
  })
  it('does not select unavailable codes or mutate unchecked/invalid levels', async () => {
    const { state } = setup()
    await state.initialize(config(), manifest())
    state.selectLanguage('fr', true)
    state.setLevel('en', 'B2')
    expect(state.draft.value?.languages).toEqual({})
    state.selectLanguage('en', true)
    state.setLevel('en', 'C1')
    expect(state.draft.value?.languages.en).toBe('A1')
  })
  it('read failures offer retry without creating or replacing saved preferences', async () => {
    const { state, storage } = setup(JSON.stringify(preferences()))
    storage.getItem.mockImplementationOnce(() => {
      throw new Error('Blocked')
    })
    await state.initialize(config(), manifest())
    expect(state.phase.value).toBe('read-error')
    expect(state.draft.value).toBeNull()
    expect(state.saved.value).toBeNull()
    expect(storage.setItem).not.toHaveBeenCalled()
    await state.retryRead()
    expect(state.phase.value).toBe('ready')
    expect(state.saved.value).toEqual(preferences())
  })
  it('damaged/unknown preferences wait for explicit reset, and reset failures can be retried', async () => {
    const raw = JSON.stringify({ ...preferences(), schemaVersion: 2 })
    const { state, storage } = setup(raw)
    await state.initialize(config(), manifest())
    expect(state.phase.value).toBe('invalid')
    await state.save()
    expect(storage.values.get(PREFERENCES_KEY)).toBe(raw)
    storage.removeItem.mockImplementationOnce(() => {
      throw new Error('Blocked')
    })
    await state.reset()
    expect(state.phase.value).toBe('invalid')
    expect(state.resetError.value).toBeTruthy()
    expect(storage.values.get(PREFERENCES_KEY)).toBe(raw)
    await state.reset()
    expect(state.phase.value).toBe('ready')
    expect(state.screen.value).toBe('settings')
    expect(state.draft.value?.languages).toEqual({})
    expect(state.saved.value).toBeNull()
    expect(state.canSave.value).toBe(false)
    expect(storage.values.has(PREFERENCES_KEY)).toBe(false)
  })
  it('can recover corrected data with Retry without a reset', async () => {
    const { state, storage } = setup('{')
    await state.initialize(config(), manifest())
    storage.values.set(PREFERENCES_KEY, JSON.stringify(preferences()))
    await state.retryRead()
    expect(state.saved.value).toEqual(preferences())
    expect(state.screen.value).toBe('stories')
    expect(storage.removeItem).not.toHaveBeenCalled()
  })
  it('failed writes retain the form and previous saved value; successful retry uses the same choices', async () => {
    const { state, storage } = setup(JSON.stringify(preferences()))
    await state.initialize(config(), manifest())
    state.openSettings()
    state.setLevel('en', 'B1')
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('Full')
    })
    await state.save()
    expect(state.screen.value).toBe('settings')
    expect(state.writeError.value).toBeTruthy()
    expect(state.saved.value).toEqual(preferences())
    expect(state.draft.value?.languages.en).toBe('B1')
    expect(JSON.parse(storage.values.get(PREFERENCES_KEY) ?? '')).toEqual(preferences())
    await state.save()
    expect(state.screen.value).toBe('stories')
    expect(state.saved.value?.languages.en).toBe('B1')
  })
  it('guards duplicate saves and edits while an asynchronous write is pending', async () => {
    let finish: () => void = () => {
      throw new Error('Not waiting')
    }
    const store: PreferencesStore = {
      read: vi.fn<PreferencesStore['read']>().mockResolvedValue(null),
      write: vi.fn<PreferencesStore['write']>(
        () =>
          new Promise((resolve) => {
            finish = resolve
          }),
      ),
      reset: vi.fn<PreferencesStore['reset']>().mockResolvedValue(),
    }
    const state = createPreferencesState(store, () => today)
    await state.initialize(config(), manifest())
    state.selectLanguage('en', true)
    const write = state.save()
    expect(state.operation.value).toBe('saving')
    expect(state.screen.value).toBe('settings')
    expect(state.saved.value).toBeNull()
    state.setLevel('en', 'B2')
    state.selectLanguage('nl', true)
    await state.save()
    expect(store.write).toHaveBeenCalledTimes(1)
    expect(state.draft.value?.languages).toEqual({ en: 'A1' })
    finish()
    await write
    expect(state.screen.value).toBe('stories')
  })
  it('Stories uses saved preferences and discards unsaved form changes', async () => {
    const { state, storage } = setup(JSON.stringify(preferences()))
    await state.initialize(config(), manifest())
    state.openSettings()
    state.setLevel('en', 'B1')
    state.openStories()
    expect(state.saved.value?.languages.en).toBe('A0')
    state.openSettings()
    expect(state.draft.value?.languages.en).toBe('A0')
    expect(storage.setItem).not.toHaveBeenCalled()
  })
  it('shares one application state across consumers', () => {
    expect(usePreferences()).toBe(usePreferences())
  })
})
