<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { AppConfig, Manifest } from '@/types/contracts'
import { usePreferences } from '@/composables/usePreferences'
import type { StoryClient } from '@/services/content'
import StoriesFeed from '@/components/StoriesFeed.vue'
import StoryReader from '@/components/StoryReader.vue'
import ArchiveNavigation from '@/components/ArchiveNavigation.vue'
import QuizView from '@/components/QuizView.vue'
import QuizResult from '@/components/QuizResult.vue'
import QuizExitDialog from '@/components/QuizExitDialog.vue'
import AppIcon from '@/components/AppIcon.vue'
import { displayDate } from '@/utils/displayDate'
import { usePullToRefresh } from '@/composables/usePullToRefresh'

const props = defineProps<{
  config: AppConfig
  manifest: Manifest
  content: StoryClient
  refreshing?: boolean
  refreshError?: boolean
}>()
const emit = defineEmits<{ refresh: [] }>()
const storiesSurface = ref<HTMLElement | null>(null)
const shell = ref<HTMLElement | null>(null)
const {
  savedQuizScore,
  quizResultLoading,
  quizResultError,
  quizResultSaving,
  quizSaveError,
  loadQuizResult,
  saveQuizResult,
  quiz,
  quizExitRequested,
  reading,
  startQuiz,
  nextQuiz,
  chooseAnswer,
  requestQuizExit,
  cancelQuizExit,
  confirmQuizExit,
  phase,
  operation,
  screen,
  selectedStory,
  fontSize,
  fontError,
  draft,
  saved,
  activeDate,
  today,
  availableDates,
  selectDate,
  backToToday,
  languages,
  busy,
  canSave,
  canCancelSettings,
  hasSavedActiveLanguage,
  allSelectedUnavailable,
  writeError,
  resetError,
  initialize,
  retryRead,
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
} = usePreferences()

const { distance: pullDistance, armed: pullArmed } = usePullToRefresh(
  storiesSurface,
  () =>
    screen.value === 'stories' &&
    props.config.features.pullToRefresh &&
    !busy.value &&
    !props.refreshing,
  () => emit('refresh'),
)
watch(
  () => props.refreshing,
  async (active, previous) => {
    if (previous && !active && !props.refreshError) {
      await nextTick()
      shell.value
        ?.querySelector<HTMLElement>(
          screen.value === 'settings' ? '#settings-heading' : '#stories-heading',
        )
        ?.focus()
    }
  },
)

watch(
  () => [props.config, props.manifest] as const,
  ([config, manifest]) => {
    void initialize(config, manifest)
  },
  { immediate: true },
)

function toggleLanguage(code: string, event: Event) {
  if (event.target instanceof HTMLInputElement) selectLanguage(code, event.target.checked)
}
async function leaveSettings() {
  openStories()
  await nextTick()
  if (screen.value === 'stories')
    shell.value?.querySelector<HTMLElement>('#stories-heading')?.focus()
}
async function returnToStories() {
  const item = selectedStory.value
  closeStory()
  await nextTick()
  if (reading.value) return
  const target =
    item && screen.value === 'stories'
      ? shell.value?.querySelector<HTMLElement>('#read-story-' + item.language + '-' + item.date)
      : null
  const heading = shell.value?.querySelector<HTMLElement>(
    screen.value === 'settings' ? '#settings-heading' : '#stories-heading',
  )
  const focusTarget = target ?? heading
  focusTarget?.focus()
}
</script>

