import { z } from 'zod'

import { browserDraftStorage, readDeviceDraft, writeDeviceDraft, type DraftStorage } from '@/shared/lib/device-draft'

const PREFIX = 'studybloom.exam.writing-drafts.v1.'
const NEW_WRITING = 'new'

const storedDrafts = z.record(z.string(), z.string())

export const writingDraftKey = (promptId: string, submissionId: string | null): string => `${promptId}:${submissionId ?? NEW_WRITING}`

export function promptsWithNewDraft(drafts: Readonly<Record<string, unknown>>): string[] {
  const suffix = `:${NEW_WRITING}`
  return Object.keys(drafts).filter((key) => key.endsWith(suffix)).map((key) => key.slice(0, -suffix.length))
}

export function readWritingDrafts(userId: string | null, storage: DraftStorage | null = browserDraftStorage()): Record<string, string> {
  if (userId === null) return {}
  const text = readDeviceDraft(PREFIX + userId, storage)
  if (text === '') return {}
  try {
    const parsed = storedDrafts.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data : {}
  } catch {
    return {}
  }
}

function writeWritingDrafts(userId: string, drafts: Readonly<Record<string, string>>, storage: DraftStorage | null): void {
  writeDeviceDraft(PREFIX + userId, Object.keys(drafts).length === 0 ? '' : JSON.stringify(drafts), storage)
}

export function keepWritingDraft(userId: string | null, key: string, text: string, storage: DraftStorage | null = browserDraftStorage()): void {
  if (userId === null) return
  writeWritingDrafts(userId, { ...readWritingDrafts(userId, storage), [key]: text }, storage)
}

export function settleWritingDraft(userId: string | null, key: string, savedKey: string, savedText: string, storage: DraftStorage | null = browserDraftStorage()): void {
  if (userId === null) return
  const { [key]: kept, ...others } = readWritingDrafts(userId, storage)
  if (kept === undefined) return
  writeWritingDrafts(userId, kept === savedText ? others : { ...others, [savedKey]: kept }, storage)
}
