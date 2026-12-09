import { computed, readonly, shallowRef } from 'vue'
import type { Level, Manifest, Preferences, Story } from '@/types/contracts'
import type { StoryClient } from '@/services/content'
import { isFutureDate, localDate } from '@/utils/dates'

interface Selection {
  language: string
  name: string
  level: Level
  date: string
}
export type FeedItem = Selection &
  (
    | { status: 'loading' }
    | { status: 'error'; error: unknown }
    | { status: 'ready'; story: Story; imageUrl: string }
  )
export type ReadyFeedItem = Extract<FeedItem, { status: 'ready' }>
export interface FeedRequest {
  manifest: Manifest
  preferences: Readonly<Preferences>
  date: string
  content: StoryClient
}

export function createStoriesState(now: () => Date = () => new Date()) {
  const items = shallowRef<FeedItem[]>([])
  let generation = 0
  let previousKey: string | undefined
  let client: StoryClient | undefined
  let pending: Promise<void> = Promise.resolve()

  function replace(language: string, value: FeedItem, version: number) {
    if (version !== generation) return
    items.value = items.value.map((item) => (item.language === language ? value : item))
  }
  async function fetchSelection(selection: Selection, content: StoryClient, version: number) {
    try {
      const story = await content.loadStory(selection.language, selection.date)
      const imageUrl = content.imageUrl(story.language, story.date, story.image)
      replace(selection.language, { ...selection, status: 'ready', story, imageUrl }, version)
    } catch (error) {
      replace(selection.language, { ...selection, status: 'error', error }, version)
    }
  }
  function selectionsFor({ manifest, preferences, date }: FeedRequest): Selection[] {
    const selections: Selection[] = []
    if (!isFutureDate(date, localDate(now()))) {
      for (const language of manifest.languages) {
        const level = preferences.languages[language.code]
        if (level && language.dates.includes(date)) {
          selections.push({ language: language.code, name: language.name, level, date })
        }
      }
    }
    selections.sort(
      (a, b) =>
        a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) ||
        a.language.localeCompare(b.language),
    )
    return selections
  }
  async function prepare(request: FeedRequest): Promise<ReadyFeedItem[]> {
    return Promise.all(
      selectionsFor(request).map(async (selection) => {
        const story = await request.content.loadStory(selection.language, selection.date)
        return {
          ...selection,
          status: 'ready' as const,
          story,
          imageUrl: request.content.imageUrl(story.language, story.date, story.image),
        }
      }),
    )
  }
  function publish(request: FeedRequest, ready: ReadyFeedItem[]) {
    ++generation
    previousKey = JSON.stringify([request.date, selectionsFor(request)])
    client = request.content
    items.value = ready
    pending = Promise.resolve()
  }
  function load(request: FeedRequest): Promise<void> {
    const { date, content } = request
    const selections = selectionsFor(request)
    const key = JSON.stringify([date, selections])
    if (client === content && key === previousKey) return pending
    previousKey = key
    client = content
    const version = ++generation
    items.value = selections.map((selection) => ({ ...selection, status: 'loading' }))
    pending = Promise.all(
      selections.map((selection) => fetchSelection(selection, content, version)),
    ).then(() => {})
    return pending
  }
  async function retry(language: string): Promise<void> {
    const item = items.value.find((item) => item.language === language)
    if (!item || item.status !== 'error' || !client) return
    const selection: Selection = {
      language: item.language,
      name: item.name,
      level: item.level,
      date: item.date,
    }
    const version = generation
    replace(language, { ...selection, status: 'loading' }, version)
    await fetchSelection(selection, client, version)
  }
  return {
    items: readonly(items),
    loading: computed(() => items.value.some((item) => item.status === 'loading')),
    empty: computed(() => items.value.length === 0),
    load,
    prepare,
    publish,
    retry,
  }
}

const shared = createStoriesState()
export function useStories() {
  return shared
}
