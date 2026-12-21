// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { LEGACY_EXAM_ROOM_SETTINGS_KEY, takeLegacyRoomSettings } from './legacy-room-settings'

describe('takeLegacyRoomSettings', () => {
  afterEach(() => localStorage.clear())

  it('has nothing to move when the device never kept room settings', () => {
    expect(takeLegacyRoomSettings()).toBeNull()
  })

  it('reads the room settings of the device once and forgets them', () => {
    localStorage.setItem(LEGACY_EXAM_ROOM_SETTINGS_KEY, JSON.stringify({ strictMock: true, autoAdvance: false }))
    expect(takeLegacyRoomSettings()).toEqual({ strictAudio: true, autoAdvance: false })
    expect(localStorage.getItem(LEGACY_EXAM_ROOM_SETTINGS_KEY)).toBeNull()
    expect(takeLegacyRoomSettings()).toBeNull()
  })

  it('keeps only values of the right type and forgets a broken entry', () => {
    localStorage.setItem(LEGACY_EXAM_ROOM_SETTINGS_KEY, JSON.stringify({ strictMock: 'yes', autoAdvance: true }))
    expect(takeLegacyRoomSettings()).toEqual({ autoAdvance: true })
    localStorage.setItem(LEGACY_EXAM_ROOM_SETTINGS_KEY, '{broken')
    expect(takeLegacyRoomSettings()).toEqual({})
    expect(localStorage.getItem(LEGACY_EXAM_ROOM_SETTINGS_KEY)).toBeNull()
  })
})
