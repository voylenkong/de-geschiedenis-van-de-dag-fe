import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import {
  createCloudQuizResultsStore,
  createLocalQuizResultsStore,
  createQuizResultsStore,
  type QuizResultsStore,
  quizResultKey,
} from '@/services/quizResults'
import { createPreferencesState } from '@/composables/usePreferences'
import { createLocalPreferencesStore } from '@/services/preferences'
import { memoryStorage } from './preferences-fixtures'
import { config, manifest } from './fixtures'
import { selectedPreferences, selectedStory } from './stories-fixtures'
import { telegramApplication } from './telegram-fixtures'
import StoryReader from '@/components/StoryReader.vue'
import QuizResult from '@/components/QuizResult.vue'

const identity = { language: 'en', date: '2026-12-04', level: 'A0' as const }
const item = () => ({
  ...identity,
  name: 'English',
  status: 'ready' as const,
  imageUrl: '',
  story: selectedStory('en', identity.date),
})
async function setup() {
  const memory = memoryStorage(JSON.stringify(selectedPreferences()))
  const store = createLocalQuizResultsStore(() => memory)
  const state = createPreferencesState(
    createLocalPreferencesStore(() => memory),
    () => new Date(2026, 11, 7),
    store,
  )
  await state.initialize(config(), manifest())
  state.selectDate(identity.date)
  await state.openStory(item())
  return { state, memory, store }
}
function complete(state: ReturnType<typeof createPreferencesState>) {
  for (const answer of [0, 1, 2]) {
    state.chooseAnswer(answer)
    state.nextQuiz()
  }
}
describe('persistent single-attempt quizzes', () => {
  it('blocks Start while reading and ignores a late result for another story', async () => {
    let finish!: (value: number | null) => void
    const read = vi
      .fn<QuizResultsStore['read']>()
      .mockImplementationOnce(
        () =>
          new Promise<number | null>((resolve) => {
            finish = resolve
          }),
      )
      .mockResolvedValue(null)
    const memory = memoryStorage(JSON.stringify(selectedPreferences()))
    const state = createPreferencesState(
      createLocalPreferencesStore(() => memory),
      () => new Date(2026, 11, 7),
      { read, write: async (_, score) => score },
    )
    await state.initialize(config(), manifest())
    state.selectDate(identity.date)
    const pending = state.openStory(item())
    state.startQuiz()
    expect(state.screen.value).toBe('story')
    expect(state.quizResultLoading.value).toBe(true)
    state.closeStory()
    state.selectDate('2026-12-07')
    await state.openStory({
      ...item(),
      date: '2026-12-07',
      story: selectedStory('en', '2026-12-07'),
    })
    finish(2)
    await pending
    expect(state.savedQuizScore.value).toBeNull()
    state.startQuiz()
    expect(state.screen.value).toBe('quiz')
  })
  it('cloud timeouts and unconfirmed writes reject without claiming completion', async () => {
    const bridge = telegramApplication()
    const store = createCloudQuizResultsStore(
      () => bridge.app,
      () => 10,
    )
    vi.mocked(bridge.cloud.setItem).mockImplementationOnce((_, __, cb) => cb(null, false))
    await expect(store.write(identity, 2)).rejects.toThrow('not confirmed')
    vi.useFakeTimers()
    vi.mocked(bridge.cloud.getItem).mockImplementation(() => {})
    try {
      const read = store.read(identity).catch((error: unknown) => error)
      await vi.advanceTimersByTimeAsync(10)
      expect(await read).toEqual(new Error('Quiz storage timed out'))
    } finally {
      vi.useRealTimers()
    }
  })
  it('isolates language/date/level, accepts zero scores and never replaces an existing score', async () => {
    const memory = memoryStorage()
    const store = createLocalQuizResultsStore(() => memory)
    expect(await store.read(identity)).toBeNull()
    expect(await store.write(identity, 0)).toBe(0)
    expect(await store.write(identity, 3)).toBe(0)
    for (const other of [
      { ...identity, language: 'nl' },
      { ...identity, date: '2026-12-05' },
      { ...identity, level: 'A1' as const },
    ])
      expect(await store.read(other)).toBeNull()
  })
  it.each([
    '{',
    '{"schemaVersion":2,"score":1}',
    '{"schemaVersion":1,"score":4}',
    '{"schemaVersion":1,"score":1.5}',
  ])('rejects invalid results without overwriting them: %s', async (raw) => {
    const memory = memoryStorage()
    memory.values.set(quizResultKey(identity), raw)
    const store = createLocalQuizResultsStore(() => memory)
      await expect(store.read(identity)).rejects.toThrow(/./)
      await expect(store.write(identity, 2)).rejects.toThrow(/./)
    expect(memory.values.get(quizResultKey(identity))).toBe(raw)
  })
  it('stores CloudStorage results and does not fall back when Telegram fails', async () => {
    const bridge = telegramApplication()
    const store = createCloudQuizResultsStore(() => bridge.app)
    await store.write(identity, 2)
    expect(await store.read(identity)).toBe(2)
    const get = vi.spyOn(Storage.prototype, 'getItem')
    vi.stubGlobal('Telegram', { WebApp: bridge.app })
    vi.stubGlobal('window', Object.assign(window, { Telegram: { WebApp: bridge.app } }))
    vi.mocked(bridge.cloud.getItem).mockImplementation((_, callback) => callback('offline'))
    try {
      await expect(createQuizResultsStore(() => 10).read(identity)).rejects.toBe('offline')
      expect(get).not.toHaveBeenCalled()
    } finally {
      get.mockRestore()
      delete window.Telegram
      vi.unstubAllGlobals()
    }
  })
  it('allows restarting unfinished attempts and prevents restarting completed attempts', async () => {
    const { state, store } = await setup()
    state.startQuiz()
    state.chooseAnswer(1)
    state.requestQuizExit()
    state.confirmQuizExit()
    expect(await store.read(identity)).toBeNull()
    state.startQuiz()
    expect(state.quiz.answers.value).toEqual([null, null, null])
    complete(state)
    await flushPromises()
    expect(state.savedQuizScore.value).toBe(3)
    state.closeStory()
    state.selectDate(identity.date)
    await state.openStory(item())
    state.startQuiz()
    expect(state.screen.value).toBe('story')
  })
  it('blocks starting until a failed read is retried', async () => {
    const { state, memory } = await setup()
    state.closeStory()
    memory.getItem.mockImplementationOnce(() => {
      throw Error('offline')
    })
    await state.openStory(item())
    state.startQuiz()
    expect(state.quizResultError.value).toBeTruthy()
    expect(state.screen.value).toBe('story')
    await state.loadQuizResult()
    state.startQuiz()
    expect(state.screen.value).toBe('quiz')
  })
  it('keeps completed answers and blocks leaving on write failure; Retry saves the same attempt', async () => {
    const { state, memory, store } = await setup()
    state.startQuiz()
    memory.setItem.mockImplementationOnce(() => {
      throw Error('full')
    })
    complete(state)
    await flushPromises()
    expect(state.quizSaveError.value).toBeTruthy()
    state.closeStory()
    state.openStories()
    state.openSettings()
    expect(state.screen.value).toBe('result')
    expect(state.quiz.answers.value).toEqual([0, 1, 2])
    await state.saveQuizResult()
    expect(await store.read(identity)).toBe(3)
    state.closeStory()
    expect(state.activeDate.value).toBe(identity.date)
  })
  it('shows a saved zero score instead of Start and exposes only save Retry on a failed result', async () => {
    const reader = mount(StoryReader, {
      props: {
        item: item(),
        config: config(),
        fontSize: 'medium',
        busy: false,
        fontSaveFailed: false,
        quizScore: 0,
      },
    })
    expect(reader.find('.start-quiz').exists()).toBe(false)
    expect(reader.get('.saved-quiz-result').text()).toContain('Your result: 0 / 3')
    reader.unmount()
    const result = mount(QuizResult, {
      props: { item: item(), answers: [0, 1, 2], score: 3, saved: false, saveFailed: true },
    })
    expect(result.get('.result-actions > button').attributes('disabled')).toBeDefined()
    await result.get('[role="alert"] button').trigger('click')
    expect(result.emitted('retrySave')).toHaveLength(1)
    result.unmount()
  })
})
