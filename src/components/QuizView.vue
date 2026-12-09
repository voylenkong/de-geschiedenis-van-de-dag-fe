<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch, type DeepReadonly } from 'vue'
import type { ReadyFeedItem } from '@/composables/useStories'
import AppIcon from '@/components/AppIcon.vue'
const props = defineProps<{
  item: DeepReadonly<ReadyFeedItem>
  index: number
  answers: readonly (number | null)[]
  canNext: boolean
}>()
const emit = defineEmits<{ choose: [answer: number]; next: []; back: []; exit: [] }>()
const questions = computed(() => props.item.story.levels[props.item.level].quiz)
const question = computed(() => questions.value[props.index])
const heading = ref<HTMLHeadingElement | null>(null)
watch(
  () => props.index,
  async () => {
    await nextTick()
    heading.value?.focus()
  },
)
function warnBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => {
  heading.value?.focus()
  window.addEventListener('beforeunload', warnBeforeUnload)
})
onUnmounted(() => window.removeEventListener('beforeunload', warnBeforeUnload))
</script>
<template>
  <section class="quiz" aria-labelledby="question-heading">
    <header class="quiz-header">
      <button type="button" class="exit" @click="emit('exit')">
        <AppIcon name="chevron-left" />Story</button
      ><span>Question {{ index + 1 }}/{{ questions.length }}</span>
    </header>
    <progress :value="index + 1" :max="questions.length" aria-label="Quiz progress"></progress>
    <h2 id="question-heading" ref="heading" tabindex="-1" :lang="item.language">
      {{ question?.question }}
    </h2>
    <fieldset :key="index" :lang="item.language">
      <legend class="sr-only">Choose an answer</legend>
      <label
        v-for="(option, answer) in question?.options"
        :key="answer"
        class="answer"
        :class="{ selected: answers[index] === answer }"
      >
        <input
          type="radio"
          name="quiz-answer"
          :value="answer"
          :checked="answers[index] === answer"
          @change="emit('choose', answer)"
        /><span>{{ option }}</span>
      </label>
    </fieldset>
    <div class="quiz-actions">
      <button type="button" class="secondary" @click="emit('back')">Back</button
      ><button type="button" class="primary next" :disabled="!canNext" @click="emit('next')">
        Next
      </button>
    </div>
  </section>
</template>
<style scoped>
.quiz {
  display: flex;
  flex-direction: column;
  min-height: calc(100dvh - 40px - var(--app-safe-top) - var(--app-safe-bottom));
  overflow-wrap: anywhere;
}
.quiz-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin: -20px -20px 16px;
  padding: 12px 20px;
  min-height: 68px;
  background: var(--color-background);
}
.quiz-header span {
  color: var(--color-accent);
  font-size: 14px;
  font-weight: 600;
}
button {
  min-height: 48px;
  border: 0;
  border-radius: 12px;
  padding: 10px 16px;
  font-weight: 600;
}
button.exit {
  display: inline-flex;
  align-items: center;
  padding: 0;
  gap: 4px;
  background: transparent;
  color: var(--color-accent);
  font-size: 21px;
}
progress {
  width: 100%;
  height: 8px;
  appearance: none;
  border: 0;
  border-radius: 8px;
  overflow: hidden;
  background: var(--color-background-mute);
  accent-color: var(--color-accent);
  margin-bottom: 28px;
}
progress::-webkit-progress-bar {
  background: var(--color-background-mute);
}
progress::-webkit-progress-value {
  background: var(--color-accent);
}
progress::-moz-progress-bar {
  background: var(--color-accent);
}
h2 {
  font-size: 24px;
  line-height: 1.35;
  margin-bottom: 24px;
}
h2:focus {
  outline: none;
}
fieldset {
  border: 0;
  padding: 0;
  margin: 0 0 24px;
  min-width: 0;
  display: grid;
  gap: 16px;
}
.answer {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 64px;
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background);
  cursor: pointer;
}
.answer.selected {
  background: var(--color-background-mute);
  border-color: var(--color-accent);
}
.answer input {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  margin: 0;
  accent-color: var(--color-accent);
}
.answer span {
  font-size: 17px;
}
.quiz-actions {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 12px;
  margin-top: auto;
  padding-top: 16px;
}
.primary {
  background: var(--color-accent);
  color: var(--color-on-accent);
}
.secondary {
  background: var(--color-background);
  color: var(--color-accent);
  border: 1px solid var(--color-border);
}
</style>
