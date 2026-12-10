import { describe, expect, it } from 'vitest'
import { createPreferencesState } from '@/composables/usePreferences'
import type { ReadyFeedItem } from '@/composables/useStories'
import { createLocalPreferencesStore, PREFERENCES_KEY } from '@/services/preferences'
import { config, manifest } from './fixtures'
import { memoryStorage } from './preferences-fixtures'
import { selectedPreferences, selectedStory } from './stories-fixtures'

const today = () => new Date(2026, 11, 7, 12)
function item(): ReadyFeedItem {
  return {
    language: 'en',
    name: 'English',
    level: 'A0',
    date: '2026-12-07',
    status: 'ready',
    story: selectedStory('en'),
    imageUrl: 'https://example.com/image.webp',
  }
}
async function setup() {
  const storage = memoryStorage(JSON.stringify(selectedPreferences()))
  const state = createPreferencesState(
    createLocalPreferencesStore(() => storage),
    today,
  )
  await state.initialize(config(), manifest())
  return { storage, state }
}
describe('reader navigation and font persistence', () => {
  it('opens a selected loaded story, returns to the same date and never persists navigation', async () => {
    const { state, storage } = await setup()
    const original = storage.values.get(PREFERENCES_KEY)
    await state.openStory(item())
    expect(state.screen.value).toBe('story')
    expect(state.selectedStory.value?.level).toBe('A0')
    state.closeStory()
    expect(state.screen.value).toBe('stories')
    expect(state.activeDate.value).toBe('2026-12-07')
    expect(state.selectedStory.value).toBeNull()
    expect(storage.values.get(PREFERENCES_KEY)).toBe(original)
    expect(storage.setItem).not.toHaveBeenCalled()
  })
  it('does not open a stale date, unselected language or stale level', async () => {
    const { state } = await setup()
    for (const invalid of [
      { ...item(), date: '2026-12-06' },
      { ...item(), language: 'fr' },
      { ...item(), level: 'B2' as const },
    ]) {
      await state.openStory(invalid)
      expect(state.screen.value).toBe('stories')
    }
  })
  it('preserves reading on a manifest change, then returns to Settings if no selections remain active', async () => {
    const { state } = await setup()
    await state.openStory(item())
    await state.initialize(config(), { ...manifest(), languages: [] })
    expect(state.screen.value).toBe('story')
    state.closeStory()
    expect(state.screen.value).toBe('settings')
  })
  it('persists all three font options without leaving Reader or changing languages', async () => {
    const { state, storage } = await setup()
    await state.openStory(item())
    for (const size of ['large', 'small', 'medium'] as const) {
      await state.changeFontSize(size)
      expect(state.fontSize.value).toBe(size)
      expect(state.saved.value?.fontSize).toBe(size)
      expect(state.screen.value).toBe('story')
      expect(state.saved.value?.languages).toEqual({ en: 'A0', nl: 'B2' })
    }
    expect(storage.setItem).toHaveBeenCalledTimes(3)
  })
  it('font persistence keeps saved languages after Settings edits are discarded', async () => {
    const { state } = await setup()
    state.openSettings()
    state.setLevel('en', 'B1')
    state.openStories()
    await state.openStory(item())
    await state.changeFontSize('large')
    expect(state.saved.value?.languages.en).toBe('A0')
    expect(state.draft.value?.languages.en).toBe('A0')
    expect(state.draft.value?.fontSize).toBe('large')
  })
  it('failed font saving preserves the chosen size and old stored data, then Retry saves it', async () => {
    const { state, storage } = await setup()
    await state.openStory(item())
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('Full')
    })
    await state.changeFontSize('large')
    expect(state.screen.value).toBe('story')
    expect(state.fontSize.value).toBe('large')
    expect(state.fontError.value).toBeTruthy()
    expect(state.saved.value?.fontSize).toBe('medium')
    expect(JSON.parse(storage.values.get(PREFERENCES_KEY) ?? '').fontSize).toBe('medium')
    await state.retryFontSize()
    expect(state.fontError.value).toBeNull()
    expect(state.saved.value?.fontSize).toBe('large')
    const nextSession = createPreferencesState(
      createLocalPreferencesStore(() => storage),
      today,
    )
    await nextSession.initialize(config(), manifest())
    expect(nextSession.fontSize.value).toBe('large')
    expect(nextSession.screen.value).toBe('stories')
    expect(nextSession.selectedStory.value).toBeNull()
  })
  it('hiding font controls keeps the saved choice and rejects new changes', async () => {
    const { state, storage } = await setup()
    await state.openStory(item())
    await state.changeFontSize('large')
    const next = config()
    next.features.fontSizeControl = false
    await state.initialize(next, manifest())
    await state.changeFontSize('small')
    expect(state.fontSize.value).toBe('large')
    expect(storage.setItem).toHaveBeenCalledTimes(1)
    expect(state.screen.value).toBe('story')
  })
  it('invalid or unchanged font choices do not write to storage', async () => {
    const { state, storage } = await setup()
    await state.openStory(item())
    await state.changeFontSize('huge')
    await state.changeFontSize('medium')
    expect(storage.setItem).not.toHaveBeenCalled()
  })
})
