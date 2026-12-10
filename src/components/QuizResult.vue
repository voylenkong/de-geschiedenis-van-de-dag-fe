<script setup lang="ts">
import { computed, onMounted, ref, type DeepReadonly } from 'vue'
import type { ReadyFeedItem } from '@/composables/useStories'
const props = defineProps<{
  item: DeepReadonly<ReadyFeedItem>
  answers: readonly (number | null)[]
  score: number
  saving?: boolean
  saveFailed?: boolean
  saved?: boolean
}>()
const emit = defineEmits<{ stories: []; retrySave: [] }>()
const questions = computed(() => props.item.story.levels[props.item.level].quiz)
const heading = ref<HTMLHeadingElement | null>(null)
onMounted(() => heading.value?.focus())
</script>
<template>
  <section class="quiz-result" aria-labelledby="result-heading">
    <h2 id="result-heading" ref="heading" class="page-title" tabindex="-1">Quiz result</h2>
    <div class="score">
      <p class="number">{{ score }} / {{ questions.length }}</p>
      <p>Correct answers</p>
    </div>
    <ol class="results">
      <li
        v-for="(question, index) in questions"
        :key="index"
        :class="{ correct: answers[index] === question.correctIndex }"
      >
        <span class="mark" aria-hidden="true">{{
          answers[index] === question.correctIndex ? '✓' : '✗'
        }}</span>
        <div>
          <h3>
            Question {{ index + 1 }}
            <span class="sr-only"
              >— {{ answers[index] === question.correctIndex ? 'Correct' : 'Incorrect' }}</span
            >
          </h3>
          <p class="question" :lang="item.language">{{ question.question }}</p>
          <p>
            <span>Correct: </span
            ><span :lang="item.language">{{ question.options[question.correctIndex] }}</span>
          </p>
        </div>
      </li>
    </ol>
    <div class="result-actions">
      <p v-if="saving" role="status">Saving your result…</p>
      <div v-else-if="saveFailed" role="alert">
        <p>Could not save your result. Your answers are still here.</p>
        <button type="button" @click="emit('retrySave')">Retry saving</button>
      </div>
      <p v-else-if="saved" role="status">Result saved</p>
      <button
        type="button"
        :disabled="saving || saveFailed || saved === false"
        @click="emit('stories')"
      >
        Back to stories
      </button>
    </div>
  </section>
</template>
<style scoped>
.quiz-result {
  display: flex;
  flex-direction: column;
  min-height: calc(100dvh - 40px - var(--app-safe-top) - var(--app-safe-bottom));
  overflow-wrap: anywhere;
}
h2:focus {
  outline: none;
}
.score {
  text-align: center;
  margin: 24px 0 32px;
  color: var(--color-muted);
}
.number {
  font-size: 54px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-accent);
}
.results {
  padding: 0;
  margin: 0 0 24px;
  list-style: none;
  display: grid;
  gap: 14px;
}
li {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 16px;
  background: var(--color-background);
  border-radius: 12px;
}
.mark {
  font-size: 24px;
  color: var(--color-error);
}
.correct .mark {
  color: var(--color-success);
}
h3 {
  font-size: 16px;
  margin-bottom: 8px;
}
li p {
  font-size: 14px;
  color: var(--color-muted);
}
.question {
  margin-bottom: 8px;
}
.result-actions {
  display: grid;
  gap: 12px;
  margin-top: auto;
  padding-top: 16px;
}
button {
  min-height: 48px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 10px 16px;
  font-weight: 600;
  color: var(--color-accent);
  background: var(--color-background);
}
</style>
