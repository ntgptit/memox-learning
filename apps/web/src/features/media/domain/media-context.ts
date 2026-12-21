export const MEDIA_MODULES = ['exams', 'stories', 'ebooks', 'curated', 'shared'] as const
export type MediaModule = (typeof MEDIA_MODULES)[number]

export const MEDIA_MODULE_FILTERS = ['unclassified', ...MEDIA_MODULES] as const
export type MediaModuleFilter = (typeof MEDIA_MODULE_FILTERS)[number]

export const MEDIA_ENTITY_TYPES = ['exam', 'story', 'story_chapter', 'ebook', 'ebook_chapter', 'curated_deck'] as const
export type MediaEntityType = (typeof MEDIA_ENTITY_TYPES)[number]

export const MEDIA_USAGE_FILTERS = ['unused', 'in_draft', 'in_use'] as const
export type MediaUsageFilter = (typeof MEDIA_USAGE_FILTERS)[number]

export interface MediaUploadContext {
  module: MediaModule
  entityType?: MediaEntityType
  entityId?: string
}

export interface MediaContextEntity {
  module: MediaModule
  entityType: MediaEntityType
  entityId: string
  label: string
  sublabel: string | null
  mediaCount: number
}

export const MEDIA_USAGE_ROLES = ['exam_audio', 'exam_version', 'group_media', 'question_media', 'option_media', 'story_cover', 'story_paragraph'] as const
export type MediaUsageRole = (typeof MEDIA_USAGE_ROLES)[number]

export function isKnownMediaUsageRole(value: string): value is MediaUsageRole {
  return (MEDIA_USAGE_ROLES as readonly string[]).includes(value)
}

export interface MediaAssetUsage {
  module: MediaModule
  entityType: MediaEntityType | 'question_group'
  entityId: string
  entityLabel: string
  role: string
  usageState: 'draft' | 'published' | 'historical'
}

const ENTITY_TO_MODULE: Record<MediaEntityType, MediaModule> = {
  exam: 'exams',
  story: 'stories',
  story_chapter: 'stories',
  ebook: 'ebooks',
  ebook_chapter: 'ebooks',
  curated_deck: 'curated',
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function entityBelongsToModule(entityType: MediaEntityType, module: MediaModule): boolean {
  return ENTITY_TO_MODULE[entityType] === module
}

export function encodeEntityFilter(entityType: MediaEntityType, entityId: string): string {
  return `${entityType}:${entityId}`
}

export function parseEntityFilter(raw: string | undefined): { entityType: MediaEntityType; entityId: string } | null {
  if (raw === undefined || raw === '') return null
  const sep = raw.indexOf(':')
  if (sep <= 0) return null
  const entityType = raw.slice(0, sep)
  const entityId = raw.slice(sep + 1)
  if (!(MEDIA_ENTITY_TYPES as readonly string[]).includes(entityType) || !UUID.test(entityId)) return null
  return { entityType: entityType as MediaEntityType, entityId: entityId.toLowerCase() }
}

export function isValidEntityFilter(raw: string): boolean {
  return parseEntityFilter(raw) !== null
}

export const NONE_CONTEXT_VALUE = '__none__'

export function buildMediaContext(moduleValue: string, entityValue: string): MediaUploadContext | null {
  if (moduleValue === NONE_CONTEXT_VALUE) return null
  const module = moduleValue as MediaModule
  const parsed = entityValue === NONE_CONTEXT_VALUE ? null : parseEntityFilter(entityValue)
  return parsed === null ? { module } : { module, entityType: parsed.entityType, entityId: parsed.entityId }
}

export function initialEntityValue(context: MediaUploadContext | null): string {
  return context?.entityType !== undefined && context.entityId !== undefined ? encodeEntityFilter(context.entityType, context.entityId) : NONE_CONTEXT_VALUE
}

export const MAX_UPLOAD_CONCURRENCY = 4

export async function runBoundedQueue<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results = new Array<PromiseSettledResult<R>>(items.length)
  const limit = Math.max(1, Math.min(concurrency, items.length))
  let cursor = 0
  const next = async () => {
    while (cursor < items.length) {
      const index = cursor++
      try {
        const value = await worker(items[index] as T, index)
        results[index] = { status: 'fulfilled', value }
      } catch (reason) {
        results[index] = { status: 'rejected', reason }
      }
    }
  }
  await Promise.all(Array.from({ length: limit }, () => next()))
  return results
}
