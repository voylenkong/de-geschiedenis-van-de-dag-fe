import { describe, expect, it, vi, beforeAll } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createQuizState } from '@/composables/useQuiz'
import { createPreferencesState } from '@/composables/usePreferences'
import { createStoriesState, type ReadyFeedItem } from '@/composables/useStories'
import { createLocalPreferencesStore, PREFERENCES_KEY } from '@/services/preferences'
import { config, manifest } from './fixtures'
import { selectedStory, selectedPreferences, storyClient } from './stories-fixtures'
import { createLocalQuizResultsStore, quizResultKey } from '@/services/quizResults'
import { memoryStorage } from './preferences-fixtures'
import QuizView from '@/components/QuizView.vue'
import QuizResult from '@/components/QuizResult.vue'
import QuizExitDialog from '@/components/QuizExitDialog.vue'
import StoryReader from '@/components/StoryReader.vue'

const binding = vi.hoisted(() => ({
  state: undefined as ReturnType<typeof createPreferencesState> | undefined,
  feed: undefined as ReturnType<typeof createStoriesState> | undefined,
}))
vi.mock('@/composables/usePreferences', async (original) => ({
  ...(await original<typeof import('@/composables/usePreferences')>()),
  usePreferences: () => {
    if (!binding.state) throw new Error('No state')
    return binding.state
  },
}))
vi.mock('@/composables/useStories', async (original) => ({
  ...(await original<typeof import('@/composables/useStories')>()),
  useStories: () => {
    if (!binding.feed) throw new Error('No feed')
    return binding.feed
  },
}))
import PreferencesShell from '@/components/PreferencesShell.vue'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
function item(date = '2026-12-04'): ReadyFeedItem {
  return {
    status: 'ready',
    language: 'en',
    name: 'English',
    level: 'A0',
    date,
    story: selectedStory('en', date),
    imageUrl: 'https://example.com/image.webp',
  }
}
async function setup() {
  const storage = memoryStorage(JSON.stringify(selectedPreferences()))
  const state = createPreferencesState(
    createLocalPreferencesStore(() => storage),
    () => new Date(2026, 11, 7, 12),
    createLocalQuizResultsStore(() => storage),
  )
  await state.initialize(config(), manifest())
  state.selectDate('2026-12-04')
  await state.openStory(item())
  return { state, storage }
}
function complete(state: ReturnType<typeof createPreferencesState>) {
  for (const answer of [0, 1, 2]) {
    state.chooseAnswer(answer)
    state.nextQuiz()
  }
}

