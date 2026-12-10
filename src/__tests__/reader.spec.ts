import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { ReadyFeedItem } from '@/composables/useStories'
import type { FontSize } from '@/types/contracts'
import { selectedStory } from './stories-fixtures'
import { config } from './fixtures'
import StoryReader from '@/components/StoryReader.vue'

export function readyItem(): ReadyFeedItem {
  const story = selectedStory('en')
  story.levels.B2.text = 'B2 story text.\n\nSecond paragraph.'
  story.levels.B2.moral = 'B2 moral.'
  story.imageCredit = {
    text: 'Image author and full license caption',
    url: 'https://example.com/image-credit',
  }
  story.sources = [
    {
      title: 'The complete, unabridged title of this test source',
      url: 'https://example.com/source',
    },
  ]
  return {
    language: 'en',
    name: 'English',
    level: 'B2',
    date: story.date,
    status: 'ready',
    story,
    imageUrl: 'https://example.com/image.webp',
  }
}
function props() {
  return {
    item: readyItem(),
    config: config(),
    fontSize: 'medium' as FontSize,
    busy: false,
    fontSaveFailed: false,
  }
}
describe('Reader content and controls', () => {
  it('steps through configured sizes and disables controls at the limits and while saving', async () => {
    const wrapper = mount(StoryReader, { props: { ...props(), fontSize: 'small' } })
    const decrease = () => wrapper.get('[aria-label="Decrease text size"]')
    const increase = () => wrapper.get('[aria-label="Increase text size"]')
    expect(decrease().attributes('disabled')).toBeDefined()
    await increase().trigger('click')
    expect(wrapper.emitted('fontSize')).toEqual([['medium']])
    await wrapper.setProps({ fontSize: 'medium' })
    await increase().trigger('click')
    expect(wrapper.emitted('fontSize')?.slice(-1)[0]).toEqual(['large'])
    await wrapper.setProps({ fontSize: 'large' })
    expect(increase().attributes('disabled')).toBeDefined()
    await decrease().trigger('click')
    expect(wrapper.emitted('fontSize')?.slice(-1)[0]).toEqual(['medium'])
    await wrapper.setProps({ fontSize: 'medium' })
    await decrease().trigger('click')
    expect(wrapper.emitted('fontSize')?.slice(-1)[0]).toEqual(['small'])
    await wrapper.setProps({ busy: true })
    await increase().trigger('click')
    await decrease().trigger('click')
    expect(wrapper.emitted('fontSize')).toHaveLength(4)
    await wrapper.setProps({
      config: { ...config(), features: { ...config().features, fontSizeControl: false } },
    })
    expect(wrapper.find('.font-control').exists()).toBe(false)
    wrapper.unmount()
  })
  it('shows selected level content, description, full source links and attribution', () => {
    const wrapper = mount(StoryReader, { props: props() })
    expect(wrapper.text()).toContain('English')
    expect(wrapper.text()).toContain('B2')
    expect(wrapper.get('h2').text()).toBe('en story B2')
    expect(wrapper.get('time').attributes('datetime')).toBe('2026-12-07')
    expect(wrapper.get('.metadata').text()).toBe('English · B2 · 7 December 2026')
    expect(wrapper.get('.metadata time').attributes('datetime')).toBe('2026-12-07')
    expect(wrapper.get('.reader-metadata-row').element.nextElementSibling).toBe(
      wrapper.get('h2').element,
    )
    expect(wrapper.find('.story-date').exists()).toBe(false)
    expect(wrapper.find('.reader-toolbar .font-control').exists()).toBe(true)
    expect(wrapper.get('.font-control').attributes('aria-label')).toBe('Text size')
    expect(wrapper.find('.reader-toolbar .back').exists()).toBe(true)
    expect(wrapper.find('.reader-copy select').exists()).toBe(false)
    expect(wrapper.get('img').attributes('src')).toBe('https://example.com/image.webp')
    expect(wrapper.get('.story-text').text()).toBe('B2 story text.\n\nSecond paragraph.')
    expect(wrapper.get('.story-text').attributes('lang')).toBe('en')
    expect(wrapper.text()).toContain('B2 moral.')
    expect(wrapper.text()).toContain('About this story')
    expect(wrapper.text()).toContain('Not a historical event.')
    expect(wrapper.get('.sources-panel summary').text()).toBe('Sources & credits')
    expect(wrapper.get('details').attributes('open')).toBeUndefined()
    expect(wrapper.get('.sources-panel a').text()).toBe(
      'The complete, unabridged title of this test source',
    )
    for (const link of wrapper.findAll('a')) {
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toBe('noopener noreferrer')
    }
    wrapper.unmount()
  })
  it('sources=false hides only historical sources; image credit remains visible', () => {
    const value = props()
    value.config.features.sources = false
    const wrapper = mount(StoryReader, { props: value })
    expect(wrapper.find('.sources-panel').exists()).toBe(false)
    expect(wrapper.find('.about-panel').exists()).toBe(true)
    expect(wrapper.get('figcaption a').text()).toBe('Image author and full license caption')
    expect(wrapper.get('figcaption a').attributes('href')).toBe('https://example.com/image-credit')
    wrapper.unmount()
  })
  it('supports old content without image credit and credit without URL', async () => {
    const value = props()
    delete value.item.story.imageCredit
    const wrapper = mount(StoryReader, { props: value })
    expect(wrapper.find('figcaption').exists()).toBe(false)
    value.item.story.imageCredit = { text: 'Caption without URL' }
    await wrapper.setProps({ item: { ...value.item } })
    expect(wrapper.get('figcaption').text()).toBe('Caption without URL')
    expect(wrapper.find('figcaption a').exists()).toBe(false)
    wrapper.unmount()
  })
  it.each<[FontSize, number]>([
    ['small', 14],
    ['medium', 16],
    ['large', 20],
  ])('applies %s from config (%s px)', (fontSize, pixels) => {
    const wrapper = mount(StoryReader, { props: { ...props(), fontSize } })
    expect(wrapper.get<HTMLElement>('.reader-copy').element.style.fontSize).toBe(pixels + 'px')
    wrapper.unmount()
  })
  it('updated config sizes apply to the existing choice, including with controls disabled', async () => {
    const wrapper = mount(StoryReader, { props: { ...props(), fontSize: 'large' } })
    const next = config()
    next.appearance.fontSizes.large = 28
    next.features.fontSizeControl = false
    await wrapper.setProps({ config: next })
    expect(wrapper.get<HTMLElement>('.reader-copy').element.style.fontSize).toBe('28px')
    expect(wrapper.find('select').exists()).toBe(false)
    wrapper.unmount()
  })
  it('font selection, retry and Back emit actions without HTTP/storage calls in the component', async () => {
    const wrapper = mount(StoryReader, { props: props() })
    await wrapper.get('[aria-label="Increase text size"]').trigger('click')
    expect(wrapper.emitted('fontSize')).toEqual([['large']])
    await wrapper.setProps({ fontSize: 'large', fontSaveFailed: true })
    expect(wrapper.get('[role="alert"]').text()).toContain('could not be saved')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Retry')
      ?.trigger('click')
    expect(wrapper.emitted('retryFontSize')).toHaveLength(1)
    await wrapper.get('.back').trigger('click')
    expect(wrapper.emitted('back')).toHaveLength(1)
    expect(wrapper.text()).not.toContain('Pull to refresh')
    wrapper.unmount()
  })
  it('blocks duplicate font changes/navigation while saving', () => {
    const wrapper = mount(StoryReader, { props: { ...props(), busy: true } })
    expect(wrapper.get('[aria-label="Increase text size"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[aria-label="Decrease text size"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.back').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[role="status"]').text()).toContain('Saving text size')
    wrapper.unmount()
  })
  it('image errors retain the story and attribution and show the placeholder', async () => {
    const wrapper = mount(StoryReader, { props: props() })
    await wrapper.get('img').trigger('error')
    expect(wrapper.get('[role="img"]').attributes('aria-label')).toBe('Image unavailable')
    expect(wrapper.get('figcaption a').text()).toContain('Image author')
    expect(wrapper.get('.story-text').text()).toContain('B2 story text')
    wrapper.unmount()
  })
  it('treats story HTML as text and focuses the reading heading', () => {
    const value = props()
    value.item.story.levels.B2.text = '<img src=x onerror=alert(1)>'
    const wrapper = mount(StoryReader, { props: value, attachTo: document.body })
    expect(wrapper.find('.story-text img').exists()).toBe(false)
    expect(wrapper.get('.story-text').text()).toBe('<img src=x onerror=alert(1)>')
    expect(document.activeElement).toBe(wrapper.get('h2').element)
    wrapper.unmount()
  })
})
