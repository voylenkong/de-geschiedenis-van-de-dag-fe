<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { ImageCredit } from '@/types/contracts'

const props = defineProps<{
  url: string
  title: string
  credit?: Readonly<ImageCredit>
  full?: boolean
}>()
const failed = ref(false)
const caption = ref<HTMLElement | null>(null)
const expanded = ref(false)
const overflowing = ref(false)
let observer: ResizeObserver | undefined
function measureCredit() {
  const element = caption.value
  if (!element || !props.full) {
    overflowing.value = false
    return
  }
  const lineHeight = Number.parseFloat(getComputedStyle(element).lineHeight)
  overflowing.value = Number.isFinite(lineHeight) && element.scrollHeight > 2 * lineHeight + 1
}
watch(
  () => [props.credit?.text, props.credit?.url, props.url, props.full],
  async () => {
    expanded.value = false
    overflowing.value = false
    await nextTick()
    observer?.disconnect()
    if (caption.value) observer?.observe(caption.value)
    measureCredit()
  },
)
onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measureCredit)
    if (caption.value) observer.observe(caption.value)
  }
  window.addEventListener('resize', measureCredit)
  measureCredit()
})
onUnmounted(() => {
  observer?.disconnect()
  window.removeEventListener('resize', measureCredit)
})
watch(
  () => props.url,
  () => {
    failed.value = false
  },
)
</script>

<template>
  <figure>
    <img
      v-if="!failed"
      :src="url"
      :alt="title"
      class="story-image"
      :class="{ full }"
      @error="failed = true"
    />
    <div v-else class="image-placeholder" role="img" aria-label="Image unavailable">
      <span aria-hidden="true">Image unavailable</span>
    </div>
    <figcaption v-if="credit">
      <div ref="caption" class="credit-text" :class="{ clamped: full && !expanded }">
        <button
          v-if="full && overflowing && !expanded"
          type="button"
          class="credit-toggle"
          aria-expanded="false"
          @click="expanded = true"
        >
          {{ credit.text }}
        </button>
        <a v-else-if="credit.url" :href="credit.url" target="_blank" rel="noopener noreferrer">{{
          credit.text
        }}</a>
        <span v-else>{{ credit.text }}</span>
      </div>
      <template v-if="full && overflowing">
        <a
          v-if="credit.url && !expanded"
          :href="credit.url"
          target="_blank"
          rel="noopener noreferrer"
          >Source</a
        >
        <button
          type="button"
          class="credit-more"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ expanded ? 'Show less' : 'Read full credit' }}
        </button>
      </template>
    </figcaption>
  </figure>
</template>

<style scoped>
.story-image,
.image-placeholder {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  background: var(--color-background-soft);
}
.story-image.full {
  aspect-ratio: auto;
  height: auto;
  object-fit: contain;
}
.image-placeholder {
  display: grid;
  place-items: center;
  color: var(--color-muted);
}
figcaption {
  padding: 0.55rem 1rem 0;
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--color-muted);
  overflow-wrap: anywhere;
}
a {
  position: relative;
  z-index: 2;
  color: inherit;
  text-underline-offset: 0.15em;
}
.clamped {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.credit-toggle {
  display: inline;
  width: 100%;
  min-height: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.credit-more {
  margin-left: 8px;
  padding: 4px 8px;
  min-height: 44px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--color-accent);
  font: inherit;
  cursor: pointer;
}
</style>
