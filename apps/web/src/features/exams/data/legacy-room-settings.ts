import { browserDraftStorage } from '@/shared/lib/device-draft'

import { jsonObjectOf } from '../domain/stored-json'

export const LEGACY_EXAM_ROOM_SETTINGS_KEY = 'memox:exam-room-settings:v1'

export interface LegacyRoomSettings {
  strictAudio?: boolean
  autoAdvance?: boolean
}

export function takeLegacyRoomSettings(): LegacyRoomSettings | null {
  try {
    const storage = browserDraftStorage()
    const raw = storage?.getItem(LEGACY_EXAM_ROOM_SETTINGS_KEY) ?? null
    if (storage === null || raw === null) return null
    storage.removeItem(LEGACY_EXAM_ROOM_SETTINGS_KEY)
    const stored = jsonObjectOf(raw) ?? {}
    return {
      ...(typeof stored.strictMock === 'boolean' ? { strictAudio: stored.strictMock } : {}),
      ...(typeof stored.autoAdvance === 'boolean' ? { autoAdvance: stored.autoAdvance } : {}),
    }
  } catch {
    return null
  }
}
