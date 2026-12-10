<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { displayDate } from '@/utils/displayDate'
import { isCalendarDate } from '@/utils/dates'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps<{ date: string; today: string; dates: readonly string[] }>()
const emit = defineEmits<{ select: [date: string]; today: [] }>()
const expanded = ref(false)
const month = ref(props.date.slice(0, 7))
const trigger = ref<HTMLButtonElement | null>(null)
const calendar = ref<HTMLElement | null>(null)
const previous = computed(() => props.dates.filter((date) => date < props.date).slice(-1)[0])
const next = computed(() => props.dates.find((date) => date > props.date))
const firstMonth = computed(() => (props.dates[0] ?? props.today).slice(0, 7))
const lastMonth = computed(() => props.today.slice(0, 7))
const days = computed(() => {
  const first = new Date(month.value + '-01T12:00:00Z')
  const last = new Date(first)
  last.setUTCMonth(last.getUTCMonth() + 1, 0)
  return {
    offset: (first.getUTCDay() + 6) % 7,
    dates: Array.from(
      { length: last.getUTCDate() },
      (_, index) => month.value + '-' + String(index + 1).padStart(2, '0'),
    ),
  }
})
watch(
  () => props.date,
  (date) => {
    month.value = date.slice(0, 7)
  },
)
function moveMonth(direction: number) {
  const value = new Date(month.value + '-01T12:00:00Z')
  value.setUTCMonth(value.getUTCMonth() + direction)
  const result = value.toISOString().slice(0, 7)
  if (result >= firstMonth.value && result <= lastMonth.value) month.value = result
}
function changeMonth(event: Event) {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return
  const value = input.value
  if (isCalendarDate(value + '-01') && value >= firstMonth.value && value <= lastMonth.value)
    month.value = value
  else input.value = month.value
}
async function toggle() {
  expanded.value = !expanded.value
  if (expanded.value) {
    month.value = props.date.slice(0, 7)
    await nextTick()
    const target =
      calendar.value?.querySelector<HTMLElement>('[aria-pressed="true"]:not(:disabled)') ??
      calendar.value?.querySelector<HTMLElement>('.day:not(:disabled)')
    target?.focus()
  }
}
function close() {
  expanded.value = false
  trigger.value?.focus()
}
function select(date: string) {
  if (!props.dates.includes(date) || date > props.today) return
  emit('select', date)
  close()
}
</script>

<template>
  <div class="archive-navigation" aria-label="Story dates">
    <div class="date-controls">
      <button
        type="button"
        aria-label="Previous date"
        :disabled="!previous"
        @click="previous && emit('select', previous)"
      >
        <AppIcon name="chevron-left" />
      </button>
      <button
        ref="trigger"
        type="button"
        class="calendar-toggle"
        :aria-label="'Choose date, ' + displayDate(date)"
        aria-controls="story-calendar"
        :aria-expanded="expanded"
        :disabled="!dates.length"
        @click="toggle"
      >
        <time :datetime="date" aria-live="polite">{{ displayDate(date) }}</time>
        <AppIcon name="calendar" />
      </button>
      <button
        type="button"
        aria-label="Next date"
        :disabled="!next"
        @click="next && emit('select', next)"
      >
        <AppIcon name="chevron-left" class="next-icon" />
      </button>
    </div>
    <div
      v-if="expanded"
      id="story-calendar"
      ref="calendar"
      class="calendar"
      role="region"
      aria-label="Choose story date"
      @keydown.esc.stop.prevent="close"
    >
      <div class="month-controls">
        <button
          type="button"
          aria-label="Previous month"
          :disabled="month <= firstMonth"
          @click="moveMonth(-1)"
        >
          ‹
        </button>
        <input
          aria-label="Calendar month"
          type="month"
          :value="month"
          :min="firstMonth"
          :max="lastMonth"
          @change="changeMonth"
        />
        <button
          type="button"
          aria-label="Next month"
          :disabled="month >= lastMonth"
          @click="moveMonth(1)"
        >
          ›
        </button>
      </div>
      <div class="days">
        <span
          v-for="day in ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']"
          :key="day"
          class="weekday"
          aria-hidden="true"
          >{{ day }}</span
        >
        <span v-for="gap in days.offset" :key="'gap-' + gap" aria-hidden="true"></span>
        <button
          v-for="day in days.dates"
          :key="day"
          type="button"
          class="day"
          :aria-label="displayDate(day)"
          :aria-pressed="day === date"
          :disabled="day > today || !dates.includes(day)"
          @click="select(day)"
        >
          {{ Number(day.slice(-2)) }}
        </button>
      </div>
      <button type="button" class="calendar-close" @click="close">Close calendar</button>
    </div>
    <button v-if="date !== today" type="button" class="back-today" @click="emit('today')">
      Back to today
    </button>
  </div>
</template>

<style scoped>
.archive-navigation {
  background: var(--color-background);
  border-radius: 12px;
  padding: 8px;
  margin-bottom: 16px;
}
.date-controls,
.month-controls {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 44px;
  align-items: center;
  gap: 4px;
}
time {
  text-align: center;
  font-size: 17px;
  font-weight: 600;
}
button {
  display: grid;
  place-items: center;
  min-height: 44px;
  border: 0;
  border-radius: 8px;
  color: var(--color-accent);
  background: transparent;
  font: inherit;
  font-weight: 600;
  padding: 4px;
}
button:disabled {
  color: var(--color-muted);
}
.next-icon {
  transform: rotate(180deg);
}
.calendar-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 0;
}
.calendar-toggle time {
  font-size: clamp(13px, 4vw, 17px);
}
.calendar-toggle svg {
  width: 18px;
  height: 18px;
}
.back-today,
.calendar-close {
  width: 100%;
  font-size: 14px;
}
.back-today {
  border-top: 1px solid var(--color-border);
  border-radius: 0;
  margin-top: 4px;
}
.calendar {
  border-top: 1px solid var(--color-border);
  margin-top: 8px;
  padding-top: 8px;
}
.month-controls input {
  width: 100%;
  min-width: 0;
  min-height: 44px;
  color: var(--color-text);
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 4px;
  font: inherit;
}
.days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 2px;
  margin-top: 8px;
  min-width: 308px;
}
.weekday {
  text-align: center;
  font-size: 12px;
  color: var(--color-muted);
  padding-block: 8px;
}
.day {
  font-size: 14px;
}
.day[aria-pressed='true'] {
  background: var(--color-accent);
  color: var(--color-on-accent);
}
@media (max-width: 380px) {
  .calendar {
    margin-inline: -24px;
    overflow-x: auto;
    background: var(--color-background);
    border-radius: 8px;
  }
  .days {
    gap: 0;
  }
  .day {
    padding: 0;
  }
}
</style>
