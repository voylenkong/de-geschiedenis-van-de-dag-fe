import { describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPreferencesState } from '@/composables/usePreferences'
import { createStoriesState } from '@/composables/useStories'
import { createLocalPreferencesStore, PREFERENCES_KEY } from '@/services/preferences'
import { config, manifest } from './fixtures'
import { memoryStorage } from './preferences-fixtures'
import { selectedPreferences, selectedStory, storyClient } from './stories-fixtures'
import ArchiveNavigation from '@/components/ArchiveNavigation.vue'

const binding = vi.hoisted(() => ({
  preferences: undefined as ReturnType<typeof createPreferencesState> | undefined,
  feed: undefined as ReturnType<typeof createStoriesState> | undefined,
}))
vi.mock('@/composables/usePreferences', async (original) => ({
  ...(await original<typeof import('@/composables/usePreferences')>()),
  usePreferences: () => {
    if (!binding.preferences) throw new Error('Missing state')
    return binding.preferences
  },
}))
vi.mock('@/composables/useStories', async (original) => ({
  ...(await original<typeof import('@/composables/useStories')>()),
  useStories: () => {
    if (!binding.feed) throw new Error('Missing state')
    return binding.feed
  },
}))
import PreferencesShell from '@/components/PreferencesShell.vue'

function setup(catalog = manifest(), settings = config(), day = new Date(2026, 11, 7, 12)) {
  const storage = memoryStorage(JSON.stringify(selectedPreferences()))
  const state = createPreferencesState(
    createLocalPreferencesStore(() => storage),
    () => day,
  )
  return {
    state,
    storage,
    catalog,
    settings,
    initialize: () => state.initialize(settings, catalog),
  }
}

describe('archive state', () => {
  it('unions selected active language dates, deduplicates/sorts and excludes future/unselected dates', async () => {
    const test = setup()
    test.catalog.languages[1]!.dates.push('2026-12-06')
    test.catalog.languages.push({ code: 'fr', name: 'Français', dates: ['2020-01-01'] })
    await test.initialize()
    expect(test.state.availableDates.value).toEqual(['2026-12-04', '2026-12-06', '2026-12-07'])
    test.state.selectDate('2026-12-06')
    expect(test.state.activeDate.value).toBe('2026-12-06')
    for (const date of ['2026-12-05', '2099-12-31', '2026-02-30', '2020-01-01', 'bad'])
      test.state.selectDate(date)
    expect(test.state.activeDate.value).toBe('2026-12-06')
    expect(test.storage.setItem).not.toHaveBeenCalled()
  })
  it('returns to an empty today, supports deep history and never persists dates', async () => {
    const test = setup(undefined, undefined, new Date(2026, 11, 8, 12))
    test.catalog.languages[0]!.dates.push('1800-01-01')
    await test.initialize()
    test.state.selectDate('1800-01-01')
    expect(test.state.activeDate.value).toBe('1800-01-01')
    test.state.backToToday()
    expect(test.state.activeDate.value).toBe('2026-12-08')
    expect(test.state.availableDates.value).not.toContain('2026-12-08')
    expect(test.storage.setItem).not.toHaveBeenCalled()
  })
  it('preserves archive across Reader and Settings/Save and applies a new level', async () => {
    const test = setup()
    await test.initialize()
    test.state.selectDate('2026-12-04')
    await test.state.openStory({
      status: 'ready',
      language: 'en',
      name: 'English',
      level: 'A0',
      date: '2026-12-04',
      imageUrl: '',
      story: selectedStory('en', '2026-12-04'),
    })
    test.state.selectDate('2026-12-07')
    test.state.backToToday()
    expect(test.state.screen.value).toBe('story')
    expect(test.state.activeDate.value).toBe('2026-12-04')
    test.state.closeStory()
    test.state.openSettings()
    test.state.setLevel('en', 'B1')
    await test.state.save()
    expect(test.state.activeDate.value).toBe('2026-12-04')
    expect(test.state.saved.value?.languages.en).toBe('B1')
    expect(JSON.parse(test.storage.values.get(PREFERENCES_KEY)!)).toEqual(
      selectedPreferences({ en: 'B1', nl: 'B2' }),
    )
  })
  it('returns to today if selection removes that archive date or archive is disabled; Reader is not interrupted', async () => {
    const test = setup()
    await test.initialize()
    test.state.selectDate('2026-12-04')
    test.state.openSettings()
    test.state.selectLanguage('en', false)
    await test.state.save()
    expect(test.state.activeDate.value).toBe('2026-12-07')
    test.state.openSettings()
    test.state.selectLanguage('en', true)
    await test.state.save()
    test.state.selectDate('2026-12-04')
    await test.state.openStory({
      status: 'ready',
      language: 'en',
      name: 'English',
      level: 'A1',
      date: '2026-12-04',
      imageUrl: '',
      story: selectedStory('en', '2026-12-04'),
    })
    const disabled = config()
    disabled.features.archive = false
    await test.state.initialize(disabled, test.catalog)
    expect(test.state.screen.value).toBe('story')
    expect(test.state.activeDate.value).toBe('2026-12-04')
    test.state.closeStory()
    expect(test.state.activeDate.value).toBe('2026-12-07')
    test.state.selectDate('2026-12-04')
    expect(test.state.activeDate.value).toBe('2026-12-07')
  })
})

