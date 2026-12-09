import { computed, readonly, ref, shallowRef, type DeepReadonly } from 'vue'
import type { QuizQuestion } from '@/types/contracts'

export function createQuizState() {
  const questions = shallowRef<readonly DeepReadonly<QuizQuestion>[]>([])
  const answers = ref<(number | null)[]>([])
  const index = ref(0)
  const completed = ref(false)
  const current = computed(() => questions.value[index.value])
  const canNext = computed(
    () => !completed.value && current.value !== undefined && answers.value[index.value] != null,
  )
  const score = computed(() =>
    completed.value
      ? questions.value.reduce(
          (sum, question, i) => sum + Number(answers.value[i] === question.correctIndex),
          0,
        )
      : null,
  )
  function reset() {
    questions.value = []
    answers.value = []
    index.value = 0
    completed.value = false
  }
  function start(value: readonly DeepReadonly<QuizQuestion>[]) {
    questions.value = value
    answers.value = value.map(() => null)
    index.value = 0
    completed.value = false
  }
  function choose(answer: number) {
    if (
      !completed.value &&
      current.value &&
      Number.isInteger(answer) &&
      answer >= 0 &&
      answer < current.value.options.length
    )
      answers.value[index.value] = answer
  }
  function next() {
    if (!canNext.value) return
    if (index.value === questions.value.length - 1) completed.value = true
    else index.value++
  }
  function back() {
    if (!completed.value && index.value > 0) index.value--
  }
  return {
    questions: readonly(questions),
    answers: readonly(answers),
    index: readonly(index),
    completed: readonly(completed),
    current,
    canNext,
    score,
    start,
    choose,
    next,
    back,
    reset,
  }
}
