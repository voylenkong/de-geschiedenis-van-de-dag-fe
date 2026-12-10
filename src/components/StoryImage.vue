<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { ImageCredit } from '@/types/contracts'

const props = defineProps<{
  url: string
  title: string
  credit?: Readonly<ImageCredit>
  full?: boolean
  collapseCredit?: boolean
}>()
const failed = ref(false)
const caption = ref<HTMLElement | null>(null)
const measurement = ref<HTMLElement | null>(null)
const expanded = ref(false)
const overflowing = ref(false)
let observer: ResizeObserver | undefined
async function expandCredit() {
  expanded.value = true
  await nextTick()
  caption.value?.querySelector<HTMLButtonElement>('.credit-more')?.focus()
}
function measureCredit() {
  const element = measurement.value
  if (!element || !props.collapseCredit) {
    overflowing.value = false
    return
  }
  const lineHeight = Number.parseFloat(getComputedStyle(element).lineHeight)
  overflowing.value = Number.isFinite(lineHeight) && element.scrollHeight > 2 * lineHeight + 1
}
watch(
  () => [props.credit?.text, props.credit?.url, props.url, props.collapseCredit],
  async () => {
    expanded.value = false
    overflowing.value = false
    await nextTick()
    observer?.disconnect()
    if (caption.value) observer?.observe(caption.value)
    if (measurement.value) observer?.observe(measurement.value)
    measureCredit()
  },
)
onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measureCredit)
    if (caption.value) observer.observe(caption.value)
    if (measurement.value) observer.observe(measurement.value)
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
    <figcaption v-if="credit" ref="caption">
      <div class="credit-layout">
        <span
          v-if="collapseCredit"
          ref="measurement"
          class="credit-measure"
          aria-hidden="true"
          :data-credit="credit.text"
        ></span>
        <button
          v-if="collapseCredit && overflowing && !expanded"
          type="button"
          class="credit-preview"
          aria-expanded="false"
          @click="expandCredit"
        >
          <span class="credit-text clamped">{{ credit.text }}</span>
        </button>
        <div v-else class="credit-text" :class="{ clamped: collapseCredit && !expanded }">
          <a v-if="credit.url" :href="credit.url" target="_blank" rel="noopener noreferrer">{{
            credit.text
          }}</a>
          <span v-else>{{ credit.text }}</span>
        </div>
        <template v-if="collapseCredit && overflowing">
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
      </div>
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
  position: relative;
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
  max-height: 2.9em;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.credit-layout {
  position: relative;
}
.credit-measure {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  visibility: hidden;
  pointer-events: none;
  white-space: normal;
  font: inherit;
  line-height: inherit;
}
.credit-measure::before {
  content: attr(data-credit);
}
.credit-preview {
  position: relative;
  z-index: 3;
  display: block;
  width: 100%;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: inherit;
  text-align: start;
  cursor: pointer;
}
.credit-more {
  position: relative;
  z-index: 3;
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
