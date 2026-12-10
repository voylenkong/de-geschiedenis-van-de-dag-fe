<script setup lang="ts">
import { computed, onMounted, ref, type DeepReadonly } from 'vue'
import { FONT_SIZES, type AppConfig, type FontSize } from '@/types/contracts'
import type { ReadyFeedItem } from '@/composables/useStories'
import StoryImage from '@/components/StoryImage.vue'
import AppIcon from '@/components/AppIcon.vue'
import { displayDate } from '@/utils/displayDate'

const props = defineProps<{
  item: DeepReadonly<ReadyFeedItem>
  config: AppConfig
  fontSize: FontSize
  busy: boolean
  fontSaveFailed: boolean
  quizScore?: number | null
  quizResultLoading?: boolean
  quizResultFailed?: boolean
}>()
const emit = defineEmits<{
  quiz: []
  back: []
  fontSize: [size: FontSize]
  retryFontSize: []
  retryQuizResult: []
}>()
const level = computed(() => props.item.story.levels[props.item.level])
const heading = ref<HTMLHeadingElement | null>(null)
const fontIndex = computed(() => FONT_SIZES.indexOf(props.fontSize))
onMounted(() => heading.value?.focus())
function stepFontSize(direction: -1 | 1) {
  if (props.busy || !props.config.features.fontSizeControl) return
  const size = FONT_SIZES[fontIndex.value + direction]
  if (size) emit('fontSize', size)
}
</script>

<template>
  <article class="reader" aria-labelledby="reader-heading" :aria-busy="busy">
    <div class="reader-toolbar">
      <button type="button" class="back" :disabled="busy" @click="emit('back')">
        <AppIcon name="chevron-left" />Back to stories
      </button>
      <div
        v-if="config.features.fontSizeControl"
        class="font-control"
        role="group"
        aria-label="Text size"
      >
        <button
          type="button"
          aria-label="Decrease text size"
          :disabled="busy || fontIndex === 0"
          @click="stepFontSize(-1)"
        >
          A&#8722;
        </button>
        <button
          type="button"
          aria-label="Increase text size"
          :disabled="busy || fontIndex === FONT_SIZES.length - 1"
          @click="stepFontSize(1)"
        >
          A+
        </button>
      </div>
    </div>
    <div class="reader-metadata-row">
      <p class="metadata">
        <span>{{ item.name }} &#183; {{ item.level }}</span
        ><span class="metadata-date">
          &#183; <time :datetime="item.date">{{ displayDate(item.date) }}</time></span
        >
      </p>
    </div>
    <h2 id="reader-heading" ref="heading" tabindex="-1" :lang="item.language">{{ level.title }}</h2>
    <div v-if="config.features.fontSizeControl" class="font-feedback">
      <p v-if="busy" role="status">Saving text size&#8230;</p>
      <template v-if="fontSaveFailed">
        <p role="alert">Your text size could not be saved. Please try again.</p>
        <button type="button" :disabled="busy" @click="emit('retryFontSize')">Retry</button>
      </template>
    </div>
    <StoryImage
      :url="item.imageUrl"
      :title="item.story.title"
      :credit="item.story.imageCredit"
      full
    />
    <div class="reader-copy" :style="{ fontSize: config.appearance.fontSizes[fontSize] + 'px' }">
      <div class="story-text" :lang="item.language">{{ level.text }}</div>
      <section aria-labelledby="moral-heading">
        <h3 id="moral-heading">Moral</h3>
        <p :lang="item.language">{{ level.moral }}</p>
      </section>
      <details class="about-panel">
        <summary id="about-heading">About this story</summary>
        <p :lang="item.language">{{ item.story.description }}</p>
      </details>
      <details v-if="config.features.sources" class="sources-panel">
        <summary>Sources &amp; credits</summary>
        <ul>
          <li v-for="(source, index) in item.story.sources" :key="index">
            <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.title }}</a>
          </li>
        </ul>
      </details>
    </div>
    <div v-if="config.features.quiz && quizResultLoading" role="status">Loading quiz result…</div>
    <div v-else-if="config.features.quiz && quizResultFailed" role="alert">
      <p>Could not load your quiz result. Retry before starting a quiz.</p>
      <button type="button" @click="emit('retryQuizResult')">Retry quiz result</button>
    </div>
    <div
      v-else-if="config.features.quiz && quizScore !== null && quizScore !== undefined"
      class="saved-quiz-result"
      role="status"
    >
      <p>Quiz completed</p>
      <strong>Your result: {{ quizScore }} / 3</strong>
    </div>
    <button
      v-else-if="config.features.quiz"
      type="button"
      class="start-quiz"
      :disabled="busy"
      @click="emit('quiz')"
    >
      Start quiz
    </button>
  </article>
</template>

