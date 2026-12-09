<script setup lang="ts">
import { ref, watch } from 'vue'
import type { ImageCredit } from '@/types/contracts'

const props = defineProps<{
  url: string
  title: string
  credit?: Readonly<ImageCredit>
  full?: boolean
}>()
const failed = ref(false)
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
      <a v-if="credit.url" :href="credit.url" target="_blank" rel="noopener noreferrer">{{
        credit.text
      }}</a>
      <span v-else>{{ credit.text }}</span>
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
</style>