<template>
  <section
    ref="shell"
    class="preferences-shell"
    :class="{ 'has-bottom-nav': phase === 'ready' && !reading }"
    :aria-busy="busy && !refreshing"
  >
    <p v-if="phase === 'idle' || phase === 'loading'" role="status">Loading settings…</p>
    <div v-else-if="phase === 'read-error'" class="state-panel">
      <h2>Unable to load settings</h2>
      <p role="alert">Your settings could not be read. Please try again.</p>
      <button type="button" @click="retryRead">Retry</button>
    </div>
    <div v-else-if="phase === 'invalid'" class="state-panel">
      <h2>Saved settings need attention</h2>
      <p role="alert">
        Your saved settings are damaged or use an unsupported version. You can retry or reset them.
      </p>
      <p v-if="resetError" role="alert">Your settings could not be reset. Please try again.</p>
      <button type="button" :disabled="busy" @click="retryRead">Retry</button>
      <button type="button" :disabled="busy" @click="reset">
        {{
          operation === 'resetting' ? 'Resetting…' : resetError ? 'Retry reset' : 'Reset settings'
        }}
      </button>
    </div>
    <template v-else>
      <StoryReader
        v-if="screen === 'story' && selectedStory"
        :item="selectedStory"
        :config="config"
        :font-size="fontSize ?? config.appearance.defaultFontSize"
        :busy="busy"
        :font-save-failed="fontError !== null"
        :quiz-score="savedQuizScore"
        :quiz-result-loading="quizResultLoading"
        :quiz-result-failed="quizResultError !== null"
        @retry-quiz-result="loadQuizResult"
        @quiz="startQuiz"
        @back="returnToStories"
        @font-size="changeFontSize"
        @retry-font-size="retryFontSize"
      />
      <QuizView
        v-else-if="screen === 'quiz' && selectedStory"
        :item="selectedStory"
        :index="quiz.index.value"
        :answers="quiz.answers.value"
        :can-next="quiz.canNext.value"
        @choose="chooseAnswer"
        @next="nextQuiz"
        @exit="requestQuizExit"
      />
      <QuizResult
        v-else-if="screen === 'result' && selectedStory && quiz.score.value !== null"
        :item="selectedStory"
        :answers="quiz.answers.value"
        :score="quiz.score.value"
        :saving="quizResultSaving"
        :save-failed="quizSaveError !== null"
        :saved="savedQuizScore !== null"
        @retry-save="saveQuizResult"
        @stories="returnToStories"
      />
      <form
        v-else-if="screen === 'settings'"
        aria-labelledby="settings-heading"
        @submit.prevent="save"
      >
        <h2 id="settings-heading" class="page-title" tabindex="-1">Settings</h2>
        <p v-if="allSelectedUnavailable" role="status">
          Your selected languages are currently unavailable. Choose an available language.
        </p>
        <h3 class="settings-intro">Choose your languages</h3>
        <p id="language-help">Choose at least one language. Select one level for each.</p>
        <p v-if="!languages.length" role="status">No languages are available right now.</p>
        <fieldset :disabled="busy" aria-describedby="language-help">
          <legend class="sr-only">Languages</legend>
          <div v-for="language in languages" :key="language.code" class="language">
            <label :for="'language-' + language.code" class="language-choice">
              <input
                :id="'language-' + language.code"
                type="checkbox"
                :value="language.code"
                :checked="draft?.languages[language.code] !== undefined"
                @change="toggleLanguage(language.code, $event)"
              />
              {{ language.name }}
            </label>
            <div
              v-if="draft?.languages[language.code] !== undefined"
              class="level-choice"
              role="group"
              :aria-label="'Level for ' + language.name"
            >
              <label
                v-for="level in config.learning.availableLevels"
                :key="level"
                class="level-option"
              >
                <input
                  type="radio"
                  :name="'level-' + language.code"
                  :value="level"
                  :checked="draft.languages[language.code] === level"
                  :aria-label="language.name + ' ' + level"
                  @change="setLevel(language.code, level)"
                />
                <span>{{ level }}</span>
              </label>
            </div>
          </div>
        </fieldset>
        <p v-if="writeError" role="alert">
          Your settings could not be saved. Your choices are still here. Please try again.
        </p>
        <div class="settings-actions">
          <button type="submit" :disabled="!canSave">
            {{ operation === 'saving' ? 'Saving…' : writeError ? 'Retry' : 'Save' }}
          </button>
          <button
            v-if="hasSavedActiveLanguage"
            type="button"
            :disabled="!canCancelSettings"
            @click="leaveSettings"
          >
            Cancel
          </button>
        </div>
      </form>
      <section v-else ref="storiesSurface" aria-labelledby="stories-heading">
        <h2 id="stories-heading" class="page-title" tabindex="-1">Today's stories</h2>
        <div :inert="refreshing">
          <ArchiveNavigation
            v-if="config.features.archive && activeDate"
            :date="activeDate"
            :today="today"
            :dates="availableDates"
            @select="selectDate"
            @today="backToToday"
          />
          <div v-else class="date-row">
            <time v-if="activeDate" :datetime="activeDate">{{ displayDate(activeDate) }}</time>
          </div>
        </div>
        <div v-if="config.features.pullToRefresh || refreshing" class="refresh-controls">
          <p
            v-if="refreshing || pullDistance > 0"
            role="status"
            class="refresh-indicator"
            :style="{ minHeight: pullDistance + 'px' }"
          >
            {{
              refreshing ? '◌ Refreshing…' : pullArmed ? 'Release to refresh' : 'Pull to refresh'
            }}
          </p>
        </div>
        <div v-if="refreshError" class="refresh-error" role="alert">
          <p>Could not refresh stories. Your previous data is still available.</p>
          <button type="button" :disabled="busy || refreshing" @click="emit('refresh')">
            Retry
          </button>
        </div>
        <div :inert="refreshing">
          <StoriesFeed
            v-if="saved && activeDate"
            :manifest="manifest"
            :preferences="saved"
            :date="activeDate"
            :content="content"
            :quiz-enabled="config.features.quiz"
            @open="openStory"
          />
        </div>
        <button
          v-if="config.features.pullToRefresh"
          type="button"
          class="refresh-button"
          :disabled="busy || refreshing"
          @click="emit('refresh')"
        >
          <AppIcon name="refresh" />
          Refresh stories
        </button>
      </section>
      <nav v-if="!reading" aria-label="Main" class="bottom-nav">
        <button
          type="button"
          :aria-current="screen === 'stories' ? 'page' : undefined"
          :disabled="busy || !hasSavedActiveLanguage"
          @click="leaveSettings"
        >
          <span>Stories</span>
        </button>
        <button
          type="button"
          :aria-current="screen === 'settings' ? 'page' : undefined"
          :disabled="busy"
          @click="openSettings"
        >
          <span>Settings</span>
        </button>
      </nav>
      <QuizExitDialog
        v-if="quizExitRequested"
        @cancel="cancelQuizExit"
        @confirm="confirmQuizExit"
      />
    </template>
  </section>