describe('archive date controls', () => {
  it('skips gaps, disables boundaries and offers return from archive even when today is empty', async () => {
    const wrapper = mount(ArchiveNavigation, {
      props: { date: '2026-12-08', today: '2026-12-08', dates: ['2026-12-04', '2026-12-07'] },
    })
    expect(wrapper.get('[aria-label="Next date"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[aria-label="Previous date"]').trigger('click')
    expect(wrapper.emitted('select')).toEqual([['2026-12-07']])
    await wrapper.setProps({ date: '2026-12-04' })
    expect(wrapper.get('[aria-label="Previous date"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[aria-label="Next date"]').trigger('click')
    expect(wrapper.emitted('select')?.slice(-1)[0]).toEqual(['2026-12-07'])
    await wrapper.get('.back-today').trigger('click')
    expect(wrapper.emitted('today')).toHaveLength(1)
    wrapper.unmount()
  })
  it('calendar disables missing/future dates, selects valid days and closes accessibly', async () => {
    const wrapper = mount(ArchiveNavigation, {
      props: {
        date: '2026-12-07',
        today: '2026-12-07',
        dates: ['2026-11-30', '2026-12-04', '2026-12-07'],
      },
      attachTo: document.body,
    })
    const dateButton = wrapper.get('.date-controls .calendar-toggle')
    expect(dateButton.attributes('aria-label')).toBe('Choose date, 7 December 2026')
    expect(dateButton.get('time').attributes('datetime')).toBe('2026-12-07')
    expect(dateButton.text()).toBe('7 December 2026')
    expect(wrapper.findAll('.calendar-toggle')).toHaveLength(1)
    expect(dateButton.attributes('aria-expanded')).toBe('false')
    await dateButton.trigger('click')
    expect(dateButton.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('[aria-label="5 December 2026"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[aria-label="8 December 2026"]').attributes('disabled')).toBeDefined()
    expect(document.activeElement?.getAttribute('aria-label')).toBe('7 December 2026')
    await wrapper.get('[aria-label="4 December 2026"]').trigger('click')
    expect(wrapper.emitted('select')).toEqual([['2026-12-04']])
    expect(wrapper.find('.calendar').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('.calendar-toggle').element)
    await wrapper.get('.calendar-toggle').trigger('click')
    expect(wrapper.find('[aria-label="Previous month"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Next month"]').exists()).toBe(false)
    await wrapper.get('[aria-label="Calendar month"]').setValue('2026-11')
    expect(wrapper.get('input').element.value).toBe('2026-11')
    await wrapper.get('[aria-label="30 November 2026"]').trigger('click')
    expect(wrapper.emitted('select')?.slice(-1)[0]).toEqual(['2026-11-30'])
    expect(document.activeElement).toBe(dateButton.element)
    await dateButton.trigger('click')
    await wrapper.get('.calendar').trigger('keydown', { key: 'Escape' })
    expect(wrapper.get('.calendar-toggle').attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })
  it('supports direct month jumps across centuries and rejects out-of-range months', async () => {
    const wrapper = mount(ArchiveNavigation, {
      props: { date: '2026-12-07', today: '2026-12-07', dates: ['1800-01-01', '2026-12-07'] },
    })
    await wrapper.get('.calendar-toggle').trigger('click')
    await wrapper.get('input').setValue('1800-01')
    expect(wrapper.get('[aria-label="1 January 1800"]').attributes('disabled')).toBeUndefined()
    await wrapper.get('input').setValue('1799-12')
    expect(wrapper.get('input').element.value).toBe('1800-01')
    await wrapper.get('input').setValue('2099-01')
    expect(wrapper.find('[aria-label="1 January 2099"]').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('archive feed integration', () => {
  it('Back to today shows an empty current day without substituting or loading yesterday', async () => {
    const day = new Date(2026, 11, 8, 12)
    const test = setup(undefined, undefined, day)
    binding.preferences = test.state
    binding.feed = createStoriesState(() => day)
    const content = storyClient()
    const wrapper = mount(PreferencesShell, {
      props: { config: test.settings, manifest: test.catalog, content },
    })
    await flushPromises()
    expect(content.loadStory).not.toHaveBeenCalled()
    await wrapper.get('[aria-label="Previous date"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.story-card')).toHaveLength(2)
    content.loadStory.mockClear()
    await wrapper.get('.back-today').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('No stories for today yet')
    expect(wrapper.findAll('.story-card')).toHaveLength(0)
    expect(content.loadStory).not.toHaveBeenCalled()
    expect(test.state.activeDate.value).toBe('2026-12-08')
    wrapper.unmount()
  })
  it('ignores a slow response for the previous date after a date change', async () => {
    const feed = createStoriesState(() => new Date(2026, 11, 7, 12))
    const content = storyClient()
    let finish!: (story: ReturnType<typeof selectedStory>) => void
    content.loadStory.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const request = {
      manifest: manifest(),
      preferences: selectedPreferences({ en: 'A1' }),
      content,
    }
    const old = feed.load({ ...request, date: '2026-12-04' })
    await feed.load({ ...request, date: '2026-12-07' })
    finish(selectedStory('en', '2026-12-04'))
    await old
    expect(feed.items.value[0]?.date).toBe('2026-12-07')
    expect(feed.items.value[0]?.status).toBe('ready')
  })
  it('loads only the chosen date/languages, keeps Reader context and applies saved levels in archive', async () => {
    const test = setup()
    binding.preferences = test.state
    binding.feed = createStoriesState(() => new Date(2026, 11, 7, 12))
    const content = storyClient()
    const wrapper = mount(PreferencesShell, {
      props: { config: test.settings, manifest: test.catalog, content },
      attachTo: document.body,
    })
    await flushPromises()
    content.loadStory.mockClear()
    await wrapper.get('[aria-label="Previous date"]').trigger('click')
    await flushPromises()
    expect(content.loadStory.mock.calls).toEqual([['en', '2026-12-04']])
    await wrapper.get('[aria-label="Read en story A0"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('.archive-navigation').exists()).toBe(false)
    await wrapper.get('.back').trigger('click')
    await flushPromises()
    expect(test.state.activeDate.value).toBe('2026-12-04')
    expect(document.activeElement?.id).toBe('read-story-en-2026-12-04')
    await wrapper.get('.bottom-nav button:last-child').trigger('click')
    await wrapper.get('input[name="level-en"][value="B1"]').setValue(true)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(test.state.activeDate.value).toBe('2026-12-04')
    expect(wrapper.find('[aria-label="Read en story B1"]').exists()).toBe(true)
    await wrapper.get('.back-today').trigger('click')
    await flushPromises()
    expect(test.state.activeDate.value).toBe('2026-12-07')
    const disabled = config()
    disabled.features.archive = false
    await wrapper.setProps({ config: disabled })
    await flushPromises()
    expect(wrapper.find('.archive-navigation').exists()).toBe(false)
    wrapper.unmount()
  })
})
