<script setup lang="ts">
import type { DeepReadonly } from 'vue'
import StoryImage from '@/components/StoryImage.vue'
import AppIcon from '@/components/AppIcon.vue'
import type { ReadyFeedItem } from '@/composables/useStories'

defineProps<{ item: DeepReadonly<ReadyFeedItem>; quizEnabled: boolean }>()
const emit = defineEmits<{ open: [item: DeepReadonly<ReadyFeedItem>] }>()
</script>

<template>
  <article :aria-labelledby="'story-title-' + item.language + '-' + item.date" class="story-card">
    <StoryImage
      :url="item.imageUrl"
      :title="item.story.title"
      :credit="item.story.imageCredit"
      collapse-credit
    />
    <div class="card-content">
      <p class="metadata">
        <span>{{ item.name }} · {{ item.level }}</span>
      </p>
      <h3 :id="'story-title-' + item.language + '-' + item.date">
        <button
          :id="'read-story-' + item.language + '-' + item.date"
          type="button"
          class="read-story"
          :aria-label="'Read ' + item.story.levels[item.level].title"
          @click="emit('open', item)"
        >
          {{ item.story.levels[item.level].title }}
        </button>
      </h3>
      <div class="card-footer">
        <span v-if="quizEnabled">3 questions</span>
        <AppIcon name="arrow-right" />
      </div>
    </div>
  </article>
</template>

<style scoped>
.story-card {
  position: relative;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  overflow: hidden;
  min-width: 0;
  background: var(--color-background);
}
.read-story {
  display: block;
  width: 100%;
  text-align: start;
  font: inherit;
  color: inherit;
  background: transparent;
  border: 0;
  padding: 0;
  min-height: 0;
  cursor: pointer;
}
.read-story::after {
  content: '';
  position: absolute;
  inset: 0;
}
.read-story:hover {
  text-decoration: underline;
  text-underline-offset: 0.15em;
}
.read-story:focus-visible {
  outline: none;
}
.read-story:focus-visible::after {
  outline: 3px solid var(--color-accent);
  outline-offset: -3px;
  border-radius: 16px;
}
.card-content {
  padding: 0.9rem 1rem 1rem;
  overflow-wrap: anywhere;
}
.metadata {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
  margin-bottom: 0.55rem;
  color: var(--color-muted);
  font-size: 0.95rem;
}
.language-name {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.35rem;
}
.language-code {
  font-size: 0.65em;
  letter-spacing: 0.04em;
}
.level {
  margin-left: auto;
  font-size: 0.95rem;
}
h3 {
  font-size: clamp(1.3rem, 4.7vw, 1.9rem);
  font-weight: 650;
  letter-spacing: -0.02em;
  line-height: 1.22;
  margin-bottom: 0.85rem;
}
.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  color: var(--color-muted);
  font-size: 0.85rem;
}
.reading-time {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}
.card-footer > svg {
  width: 18px;
  height: 18px;
}
</style>

<style scoped>
.story-card {
  border: 0;
  border-radius: 12px;
  padding: 10px 10px 0;
}
.story-card :deep(img),
.story-card :deep(.image-placeholder) {
  aspect-ratio: 330 / 142;
  border-radius: 10px;
}
.story-card :deep(figcaption) {
  padding: 8px 6px 0;
}
.card-content {
  padding: 12px 6px 16px;
}
.metadata {
  color: var(--color-accent);
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}
h3 {
  font-size: 19px;
  line-height: 1.35;
  letter-spacing: 0;
  margin-bottom: 8px;
}
.card-footer > svg {
  margin-left: auto;
  color: var(--color-accent);
}
</style>
