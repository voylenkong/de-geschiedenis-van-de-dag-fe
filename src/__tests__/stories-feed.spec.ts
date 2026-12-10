import { describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createStoriesState } from '@/composables/useStories'
import { createPreferencesState } from '@/composables/usePreferences'
import { createLocalPreferencesStore, PREFERENCES_KEY } from '@/services/preferences'
import { manifest, config, jsonResponse } from './fixtures'
import { storyClient, selectedPreferences, selectedStory } from './stories-fixtures'
import { memoryStorage } from './preferences-fixtures'
import { createContentService } from '@/services/content'
import { createHttpClient, type Fetcher } from '@/services/http'

const binding = vi.hoisted(() => ({
  feed: undefined as ReturnType<typeof createStoriesState> | undefined,
  preferences: undefined as ReturnType<typeof createPreferencesState> | undefined,
}))
vi.mock('@/composables/useStories', async (importOriginal) => {
  const module = await importOriginal<typeof import('@/composables/useStories')>()
  return {
    ...module,
    useStories: () => {
      if (!binding.feed) throw new Error('Test feed is not initialized')
      return binding.feed
    },
  }
})
vi.mock('@/composables/usePreferences', async (importOriginal) => {
  const module = await importOriginal<typeof import('@/composables/usePreferences')>()
  return {
    ...module,
    usePreferences: () => {
      if (!binding.preferences) throw new Error('Test preferences are not initialized')
      return binding.preferences
    },
  }
})
import StoriesFeed from '@/components/StoriesFeed.vue'
import PreferencesShell from '@/components/PreferencesShell.vue'

