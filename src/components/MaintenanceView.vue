<script setup lang="ts">
import { onMounted, ref } from 'vue'
defineProps<{ name: string; message: string; busy: boolean; failed: boolean }>()
const emit = defineEmits<{ retry: [] }>()
const heading = ref<HTMLHeadingElement | null>(null)
onMounted(() => heading.value?.focus())
</script>
<template>
  <section class="maintenance" aria-labelledby="maintenance-heading">
    <h1 class="page-title">{{ name }}</h1>
    <div class="maintenance-body">
      <span class="symbol" aria-hidden="true">…</span>
      <h2 id="maintenance-heading" ref="heading" tabindex="-1">Temporarily unavailable</h2>
      <p class="message">{{ message }}</p>
      <p v-if="busy" role="status">Checking availability…</p>
      <p v-if="failed" role="alert">Could not check availability. Please try again.</p>
      <button type="button" :disabled="busy" @click="emit('retry')">Retry</button>
    </div>
  </section>
</template>
<style scoped>
.maintenance-body {
  padding-block: clamp(64px, 18vh, 180px) 32px;
  text-align: center;
  display: grid;
  gap: 20px;
}
.symbol {
  font-size: 48px;
  color: var(--color-accent);
  line-height: 1;
}
h2 {
  font-size: 21px;
  line-height: 1.35;
}
h2:focus {
  outline: none;
}
p {
  font-size: 14px;
  color: var(--color-muted);
  overflow-wrap: anywhere;
}
.message {
  white-space: pre-wrap;
}
button {
  width: 100%;
  min-height: 48px;
  border: 0;
  border-radius: 12px;
  padding: 12px 16px;
  font-weight: 600;
  background: var(--color-accent);
  color: var(--color-on-accent);
}
</style>