<style scoped>
.reader {
  min-width: 0;
  overflow-wrap: anywhere;
}
.back {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0 0 1.5rem -0.5rem;
  padding: 0.4rem 0.5rem;
  border: 0;
  color: var(--color-accent);
  background: transparent;
  font-weight: 500;
}
.metadata {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-bottom: 0.75rem;
  color: var(--color-muted);
  font-size: 0.9rem;
}
h2 {
  font-size: clamp(1.8rem, 6vw, 2.5rem);
  line-height: 1.15;
  letter-spacing: -0.025em;
  font-weight: 700;
  margin-bottom: 1.5rem;
}
h2:focus {
  outline: none;
}
.reader :deep(figure) {
  border-radius: 14px;
  overflow: hidden;
}
.font-control {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-block: 1.5rem;
  padding-block: 0.9rem;
  border-block: 1px solid var(--color-border);
}
.font-control label {
  color: var(--color-muted);
  font-size: 0.9rem;
}
.font-control p {
  flex-basis: 100%;
}
.reader-copy {
  line-height: 1.8;
  margin-block: 1.5rem;
}
.story-text {
  white-space: pre-wrap;
}
.reader-copy section {
  margin-top: 1.75em;
}
h3 {
  font-size: 1em;
  margin-bottom: 0.5em;
  font-weight: 650;
}
details {
  margin-top: 1.75em;
  padding: 0.75em 1em;
  border: 1px solid var(--color-border);
  border-radius: 12px;
}
summary {
  cursor: pointer;
  min-height: 44px;
  padding-block: 0.35em;
  font-weight: 500;
}
ul {
  padding-left: 1.25em;
  margin-block: 0.5em;
}
li + li {
  margin-top: 0.75em;
}
a {
  color: var(--color-accent);
}
button,
select {
  font: inherit;
  min-height: 44px;
  color: var(--color-text);
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  padding: 0.5rem 1rem;
}
button.back {
  border: 0;
  background: transparent;
  color: var(--color-accent);
}
</style>

<style scoped>
.back {
  display: flex;
  margin: calc(-1 * var(--page-gutter)) calc(-1 * var(--page-gutter)) 20px;
  padding: 12px 20px;
  width: calc(100% + 2 * var(--page-gutter));
  min-height: 68px;
  font-size: 20px;
  font-weight: 600;
  border-radius: 0;
}
button.back {
  background: var(--color-background);
}
.metadata {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-accent);
  margin-bottom: 12px;
}
h2 {
  font-size: 25px;
  line-height: 1.3;
  margin-bottom: 16px;
}
.reader :deep(figure) {
  border-radius: 12px;
}
.reader :deep(figcaption) {
  padding: 8px 0 0;
}
.font-control {
  background: var(--color-background);
  border: 0;
  padding: 8px 14px;
  border-radius: 12px;
  margin-block: 12px;
}
.reader-copy {
  line-height: 1.65;
  margin-block: 12px;
}
.story-text,
.reader-copy section,
details {
  background: var(--color-background);
  border: 0;
  border-radius: 12px;
  padding: 14px;
  margin: 12px 0 0;
}
summary {
  padding: 0;
  display: list-item;
  min-height: 44px;
  align-content: center;
  font-size: 0.94em;
  font-weight: 600;
}
</style>

<style scoped>
.start-quiz {
  width: 100%;
  min-height: 48px;
  margin-block: 12px;
  border: 0;
  border-radius: 12px;
  background: var(--color-accent);
  color: var(--color-on-accent);
  font-weight: 600;
}
.saved-quiz-result {
  margin-block: 12px;
  padding: 16px;
  border-radius: 12px;
  background: var(--color-background);
}
.saved-quiz-result p {
  color: var(--color-muted);
}
</style>

<style scoped>
.reader-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: calc(-1 * var(--page-gutter)) calc(-1 * var(--page-gutter)) 20px;
  padding: 8px var(--page-gutter);
  background: var(--color-background);
}
.reader-toolbar .back {
  flex: 1 1 auto;
  width: auto;
  margin: 0;
  padding: 4px 0;
  min-height: 44px;
  font-size: 23px;
  line-height: 1.3;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-heading);
}
.reader-toolbar .font-control {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 0;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  min-width: 88px;
  margin-left: auto;
  flex: none;
}
.font-control button {
  position: relative;
  min-width: 44px;
  min-height: 44px;
  padding: 4px;
  border: 0;
  font-size: 15px;
  font-weight: 400;
  color: var(--color-muted);
  background: transparent;
}
.font-control button + button::before {
  content: '';
  position: absolute;
  left: 0;
  top: 10px;
  bottom: 10px;
  width: 1px;
  background: var(--color-border);
}
.reader-metadata-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  margin-bottom: 4px;
}
.reader-metadata-row .metadata {
  flex: 1 1 200px;
  min-width: 0;
  margin: 0;
}
.font-control button:disabled {
  color: var(--color-muted);
  opacity: 0.5;
}
.font-control button:focus-visible {
  outline: 3px solid var(--color-accent);
  outline-offset: 2px;
}
.font-feedback:empty {
  display: none;
}
.font-feedback {
  margin-bottom: 16px;
}
h2 {
  margin-bottom: 8px;
}
.metadata-date {
  color: inherit;
  font-size: inherit;
  font-weight: inherit;
}
</style>
