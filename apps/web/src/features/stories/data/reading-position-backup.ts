import { browserDraftStorage, readDeviceDraft, writeDeviceDraft, type DraftStorage } from '@/shared/lib/device-draft'

import { parseReadChapterIds, resetChapter, type ReadingPosition } from '../domain/reading-position'

const PREFIX = 'studybloom.story.reading-position.'

const keyOf = (userId: string, storyId: string) => `${PREFIX}${userId}.${storyId}`

const isText = (value: unknown): value is string => typeof value === 'string'

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0

function toPosition(value: unknown): ReadingPosition | null {
  if (typeof value !== 'object' || value === null) return null
  const row = value as Record<string, unknown>
  if (!isText(row.chapterId) || !isText(row.readAt) || !isCount(row.charOffset) || !isCount(row.ratio)) return null
  return {
    chapterId: row.chapterId,
    paragraphId: isText(row.paragraphId) ? row.paragraphId : null,
    charOffset: row.charOffset,
    paragraphPosition: isCount(row.paragraphPosition) ? row.paragraphPosition : null,
    ratio: Math.min(row.ratio, 1),
    readChapterIds: parseReadChapterIds(row.readChapterIds),
    readAt: row.readAt,
  }
}

export function readPositionBackup(userId: string, storyId: string, storage: DraftStorage | null = browserDraftStorage()): ReadingPosition | null {
  const text = readDeviceDraft(keyOf(userId, storyId), storage)
  if (text === '') return null
  try {
    return toPosition(JSON.parse(text) as unknown)
  } catch {
    return null
  }
}

export function writePositionBackup(userId: string, storyId: string, position: ReadingPosition | null, storage: DraftStorage | null = browserDraftStorage()): void {
  writeDeviceDraft(keyOf(userId, storyId), position === null ? '' : JSON.stringify(position), storage)
}

export function resetChapterInBackup(userId: string, storyId: string, chapterId: string, at: string, storage: DraftStorage | null = browserDraftStorage()): void {
  const kept = readPositionBackup(userId, storyId, storage)
  if (kept !== null) writePositionBackup(userId, storyId, resetChapter(kept, chapterId, at), storage)
}
