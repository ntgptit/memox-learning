import { browserDraftStorage, readDeviceDraft, writeDeviceDraft, type DraftStorage } from '@/shared/lib/device-draft'

const PREFIX = 'studybloom.support.draft.'

export function readDraft(userId: string, storage: DraftStorage | null = browserDraftStorage()): string {
  return readDeviceDraft(PREFIX + userId, storage)
}

export function writeDraft(userId: string, text: string, storage: DraftStorage | null = browserDraftStorage()): void {
  writeDeviceDraft(PREFIX + userId, text, storage)
}

export function clearDraft(userId: string, storage: DraftStorage | null = browserDraftStorage()): void {
  writeDraft(userId, '', storage)
}
