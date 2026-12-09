import type { AppConfig, Story, NetworkPolicy } from '@/types/contracts'
import {
  parseConfig,
  parseDate,
  parseImageName,
  parseLanguageCode,
  parseManifest,
  parseStory,
  ValidationError,
} from '@/utils/validation'
import { BOOTSTRAP_POLICY, createHttpClient } from './http'

export function resourceUrls(baseUrl: unknown) {
  if (typeof baseUrl !== 'string' || !baseUrl.trim()) {
    throw new ValidationError('VITE_CONTENT_BASE_URL', 'content URL is required')
  }
  let base: URL
  try {
    base = new URL(baseUrl)
  } catch {
    throw new ValidationError('VITE_CONTENT_BASE_URL', 'expected absolute HTTP/HTTPS URL')
  }
  if (
    !['http:', 'https:'].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  ) {
    throw new ValidationError(
      'VITE_CONTENT_BASE_URL',
      'expected public HTTP/HTTPS base URL without query or fragment',
    )
  }
  if (!base.pathname.endsWith('/')) base.pathname += '/'
  const url = (path: string) => new URL(path, base).href
  const storyDirectory = (language: string, date: string) =>
    'stories/' + parseLanguageCode(language) + '/' + parseDate(date) + '/'
  return {
    config: url('config/app.json'),
    manifest: url('manifest.json'),
    story: (language: string, date: string) => url(storyDirectory(language, date) + 'story.json'),
    image: (language: string, date: string, filename: string) =>
      url(storyDirectory(language, date) + parseImageName(filename)),
  }
}

export function createContentService(
  baseUrl: unknown,
  http = createHttpClient(),
  initialPolicy: Readonly<NetworkPolicy> = BOOTSTRAP_POLICY,
) {
  const urls = resourceUrls(baseUrl)
  let configuration: AppConfig | undefined
  const stories = new Map<string, Promise<Story>>()
  function policy() {
    if (!configuration) throw new Error('Configuration must be loaded first')
    return configuration.network
  }
  return {
    async loadConfig() {
      const result = await http.json(
        urls.config,
        parseConfig,
        configuration?.network ?? initialPolicy,
      )
      configuration = result
      return result
    },
    loadManifest() {
      return http.json(urls.manifest, parseManifest, policy())
    },
    loadStory(language: string, date: string): Promise<Story> {
      const url = urls.story(language, date)
      const network = policy()
      const cached = stories.get(url)
      if (cached) return cached
      const request = http.json(url, (value) => parseStory(value, { language, date }), network)
      stories.set(url, request)
      void request.catch(() => {
        if (stories.get(url) === request) stories.delete(url)
      })
      return request
    },
    imageUrl: urls.image,
    clearStoryCache() {
      stories.clear()
    },
  }
}

export type ContentService = ReturnType<typeof createContentService>
export type StoryClient = Pick<ContentService, 'loadStory' | 'imageUrl'>
