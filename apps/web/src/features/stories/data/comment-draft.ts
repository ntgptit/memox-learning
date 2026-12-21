import { browserDraftStorage, readDeviceDraft, writeDeviceDraft, type DraftStorage } from '@/shared/lib/device-draft'

const PREFIX = 'studybloom.story.comment-draft.'

function keyOf(userId: string, thread: string): string {
  return `${PREFIX}${userId}.${thread}`
}

export function readCommentDraft(userId: string, thread: string, storage: DraftStorage | null = browserDraftStorage()): string {
  return readDeviceDraft(keyOf(userId, thread), storage)
}

export function writeCommentDraft(userId: string, thread: string, text: string, storage: DraftStorage | null = browserDraftStorage()): void {
  writeDeviceDraft(keyOf(userId, thread), text, storage)
}
