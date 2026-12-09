<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
const emit = defineEmits<{ cancel: []; confirm: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>
<template>
  <dialog
    ref="dialog"
    aria-labelledby="exit-quiz-heading"
    aria-describedby="exit-quiz-description"
    @cancel.prevent="emit('cancel')"
  >
    <h2 id="exit-quiz-heading">Leave quiz?</h2>
    <p id="exit-quiz-description">
      Your answers will be discarded. You can start again from the story.
    </p>
    <div class="actions">
      <button type="button" autofocus @click="emit('cancel')">Continue quiz</button>
      <button type="button" class="primary" @click="emit('confirm')">Leave quiz</button>
    </div>
  </dialog>
</template>
<style scoped>
dialog {
  max-width: min(400px, calc(100vw - 32px));
  padding: 24px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  color: var(--color-text);
  background: var(--color-background);
}
dialog::backdrop {
  background: rgb(0 0 0 / 55%);
}
h2 {
  font-size: 23px;
  margin-bottom: 12px;
}
p {
  color: var(--color-muted);
}
.actions {
  display: grid;
  gap: 12px;
  margin-top: 24px;
}
button {
  min-height: 48px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 10px 16px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font-weight: 600;
}
.primary {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-color: transparent;
}
</style>
