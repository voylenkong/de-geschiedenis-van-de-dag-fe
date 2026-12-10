import { computed, readonly, ref, shallowRef, type DeepReadonly } from 'vue'
import {
  FONT_SIZES,
  LEVELS,
  type AppConfig,
  type Manifest,
  type Preferences,
} from '@/types/contracts'
import type { ReadyFeedItem } from './useStories'
import { createQuizState } from './useQuiz'
import {
  createPreferencesStore,
  PreferencesDataError,
  type PreferencesStore,
} from '@/services/preferences'
import { parsePreferences } from '@/utils/validation'
import { isCalendarDate, localDate } from '@/utils/dates'
import { BOOTSTRAP_POLICY } from '@/services/http'
import { createQuizResultsStore, type QuizResultsStore } from '@/services/quizResults'

type Phase = 'idle' | 'loading' | 'ready' | 'read-error' | 'invalid'
export function createPreferencesState(
  store?: PreferencesStore,
  now: () => Date = () => new Date(),
  resultsStore?: QuizResultsStore,
) {
  const phase = ref<Phase>('idle')
  const operation = ref<'idle' | 'saving' | 'resetting' | 'font-saving' | 'refreshing'>('idle')
  const screen = ref<'settings' | 'stories' | 'story' | 'quiz' | 'result'>('settings')
  const quiz = createQuizState()
  const quizExitRequested = ref(false)
  const reading = computed(() => ['story', 'quiz', 'result'].includes(screen.value))
  const selectedStory = shallowRef<DeepReadonly<ReadyFeedItem> | null>(null)
  const savedQuizScore = ref<number | null>(null)
  const quizResultLoading = ref(false)
  const quizResultError = shallowRef<unknown>(null)
  const quizResultSaving = ref(false)
  const quizSaveError = shallowRef<unknown>(null)
  let resultReadId = 0
  const fontSize = ref<Preferences['fontSize'] | null>(null)
  const fontError = shallowRef<unknown>(null)
  const config = shallowRef<AppConfig | null>(null)
  const storage =
    store ??
    createPreferencesStore(
      () => config.value?.network.requestTimeoutMs ?? BOOTSTRAP_POLICY.requestTimeoutMs,
    )
  const results =
    resultsStore ??
    createQuizResultsStore(
      () => config.value?.network.requestTimeoutMs ?? BOOTSTRAP_POLICY.requestTimeoutMs,
    )
  const pendingQuizResult = computed(
    () => screen.value === 'result' && savedQuizScore.value === null,
  )
  const manifest = shallowRef<Manifest | null>(null)
  const saved = shallowRef<Preferences | null>(null)
  // An empty draft is allowed before first Save; persisted preferences are validated.
  const draft = ref<Preferences | null>(null)
  const readError = shallowRef<unknown>(null)
  const writeError = shallowRef<unknown>(null)
  const resetError = shallowRef<unknown>(null)
  const activeDate = ref<string | null>(null)
  const today = ref(localDate(now()))
  const viewingToday = ref(true)
  const snapshotDay = ref<string | null>(null)
  const needsDayUpdate = computed(
    () => viewingToday.value && activeDate.value !== null && snapshotDay.value !== today.value,
  )
  const availableDates = computed(() =>
    [
      ...new Set(
        languages.value
          .filter((language) => saved.value?.languages[language.code] !== undefined)
          .flatMap((language) => language.dates)
          .filter((date) => date <= today.value),
      ),
    ].sort(),
  )
  let pendingRead: Promise<void> | undefined

  const languages = computed(() =>
    [...(manifest.value?.languages ?? [])].sort(
      (a, b) =>
        a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.code.localeCompare(b.code),
    ),
  )
  const busy = computed(
    () =>
      phase.value === 'loading' ||
      operation.value !== 'idle' ||
      config.value?.maintenance.enabled === true,
  )
  const hasSavedActiveLanguage = computed(() =>
    languages.value.some((language) => saved.value?.languages[language.code] !== undefined),
  )
  const canSave = computed(
    () =>
      phase.value === 'ready' &&
      !busy.value &&
      languages.value.some((language) => draft.value?.languages[language.code] !== undefined),
  )
  const canCancelSettings = computed(
    () =>
      phase.value === 'ready' &&
      screen.value === 'settings' &&
      !busy.value &&
      hasSavedActiveLanguage.value,
  )
  const allSelectedUnavailable = computed(
    () => saved.value !== null && !hasSavedActiveLanguage.value,
  )

  function beginRefresh(reason: 'manual' | 'day' = 'manual'): boolean {
    if (
      phase.value !== 'ready' ||
      busy.value ||
      screen.value !== 'stories' ||
      !saved.value ||
      (reason === 'manual' && !config.value?.features.pullToRefresh) ||
      (reason === 'day' && !needsDayUpdate.value)
    )
      return false
    operation.value = 'refreshing'
    return true
  }
  function finishRefresh() {
    if (operation.value === 'refreshing') operation.value = 'idle'
  }
  function beginMaintenanceRetry(): boolean {
    if (reading.value || phase.value === 'loading' || operation.value !== 'idle') return false
    operation.value = 'refreshing'
    return true
  }
  function applyRefresh(nextConfig: AppConfig, nextManifest: Manifest, date: string) {
    config.value = nextConfig
    manifest.value = nextManifest
    today.value = date
    activeDate.value = date
    viewingToday.value = true
    snapshotDay.value = date
    screen.value = hasSavedActiveLanguage.value ? 'stories' : 'settings'
  }
  function emptyDraft(): Preferences {
    if (!config.value) throw new Error('Configuration must be loaded first')
    return { schemaVersion: 1, languages: {}, fontSize: config.value.appearance.defaultFontSize }
  }
  function clone(value: Preferences): Preferences {
    return { schemaVersion: 1, languages: { ...value.languages }, fontSize: value.fontSize }
  }
  function openStories() {
    if (
      phase.value !== 'ready' ||
      busy.value ||
      screen.value === 'quiz' ||
      pendingQuizResult.value ||
      !hasSavedActiveLanguage.value
    )
      return
    reconcileDate()
    if (screen.value === 'settings' && saved.value) {
      draft.value = clone(saved.value)
      writeError.value = null
    }
    quiz.reset()
    quizExitRequested.value = false
    selectedStory.value = null
    screen.value = 'stories'
  }
  function observeDay() {
    today.value = localDate(now())
  }
  function reconcileDate() {
    observeDay()
    if (
      !config.value?.features.archive ||
      !activeDate.value ||
      (!viewingToday.value && !availableDates.value.includes(activeDate.value))
    )
      viewingToday.value = true
    if (!activeDate.value || (viewingToday.value && snapshotDay.value === today.value))
      activeDate.value = today.value
  }
  function selectDate(date: string) {
    if (
      phase.value !== 'ready' ||
      busy.value ||
      screen.value !== 'stories' ||
      !config.value?.features.archive ||
      !isCalendarDate(date)
    )
      return
    observeDay()
    if (!availableDates.value.includes(date)) return
    viewingToday.value = date === today.value
    if (!viewingToday.value || snapshotDay.value === today.value) activeDate.value = date
  }
  function backToToday() {
    if (phase.value !== 'ready' || busy.value || screen.value !== 'stories') return
    observeDay()
    viewingToday.value = true
    if (snapshotDay.value === today.value) activeDate.value = today.value
  }
  function openSettings() {
    if (
      phase.value === 'ready' &&
      !busy.value &&
      screen.value !== 'quiz' &&
      !pendingQuizResult.value
    ) {
      quiz.reset()
      quizExitRequested.value = false
      selectedStory.value = null
      screen.value = 'settings'
    }
  }
  async function openStory(item: DeepReadonly<ReadyFeedItem>) {
    if (
      phase.value !== 'ready' ||
      busy.value ||
      screen.value !== 'stories' ||
      item.date !== activeDate.value ||
      saved.value?.languages[item.language] !== item.level ||
      !languages.value.some(
        (language) => language.code === item.language && language.dates.includes(item.date),
      )
    )
      return
    selectedStory.value = item
    screen.value = 'story'
    await loadQuizResult()
  }
  async function loadQuizResult() {
    const item = selectedStory.value
    if (!item || screen.value !== 'story') return
    const request = ++resultReadId
    savedQuizScore.value = null
    quizResultError.value = null
    quizResultLoading.value = true
    quizSaveError.value = null
    try {
      const score = await results.read(item)
      if (request === resultReadId && selectedStory.value === item) savedQuizScore.value = score
    } catch (error) {
      if (request === resultReadId && selectedStory.value === item) quizResultError.value = error
    } finally {
      if (request === resultReadId) quizResultLoading.value = false
    }
  }
  function closeStory() {
    if (busy.value || screen.value === 'quiz' || pendingQuizResult.value) return
    quiz.reset()
    quizExitRequested.value = false
    selectedStory.value = null
    screen.value = hasSavedActiveLanguage.value ? 'stories' : 'settings'
    if (screen.value === 'stories') reconcileDate()
  }
  function startQuiz() {
    if (
      screen.value !== 'story' ||
      busy.value ||
      !selectedStory.value ||
      quizResultLoading.value ||
      quizResultError.value !== null ||
      savedQuizScore.value !== null ||
      !config.value?.features.quiz
    )
      return
    quiz.start(selectedStory.value.story.levels[selectedStory.value.level].quiz)
    screen.value = 'quiz'
  }
  function nextQuiz() {
    if (screen.value !== 'quiz' || quizExitRequested.value) return
    quiz.next()
    if (quiz.completed.value) {
      screen.value = 'result'
      void saveQuizResult()
    }
  }
  async function saveQuizResult() {
    const item = selectedStory.value
    if (
      screen.value !== 'result' ||
      !item ||
      quiz.score.value === null ||
      quizResultSaving.value ||
      savedQuizScore.value !== null
    )
      return
    quizResultSaving.value = true
    quizSaveError.value = null
    try {
      savedQuizScore.value = await results.write(item, quiz.score.value)
    } catch (error) {
      quizSaveError.value = error
    } finally {
      quizResultSaving.value = false
    }
  }
  function chooseAnswer(value: number) {
    if (screen.value === 'quiz' && !quizExitRequested.value) quiz.choose(value)
  }
  function backQuiz() {
    if (screen.value !== 'quiz' || quizExitRequested.value) return
    if (quiz.index.value > 0) quiz.back()
    else requestQuizExit()
  }
  function requestQuizExit() {
    if (screen.value === 'quiz') quizExitRequested.value = true
  }
  function cancelQuizExit() {
    quizExitRequested.value = false
  }
  function confirmQuizExit() {
    if (screen.value !== 'quiz' || !quizExitRequested.value) return
    quiz.reset()
    quizExitRequested.value = false
    screen.value = 'story'
  }
  function load(): Promise<void> {
    if (screen.value === 'quiz') return Promise.resolve()
    if (pendingRead) return pendingRead
    if (!config.value || !manifest.value || operation.value !== 'idle') return Promise.resolve()
    phase.value = 'loading'
    readError.value = null
    writeError.value = null
    resetError.value = null
    pendingRead = (async () => {
      try {
        const preferences = await storage.read()
        saved.value = preferences
        draft.value = preferences ? clone(preferences) : emptyDraft()
        fontSize.value = draft.value.fontSize
        fontError.value = null
        quiz.reset()
        quizExitRequested.value = false
        selectedStory.value = null
        phase.value = 'ready'
        screen.value = 'settings'
        activeDate.value = null
        viewingToday.value = true
        snapshotDay.value ??= localDate(now())
        openStories()
      } catch (error) {
        readError.value = error
        phase.value = error instanceof PreferencesDataError ? 'invalid' : 'read-error'
      }
    })().finally(() => {
      pendingRead = undefined
    })
    return pendingRead
  }
  function initialize(nextConfig: AppConfig, nextManifest: Manifest): Promise<void> {
    if (!config.value) snapshotDay.value = localDate(now())
    config.value = nextConfig
    manifest.value = nextManifest
    if (phase.value === 'idle') return load()
    if (phase.value === 'ready' && !reading.value && !hasSavedActiveLanguage.value)
      screen.value = 'settings'
    if (phase.value === 'ready' && !reading.value) reconcileDate()
    return pendingRead ?? Promise.resolve()
  }
  function selectLanguage(code: string, selected: boolean) {
    if (
      phase.value !== 'ready' ||
      busy.value ||
      !draft.value ||
      !config.value ||
      !languages.value.some((language) => language.code === code)
    )
      return
    if (selected) {
      draft.value.languages[code] ??= config.value.learning.defaultLevel
    } else {
      delete draft.value.languages[code]
    }
    writeError.value = null
  }
  function setLevel(code: string, value: unknown) {
    if (
      phase.value !== 'ready' ||
      busy.value ||
      !draft.value ||
      !languages.value.some((language) => language.code === code) ||
      draft.value.languages[code] === undefined
    )
      return
    const level = LEVELS.find((candidate) => candidate === value)
    if (!level) return
    draft.value.languages[code] = level
    writeError.value = null
  }
  async function save(): Promise<void> {
    if (screen.value === 'quiz' || !canSave.value || !draft.value) return
    const next = parsePreferences(draft.value)
    operation.value = 'saving'
    writeError.value = null
    try {
      await storage.write(next)
      saved.value = next
      draft.value = clone(next)
      fontSize.value = next.fontSize
      fontError.value = null
      screen.value = 'settings'
      // Set navigation after the write succeeds and the saving lock is released.
    } catch (error) {
      writeError.value = error
    } finally {
      operation.value = 'idle'
    }
    if (writeError.value === null) openStories()
  }
  async function changeFontSize(value: unknown): Promise<void> {
    if (
      phase.value !== 'ready' ||
      screen.value !== 'story' ||
      busy.value ||
      !saved.value ||
      !config.value?.features.fontSizeControl
    )
      return
    const choice = FONT_SIZES.find((size) => size === value)
    if (!choice) return
    fontSize.value = choice
    if (draft.value) draft.value.fontSize = choice
    fontError.value = null
    if (choice === saved.value.fontSize) return
    const next = parsePreferences({ ...saved.value, fontSize: choice })
    operation.value = 'font-saving'
    try {
      await storage.write(next)
      saved.value = next
    } catch (error) {
      fontError.value = error
    } finally {
      operation.value = 'idle'
    }
  }
  function retryFontSize() {
    return changeFontSize(fontSize.value)
  }
  async function reset(): Promise<void> {
    if (phase.value !== 'invalid' || busy.value) return
    operation.value = 'resetting'
    resetError.value = null
    try {
      await storage.reset()
      saved.value = null
      draft.value = emptyDraft()
      fontSize.value = draft.value.fontSize
      fontError.value = null
      quiz.reset()
      quizExitRequested.value = false
      selectedStory.value = null
      phase.value = 'ready'
      screen.value = 'settings'
      activeDate.value = null
      viewingToday.value = true
      readError.value = null
      writeError.value = null
    } catch (error) {
      resetError.value = error
    } finally {
      operation.value = 'idle'
    }
  }

  return {
    savedQuizScore: readonly(savedQuizScore),
    quizResultLoading: readonly(quizResultLoading),
    quizResultError: readonly(quizResultError),
    quizResultSaving: readonly(quizResultSaving),
    quizSaveError: readonly(quizSaveError),
    loadQuizResult,
    saveQuizResult,
    observeDay,
    viewingToday: readonly(viewingToday),
    snapshotDay: readonly(snapshotDay),
    needsDayUpdate,
    beginRefresh,
    beginMaintenanceRetry,
    finishRefresh,
    applyRefresh,
    quiz,
    quizExitRequested: readonly(quizExitRequested),
    reading,
    startQuiz,
    nextQuiz,
    chooseAnswer,
    backQuiz,
    requestQuizExit,
    cancelQuizExit,
    confirmQuizExit,
    phase: readonly(phase),
    operation: readonly(operation),
    screen: readonly(screen),
    selectedStory: readonly(selectedStory),
    fontSize: readonly(fontSize),
    fontError: readonly(fontError),
    saved: readonly(saved),
    draft: readonly(draft),
    activeDate: readonly(activeDate),
    today: readonly(today),
    availableDates,
    selectDate,
    backToToday,
    readError: readonly(readError),
    writeError: readonly(writeError),
    resetError: readonly(resetError),
    languages,
    busy,
    canSave,
    canCancelSettings,
    hasSavedActiveLanguage,
    allSelectedUnavailable,
    initialize,
    retryRead: load,
    selectLanguage,
    setLevel,
    save,
    reset,
    openSettings,
    openStories,
    openStory,
    closeStory,
    changeFontSize,
    retryFontSize,
  }
}

const shared = createPreferencesState()
export function usePreferences() {
  return shared
}