function render(content = storyClient(), catalog = manifest()) {
  binding.feed = createStoriesState(() => new Date(2026, 11, 7, 12))
  return {
    content,
    wrapper: mount(StoriesFeed, {
      props: {
        manifest: catalog,
        preferences: selectedPreferences(),
        date: '2026-12-07',
        content,
        quizEnabled: config().features.quiz,
      },
    }),
  }
}
describe('story cards and feed UI', () => {
  it('shows language, level and quiz count without repeating the shared date', async () => {
    const { wrapper } = render()
    await flushPromises()
    expect(wrapper.get('article .metadata').text()).toBe('English · A0')
    expect(wrapper.find('article time').exists()).toBe(false)
    expect(wrapper.get('article .card-footer').text()).toBe('3 questions')
    await wrapper.setProps({ quizEnabled: false })
    expect(wrapper.get('article .card-footer').text()).toBe('')
    expect(wrapper.find('.reading-time').exists()).toBe(false)
    expect(wrapper.find('[aria-label^="Read "]').exists()).toBe(true)
    wrapper.unmount()
  })
  it('opens Reader, retries a failed font write, and returns to the cached feed', async () => {
    binding.feed = createStoriesState(() => new Date(2026, 11, 7, 12))
    const storage = memoryStorage(JSON.stringify(selectedPreferences()))
    binding.preferences = createPreferencesState(
      createLocalPreferencesStore(() => storage),
      () => new Date(2026, 11, 7, 12),
    )
    const content = storyClient()
    const wrapper = mount(PreferencesShell, {
      props: { config: config(), manifest: manifest(), content },
      attachTo: document.body,
    })
    await flushPromises()
    await wrapper.get('article h3 button').trigger('click')
    expect(wrapper.get('#reader-heading').text()).toBe('en story A0')
    expect(wrapper.find('nav').exists()).toBe(false)
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('Full')
    })
    await wrapper.get('[aria-label="Increase text size"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.reader-copy').attributes('style')).toContain('20px')
    expect(wrapper.get('[role="alert"]').text()).toContain('could not be saved')
    expect(JSON.parse(storage.values.get(PREFERENCES_KEY) ?? '').fontSize).toBe('medium')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Retry')
      ?.trigger('click')
    await flushPromises()
    expect(JSON.parse(storage.values.get(PREFERENCES_KEY) ?? '').fontSize).toBe('large')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    await wrapper.get('.back').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(content.loadStory).toHaveBeenCalledTimes(2)
    expect(document.activeElement).toBe(wrapper.get('article h3 button').element)
    await wrapper.get('article h3 button').trigger('click')
    expect(wrapper.get('[aria-label="Increase text size"]').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
  it('renders image, language, distinct selected titles/levels/date and mandatory credit', async () => {
    const { wrapper } = render()
    expect(wrapper.text()).toContain('Loading stories')
    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(2)
    const [english, dutch] = wrapper.findAll('article')
    expect(english?.text()).toContain('English')
    expect(english?.get('h3').text()).toBe('en story A0')
    expect(dutch?.get('h3').text()).toBe('nl story B2')
    expect(english?.find('time').exists()).toBe(false)
    expect(english?.get('img').attributes('src')).toBe(
      'https://example.com/content/stories/en/2026-12-07/image.webp',
    )
    expect(english?.get('figcaption').text()).toBe('Test fixture credit')
    expect(wrapper.attributes('aria-busy')).toBe('false')
    expect(wrapper.text()).not.toContain('No stories for today yet')
    wrapper.unmount()
  })
  it('empty today does not display older/future content or HTTP errors', async () => {
    const catalog = manifest()
    catalog.languages.forEach((language) => {
      language.dates = ['2026-12-06', '2099-12-31']
    })
    const { wrapper, content } = render(storyClient(), catalog)
    await flushPromises()
    expect(wrapper.get('[role="status"] h2').text()).toBe('No stories for today yet')
    expect(wrapper.findAll('article')).toHaveLength(0)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(content.loadStory).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it('missing language story leaves the other card visible without Retry', async () => {
    const catalog = manifest()
    catalog.languages[1]!.dates = []
    const { wrapper } = render(storyClient(), catalog)
    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(wrapper.text()).toContain('English')
    expect(wrapper.find('[aria-label^="Retry "]').exists()).toBe(false)
    wrapper.unmount()
  })
  it('a failed story keeps other cards visible and can be retried independently', async () => {
    const content = storyClient()
    content.loadStory.mockRejectedValueOnce(new Error('Network failed'))
    const { wrapper } = render(content)
    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(wrapper.text()).toContain('Could not load the story in English.')
    expect(wrapper.get('.story-error button').attributes('aria-label')).toBe('Retry English')
    await wrapper.get('.story-error button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(content.loadStory).toHaveBeenCalledTimes(3)
    wrapper.unmount()
  })
  it('invalid JSON content is rejected by the real client while the other card still appears', async () => {
    const fetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(jsonResponse(config()))
      .mockResolvedValueOnce(jsonResponse({ ...selectedStory('en'), schemaVersion: 2 }))
      .mockResolvedValueOnce(jsonResponse(selectedStory('nl')))
    const content = createContentService('https://example.com', createHttpClient(fetcher))
    await content.loadConfig()
    binding.feed = createStoriesState(() => new Date(2026, 11, 7, 12))
    const wrapper = mount(StoriesFeed, {
      props: {
        manifest: manifest(),
        preferences: selectedPreferences(),
        date: '2026-12-07',
        content,
        quizEnabled: config().features.quiz,
      },
    })
    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(wrapper.get('article').text()).toContain('nl story B2')
    expect(wrapper.text()).toContain('Could not load the story in English.')
    wrapper.unmount()
  })
  it('broken images show a placeholder without removing the card or credit; a new URL resets it', async () => {
    const { wrapper, content } = render()
    await flushPromises()
    await wrapper.get('img').trigger('error')
    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(wrapper.get('[role="img"]').attributes('aria-label')).toBe('Image unavailable')
    expect(wrapper.findAll('figcaption')).toHaveLength(2)
    const next = storyClient()
    next.imageUrl.mockImplementation(
      (code, date) => 'https://example.com/' + code + '/' + date + '/new-image.webp',
    )
    await wrapper.setProps({ content: next })
    await flushPromises()
    expect(wrapper.find('[role="img"]').exists()).toBe(false)
    expect(wrapper.get('img').attributes('src')).toContain('new-image.webp')
    expect(content.loadStory).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
  it('credits with a URL always remain external links', async () => {
    const content = storyClient()
    const story = selectedStory('en')
    story.imageCredit = { text: 'Image author', url: 'https://example.com/credit' }
    content.loadStory.mockResolvedValueOnce(story)
    const { wrapper } = render(content)
    await flushPromises()
    expect(wrapper.get('figcaption a').attributes()).toMatchObject({
      href: 'https://example.com/credit',
      target: '_blank',
      rel: 'noopener noreferrer',
    })
    wrapper.unmount()
  })
  it('saved language/level changes update cards through Settings without saving intermediate edits', async () => {
    binding.feed = createStoriesState(() => new Date(2026, 11, 7, 12))
    const storage = memoryStorage(JSON.stringify(selectedPreferences()))
    binding.preferences = createPreferencesState(
      createLocalPreferencesStore(() => storage),
      () => new Date(2026, 11, 7, 12),
    )
    const content = storyClient()
    const wrapper = mount(PreferencesShell, {
      props: { config: config(), manifest: manifest(), content },
    })
    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(2)
    await wrapper
      .findAll('nav button')
      .find((button) => button.text() === 'Settings')
      ?.trigger('click')
    await wrapper.get('input[name="level-en"][value="B1"]').setValue(true)
    expect(binding.preferences.saved.value?.languages.en).toBe('A0')
    await wrapper.get('#language-nl').setValue(false)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(wrapper.get('h3').text()).toBe('en story B1')
    expect(wrapper.get('article').text()).not.toContain('Nederlands')
    wrapper.unmount()
  })
})
