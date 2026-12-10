import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import StoryImage from '@/components/StoryImage.vue'
import StoryCard from '@/components/StoryCard.vue'
import { selectedStory } from './stories-fixtures'

afterEach(() => vi.restoreAllMocks())
const credit = {
  text: 'Image author, a long historical description and the complete license attribution.',
  url: 'https://example.com/credit',
}
function geometry(height: number) {
  const nativeStyle = window.getComputedStyle
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
    const style = nativeStyle(element)
    Object.defineProperty(style, 'lineHeight', { value: '18px' })
    return style
  })
  return vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(height)
}
describe('Feed image attribution', () => {
  it('enables disclosure on feed cards without triggering the Reader action', async () => {
    geometry(90)
    const item = {
      status: 'ready' as const,
      language: 'en',
      name: 'English',
      level: 'A1' as const,
      date: '2026-12-07',
      imageUrl: '/image.webp',
      story: selectedStory('en'),
    }
    item.story.imageCredit = credit
    const wrapper = mount(StoryCard, { props: { item, quizEnabled: true } })
    await flushPromises()
    expect(wrapper.find('.credit-measure').attributes('aria-hidden')).toBe('true')
    await wrapper.get('.credit-preview').trigger('click')
    await flushPromises()
    expect(wrapper.get('.credit-more').attributes('aria-expanded')).toBe('true')
    expect(wrapper.emitted('open')).toBeUndefined()
    await wrapper.get('.credit-more').trigger('click')
    expect(wrapper.get('.credit-text').classes()).toContain('clamped')
    expect(wrapper.emitted('open')).toBeUndefined()
    wrapper.unmount()
  })
  it('clamps overflowing credits, expands by clicking the text and keeps a separate source link', async () => {
    geometry(90)
    const wrapper = mount(StoryImage, {
      props: { url: '/image.webp', title: 'Image', credit, collapseCredit: true },
    })
    await flushPromises()
    expect(wrapper.get('.credit-text').classes()).toContain('clamped')
    expect(wrapper.get('figcaption a').text()).toBe('Source')
    expect(wrapper.get('figcaption a').attributes('href')).toBe(credit.url)
    await wrapper.get('.credit-preview').trigger('click')
    expect(wrapper.get('.credit-text').classes()).not.toContain('clamped')
    expect(wrapper.get('.credit-text a').text()).toBe(credit.text)
    expect(wrapper.get('.credit-more').attributes('aria-expanded')).toBe('true')
    await wrapper.get('.credit-more').trigger('click')
    expect(wrapper.get('.credit-text').classes()).toContain('clamped')
    await wrapper.get('img').trigger('error')
    expect(wrapper.find('figcaption').exists()).toBe(true)
    wrapper.unmount()
  })
  it('does not show a disclosure for short credits and recalculates after text or width changes', async () => {
    const height = geometry(18)
    const wrapper = mount(StoryImage, {
      props: { url: '/image.webp', title: 'Image', credit, collapseCredit: true },
    })
    await flushPromises()
    expect(wrapper.find('.credit-more').exists()).toBe(false)
    height.mockReturnValue(80)
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(wrapper.find('.credit-more').exists()).toBe(true)
    height.mockReturnValue(18)
    await wrapper.setProps({ credit: { text: 'Short credit' } })
    await flushPromises()
    expect(wrapper.find('.credit-more').exists()).toBe(false)
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.get('figcaption').text()).toBe('Short credit')
    wrapper.unmount()
  })
  it('leaves Reader credits unchanged and supports expanding credits without a URL', async () => {
    geometry(80)
    const wrapper = mount(StoryImage, {
      props: { url: '/image.webp', title: 'Image', credit, full: true },
    })
    await flushPromises()
    expect(wrapper.find('.clamped').exists()).toBe(false)
    expect(wrapper.find('.credit-more').exists()).toBe(false)
    await wrapper.setProps({ full: false, collapseCredit: true, credit: { text: credit.text } })
    await flushPromises()
    await wrapper.get('.credit-more').trigger('click')
    expect(wrapper.get('figcaption').text()).toContain(credit.text)
    expect(wrapper.find('a').exists()).toBe(false)
    wrapper.unmount()
  })
})