describe('quiz attempt state', () => {
  it('requires an answer, permits changes and Back, and exposes no score before completion', () => {
    const quiz = createQuizState()
    quiz.start(item().story.levels.A0.quiz)
    expect(quiz.canNext.value).toBe(false)
    quiz.next()
    expect(quiz.index.value).toBe(0)
    for (const answer of [-1, 4, 0.5, NaN]) quiz.choose(answer)
    expect(quiz.answers.value).toEqual([null, null, null])
    quiz.choose(3)
    quiz.choose(0)
    quiz.next()
    quiz.choose(1)
    quiz.back()
    expect(quiz.index.value).toBe(0)
    expect(quiz.answers.value).toEqual([0, 1, null])
    expect(quiz.score.value).toBeNull()
    quiz.next()
    quiz.next()
    quiz.choose(2)
    quiz.next()
    expect(quiz.score.value).toBe(3)
    quiz.choose(3)
    quiz.back()
    quiz.next()
    expect(quiz.score.value).toBe(3)
  })
  it.each([0, 1, 2, 3])('scores %i correct answers and resets on repeat', (score) => {
    const quiz = createQuizState()
    const questions = item().story.levels.A0.quiz
    quiz.start(questions)
    questions.forEach((question, i) => {
      quiz.choose(i < score ? question.correctIndex : (question.correctIndex + 1) % 4)
      quiz.next()
    })
    expect(quiz.score.value).toBe(score)
    quiz.start(questions)
    expect(quiz.answers.value).toEqual([null, null, null])
    expect(quiz.index.value).toBe(0)
    expect(quiz.score.value).toBeNull()
  })
})
describe('quiz navigation and persistence', () => {
  it('confirms exit, cancel preserves attempt, and no navigation bypasses confirmation', async () => {
    const { state, storage } = await setup()
    state.startQuiz()
    state.chooseAnswer(1)
    state.nextQuiz()
    state.chooseAnswer(2)
    state.requestQuizExit()
    state.chooseAnswer(0)
    state.nextQuiz()
    state.backQuiz()
    state.openSettings()
    state.openStories()
    state.closeStory()
    await state.save()
    await state.retryRead()
    expect(state.screen.value).toBe('quiz')
    expect(state.quiz.answers.value).toEqual([1, 2, null])
    expect(state.quiz.index.value).toBe(1)
    state.cancelQuizExit()
    state.backQuiz()
    expect(state.quiz.index.value).toBe(0)
    state.backQuiz()
    expect(state.quizExitRequested.value).toBe(true)
    state.confirmQuizExit()
    expect(state.screen.value).toBe('story')
    expect(state.quiz.answers.value).toEqual([])
    expect(state.activeDate.value).toBe('2026-12-04')
    state.startQuiz()
    expect(state.quiz.answers.value).toEqual([null, null, null])
    expect(storage.setItem).not.toHaveBeenCalled()
  })
  it('completed result persists separately and return preserves archive', async () => {
    const { state, storage } = await setup()
    const original = storage.values.get(PREFERENCES_KEY)
    state.startQuiz()
    complete(state)
    await flushPromises()
    expect(state.screen.value).toBe('result')
    expect(state.quiz.score.value).toBe(3)
    state.closeStory()
    expect(state.screen.value).toBe('stories')
    expect(state.activeDate.value).toBe('2026-12-04')
    expect(state.quiz.answers.value).toEqual([])
    expect(storage.values.get(PREFERENCES_KEY)).toBe(original)
    expect(JSON.parse(storage.values.get(quizResultKey(item())) ?? '').score).toBe(3)
    const next = createPreferencesState(
      createLocalPreferencesStore(() => storage),
      () => new Date(2026, 11, 7, 12),
      createLocalQuizResultsStore(() => storage),
    )
    await next.initialize(config(), manifest())
    expect(next.screen.value).toBe('stories')
    expect(next.activeDate.value).toBe('2026-12-07')
    expect(next.quiz.answers.value).toEqual([])
    next.selectDate('2026-12-04')
    await next.openStory(item())
    expect(next.savedQuizScore.value).toBe(3)
    next.startQuiz()
    expect(next.screen.value).toBe('story')
  })
  it('does not interrupt quiz on manifest/config changes; returning reconciles archive availability', async () => {
    const { state } = await setup()
    state.startQuiz()
    state.chooseAnswer(0)
    const disabled = config()
    disabled.features.archive = false
    disabled.features.quiz = false
    await state.initialize(disabled, { ...manifest(), languages: [] })
    expect(state.screen.value).toBe('quiz')
    expect(state.selectedStory.value?.date).toBe('2026-12-04')
    complete(state)
    expect(state.screen.value).toBe('result')
    await flushPromises()
    state.closeStory()
    expect(state.screen.value).toBe('settings')
  })
  it('quiz flag blocks Start quiz', async () => {
    const { state } = await setup()
    const disabled = config()
    disabled.features.quiz = false
    await state.initialize(disabled, manifest())
    state.startQuiz()
    expect(state.screen.value).toBe('story')
  })
})
describe('quiz components', () => {
  it('renders only the current question and no correctness; choices and controls emit actions', async () => {
    const wrapper = mount(QuizView, {
      props: { item: item(), index: 0, answers: [null, null, null], canNext: false },
      attachTo: document.body,
    })
    expect(wrapper.findAll('input[type="radio"]')).toHaveLength(4)
    expect(wrapper.get('progress').attributes('value')).toBe('1')
    expect(wrapper.get('.next').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).not.toContain('Correct:')
    expect(wrapper.text()).not.toContain('Where?')
    await wrapper.get('input[value="2"]').setValue(true)
    expect(wrapper.emitted('choose')).toEqual([[2]])
    await wrapper.setProps({ index: 1, answers: [2, 1, null], canNext: true })
    await flushPromises()
    expect(document.activeElement?.id).toBe('question-heading')
    expect(wrapper.get<HTMLInputElement>('input:checked').element.value).toBe('1')
    await wrapper.get('.next').trigger('click')
    expect(wrapper.find('.secondary').exists()).toBe(false)
    await wrapper.get('.exit').trigger('click')
    expect(wrapper.emitted('next')).toHaveLength(1)
    expect(wrapper.emitted('back')).toBeUndefined()
    expect(wrapper.emitted('exit')).toHaveLength(1)
    const blocked = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(blocked)
    expect(blocked.defaultPrevented).toBe(true)
    wrapper.unmount()
    const free = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(free)
    expect(free.defaultPrevented).toBe(false)
  })
  it('result shows full correct answers and non-color feedback and only a return action', async () => {
    const wrapper = mount(QuizResult, {
      props: { item: item(), answers: [0, 0, 2], score: 2, saved: true },
    })
    expect(wrapper.get('.number').text()).toBe('2 / 3')
    expect(wrapper.findAll('li')).toHaveLength(3)
    expect(wrapper.text()).toContain('Blue')
    expect(wrapper.text()).toContain('Table')
    expect(wrapper.text()).toContain('Box')
    expect(wrapper.text()).toContain('Incorrect')
    expect(wrapper.findAll('button')).toHaveLength(1)
    expect(wrapper.text()).not.toContain('Try again')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('retry')).toBeUndefined()
    expect(wrapper.emitted('stories')).toHaveLength(1)
    wrapper.unmount()
  })
  it('dialog supports cancel, confirm and Escape', async () => {
    const wrapper = mount(QuizExitDialog)
    expect(wrapper.get('dialog').attributes('open')).toBeDefined()
    await wrapper.get('button').trigger('click')
    await wrapper.get('dialog').trigger('cancel')
    expect(wrapper.emitted('cancel')).toHaveLength(2)
    await wrapper.get('.primary').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    wrapper.unmount()
  })
  it('Reader only offers quiz when enabled and disables it while saving', async () => {
    const settings = config()
    const wrapper = mount(StoryReader, {
      props: {
        item: item(),
        config: settings,
        fontSize: 'medium',
        busy: false,
        fontSaveFailed: false,
      },
    })
    await wrapper.get('.start-quiz').trigger('click')
    expect(wrapper.emitted('quiz')).toHaveLength(1)
    await wrapper.setProps({ busy: true })
    expect(wrapper.get('.start-quiz').attributes('disabled')).toBeDefined()
    settings.features.quiz = false
    await wrapper.setProps({ config: { ...settings } })
    expect(wrapper.find('.start-quiz').exists()).toBe(false)
    wrapper.unmount()
  })
})
describe('complete archive quiz flow', () => {
  it('cancels/exits and returns to original archive with focus and does not change preferences or refetch content', async () => {
    const { state, storage } = await setup()
    state.closeStory()
    binding.state = state
    binding.feed = createStoriesState(() => new Date(2026, 11, 7, 12))
    const content = storyClient()
    const wrapper = mount(PreferencesShell, {
      props: { config: config(), manifest: manifest(), content },
      attachTo: document.body,
    })
    await flushPromises()
    await wrapper.get('[aria-label="Read en story A0"]').trigger('click')
    await wrapper.get('.start-quiz').trigger('click')
    expect(wrapper.find('.bottom-nav').exists()).toBe(false)
    expect(wrapper.find('.archive-navigation').exists()).toBe(false)
    await wrapper.get('input[value="1"]').setValue(true)
    await wrapper.get('.next').trigger('click')
    await wrapper.get('.exit').trigger('click')
    expect(wrapper.find('dialog').exists()).toBe(true)
    await wrapper.get('dialog button').trigger('click')
    expect(state.quiz.index.value).toBe(1)
    await wrapper.get('.exit').trigger('click')
    await wrapper.get('dialog .primary').trigger('click')
    expect(wrapper.find('.reader').exists()).toBe(true)
    expect(state.quiz.answers.value).toEqual([])
    await wrapper.get('.start-quiz').trigger('click')
    for (const answer of [0, 1, 2]) {
      await wrapper.get('input[value="' + answer + '"]').setValue(true)
      await wrapper.get('.next').trigger('click')
    }
    await flushPromises()
    expect(wrapper.get('.number').text()).toBe('3 / 3')
    expect(wrapper.findAll('.result-actions button')).toHaveLength(1)
    const calls = content.loadStory.mock.calls.length
    await wrapper.get('.result-actions button:last-child').trigger('click')
    await flushPromises()
    expect(state.activeDate.value).toBe('2026-12-04')
    expect(document.activeElement?.id).toBe('read-story-en-2026-12-04')
    expect(content.loadStory.mock.calls.length).toBe(calls)
    await wrapper.get('[aria-label="Read en story A0"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('.start-quiz').exists()).toBe(false)
    expect(wrapper.get('.saved-quiz-result').text()).toContain('Your result: 3 / 3')
    expect(storage.setItem).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
