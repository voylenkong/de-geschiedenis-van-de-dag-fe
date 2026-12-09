import { vi } from 'vitest'
import type { StoryClient } from '@/services/content'
import type { Level } from '@/types/contracts'
import { LEVELS } from '@/types/contracts'
import { story } from './fixtures'

export function selectedStory(language = 'en', date = '2026-12-07') {
  const value = story()
  value.language = language
  value.date = date
  for (const level of LEVELS) value.levels[level].title = language + ' story ' + level
  return value
}
export function storyClient() {
  return {
    loadStory: vi
      .fn<StoryClient['loadStory']>()
      .mockImplementation(async (language, date) => selectedStory(language, date)),
    imageUrl: vi
      .fn<StoryClient['imageUrl']>()
      .mockImplementation(
        (language, date, image) =>
          'https://example.com/content/stories/' + language + '/' + date + '/' + image,
      ),
  }
}
export function selectedPreferences(languages: Record<string, Level> = { en: 'A0', nl: 'B2' }) {
  return { schemaVersion: 1 as const, languages, fontSize: 'medium' as const }
}
