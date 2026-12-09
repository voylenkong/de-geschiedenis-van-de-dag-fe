<script setup lang="ts">
import { watch, type DeepReadonly } from 'vue'
import type { Manifest, Preferences } from '@/types/contracts'
import type { StoryClient } from '@/services/content'
import { useStories, type ReadyFeedItem } from '@/composables/useStories'
import StoryCard from '@/components/StoryCard.vue'

const props = defineProps<{
  manifest: Manifest
  preferences: Readonly<Preferences>
  date: string
  content: StoryClient
  quizEnabled: boolean
}>()
const { items, loading, empty, load, retry } = useStories()
const emit = defineEmits<{ open: [item: DeepReadonly<ReadyFeedItem>] }>()
watch(
  () => ({
    manifest: props.manifest,
    preferences: props.preferences,
    date: props.date,
    content: props.content,
  }),
  (request) => {
    void load(request)
  },
  { immediate: true },
)
</script>

<template>
  <div class="stories-feed" :aria-busy="loading">
    <div v-if="loading" class="state-panel" role="status">
      <span class="state-symbol" aria-hidden="true">◌</span>
      <h2>Loading stories…</h2>
      <p>Please wait…</p>
    </div>
    <div v-if="empty" class="state-panel" role="status">
      <span class="state-symbol" aria-hidden="true">◇</span>
      <h2>No stories for today yet</h2>
      <p>New stories will appear here when available.</p>
    </div>
    <div v-for="item in items" :key="item.language + '/' + item.date" class="feed-item">
      <StoryCard
        v-if="item.status === 'ready'"
        :item="item"
        :quiz-enabled="quizEnabled"
        @open="emit('open', $event)"
      />
      <div v-else-if="item.status === 'error'" class="story-error state-panel">
        <p role="alert">Could not load the story in {{ item.name }}.</p>
        <button type="button" :aria-label="'Retry ' + item.name" @click="retry(item.language)">
          Retry
        </button>
      </div>
      <p v-else>{{ item.name }} — loading…</p>
    </div>
  </div>
</template>

<style scoped>
.stories-feed {
  margin-top: 0;
  display: grid;
  gap: 1rem;
}
.feed-item {
  min-width: 0;
}
.story-error {
  border: 1px solid var(--color-border);
  border-radius: 0.75rem;
  padding: 1rem;
}
button {
  margin-top: 0.75rem;
  min-height: 44px;
  padding: 0.5rem 1.25rem;
  font: inherit;
  color: inherit;
  background: var(--color-background-soft);
  border: 1px solid currentColor;
  border-radius: 0.5rem;
  cursor: pointer;
}
button:focus-visible {
  outline: 3px solid currentColor;
  outline-offset: 3px;
}
</style>

<style scoped>
.story-error {
  background: var(--color-background);
  border: 0;
}
button {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border: 0;
  border-radius: 12px;
  min-height: 48px;
}
</style>