</template>

<style scoped>
.has-bottom-nav {
  padding-bottom: calc(var(--nav-height) + var(--app-safe-bottom) + 1.5rem);
}
.bottom-nav {
  position: fixed;
  z-index: 20;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: 100%;
  max-width: 640px;
  height: calc(var(--nav-height) + var(--app-safe-bottom));
  padding: 8px calc(var(--page-gutter) + var(--app-safe-right)) calc(8px + var(--app-safe-bottom))
    calc(var(--page-gutter) + var(--app-safe-left));
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
  border-top: 1px solid var(--color-border);
  background: var(--color-background);
}
.bottom-nav button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  background: none;
  border: 0;
  border-radius: 8px;
  padding: 2px 8px;
  color: var(--color-muted);
  font-size: 0.8rem;
}
.bottom-nav svg {
  width: 25px;
  height: 25px;
}
.bottom-nav button[aria-current='page'] {
  color: var(--color-accent);
  font-weight: 500;
}
.date-row {
  text-align: center;
  min-height: 44px;
  margin: 0 0 1.1rem;
  font-size: 1rem;
  font-weight: 600;
}
p {
  margin-block: 0.75rem;
}
form > p {
  color: var(--color-muted);
}
fieldset {
  border: 1px solid var(--color-border);
  padding: 0 1rem;
  margin-block: 1.5rem;
  border-radius: 16px;
}
legend {
  padding-inline: 0.5rem;
  font-size: 0.85rem;
  color: var(--color-muted);
}
.language {
  padding-block: 0.75rem;
}
.language + .language {
  border-top: 1px solid var(--color-border);
}
.language-choice {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 44px;
  font-size: 1.1rem;
  font-weight: 500;
  cursor: pointer;
}
input[type='checkbox'] {
  width: 1.25rem;
  height: 1.25rem;
  flex-shrink: 0;
  accent-color: var(--color-accent);
}
.level-choice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin: 0.6rem 0 0.5rem 2rem;
}
.level-choice label {
  font-size: 0.9rem;
  color: var(--color-muted);
}
button,
select {
  font: inherit;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  min-height: 44px;
  padding: 0.55rem 1rem;
  color: var(--color-text);
  background: var(--color-background-soft);
}
.settings-actions button[type='submit'] {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-color: transparent;
  padding-inline: 1.6rem;
  font-weight: 600;
}
select {
  min-width: 6rem;
}
</style>

<style scoped>
.settings-intro {
  font-size: 19px;
  font-weight: 600;
}
form {
  display: flex;
  flex-direction: column;
  min-height: calc(
    100dvh - var(--nav-height) - 40px - var(--app-safe-top) - var(--app-safe-bottom)
  );
}
fieldset {
  border: 0;
  padding: 0;
  margin: 20px 0;
  min-width: 0;
}
.language {
  padding: 12px;
  background: var(--color-background);
  border-radius: 12px;
  margin-bottom: 16px;
}
.language + .language {
  border: 0;
}
.language-choice {
  font-size: 17px;
  font-weight: 600;
  padding-inline: 4px;
}
.level-choice {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  margin: 8px 0 0;
}
.level-option {
  position: relative;
  min-width: 0;
  cursor: pointer;
}
.level-option input {
  position: absolute;
  opacity: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  cursor: pointer;
}
.level-option span {
  display: grid;
  place-items: center;
  min-height: 44px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
}
.level-option input:checked + span {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-color: transparent;
}
.level-option input:focus-visible + span {
  outline: 3px solid var(--color-accent);
  outline-offset: 3px;
}
.settings-actions {
  margin-top: auto;
  display: grid;
  gap: 8px;
}
.settings-actions button {
  width: 100%;
  min-height: 48px;
  border-radius: 12px;
}
.bottom-nav button {
  font-size: 15px;
  font-weight: 600;
}
.date-row {
  padding: 20px 12px;
  background: var(--color-background);
  border-radius: 12px;
  margin-bottom: 16px;
}
</style>

<style scoped>
.refresh-controls {
  margin-bottom: 12px;
}
.refresh-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin-top: 16px;
  min-height: 48px;
  padding: 8px 12px;
  border: 0;
  border-radius: 8px;
  background: var(--color-background);
  color: var(--color-accent);
  font-weight: 600;
}
.refresh-indicator {
  display: grid;
  place-items: center;
  color: var(--color-accent);
  font-weight: 600;
  font-size: 15px;
}
.refresh-error {
  padding: 16px;
  margin-bottom: 16px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background);
}
.refresh-error button {
  min-height: 44px;
  padding: 8px 20px;
  border: 0;
  border-radius: 8px;
  background: var(--color-accent);
  color: var(--color-on-accent);
}
</style>
