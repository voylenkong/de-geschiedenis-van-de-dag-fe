import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { ReadyFeedItem } from '@/composables/useStories'
import { LEVELS } from '@/types/contracts'
import { parseStory } from '@/utils/validation'
import StoryReader from '@/components/StoryReader.vue'
import QuizView from '@/components/QuizView.vue'
import { config } from './fixtures'

// Opt-in external corpus: never bundle real stories or require a sibling clone
// in normal CI. A supplied but missing/invalid corpus must fail, not skip.
const skillRoot = process.env.HISTORY_SKILL_ROOT
const items: ReadyFeedItem[] = []
describe.skipIf(!skillRoot)('T-01 real Skill content in Reader and Quiz', () => {
  beforeAll(() => {
    if (!skillRoot) throw new Error('HISTORY_SKILL_ROOT is required')
    const stories = resolve(skillRoot, 'stories')
    for (const language of readdirSync(stories, { withFileTypes: true })) {
      if (!language.isDirectory()) continue
      for (const edition of readdirSync(join(stories, language.name), { withFileTypes: true })) {
        if (!edition.isDirectory()) continue
        const path = join(stories, language.name, edition.name, 'story.json')
        const value: unknown = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))
        const story = parseStory(value, { language: language.name, date: edition.name })
        for (const level of LEVELS) {
          items.push({
            status: 'ready',
            language: language.name,
            name: language.name,
            date: edition.name,
            level,
            story,
            imageUrl: `https://content.example/stories/${language.name}/${edition.name}/${story.image}`,
          })
        }
      }
    }
    if (!items.length) throw new Error('No real editions found in HISTORY_SKILL_ROOT')
  })

  it('renders every level with full context, sources and credit, including sources=false', async () => {
    for (const item of items) {
      const settings = config()
      const wrapper = mount(StoryReader, {
        props: { item, config: settings, fontSize: 'medium', busy: false, fontSaveFailed: false },
      })
      try {
        const level = item.story.levels[item.level]
        expect(wrapper.get('h2').text()).toBe(level.title)
        expect(wrapper.get('.story-text').text()).toBe(level.text)
        expect(wrapper.text()).toContain(level.moral)
        expect(wrapper.text()).toContain(item.story.description)
        expect(
          wrapper.findAll('.sources-panel a').map((link) => ({
            title: link.text(),
            url: link.attributes('href'),
          })),
        ).toEqual(item.story.sources)
        const captions = item.story.imageCredit ? [item.story.imageCredit.text] : []
        const links = item.story.imageCredit?.url ? [item.story.imageCredit.url] : []
        expect(wrapper.findAll('figcaption').map((caption) => caption.text())).toEqual(captions)
        expect(wrapper.findAll('figcaption a').map((link) => link.attributes('href'))).toEqual(
          links,
        )
        settings.features.sources = false
        await wrapper.setProps({ config: { ...settings } })
        expect(wrapper.find('.sources-panel').exists()).toBe(false)
        expect(wrapper.findAll('figcaption').map((caption) => caption.text())).toEqual(captions)
        expect(wrapper.findAll('figcaption a').map((link) => link.attributes('href'))).toEqual(
          links,
        )
      } finally {
        wrapper.unmount()
      }
    }
  })

  it('renders all questions and four options in original order and emits the correct index', async () => {
    for (const item of items) {
      const wrapper = mount(QuizView, {
        props: { item, index: 0, answers: [null, null, null], canNext: false },
      })
      try {
        for (const [index, question] of item.story.levels[item.level].quiz.entries()) {
          await wrapper.setProps({ index })
          expect(wrapper.get('h2').text()).toBe(question.question)
          expect(wrapper.findAll('.answer span').map((option) => option.text())).toEqual(
            question.options,
          )
          await wrapper.get(`input[value="${question.correctIndex}"]`).setValue()
          expect(wrapper.emitted('choose')?.slice(-1)[0]).toEqual([question.correctIndex])
        }
      } finally {
        wrapper.unmount()
      }
    }
  })
})
