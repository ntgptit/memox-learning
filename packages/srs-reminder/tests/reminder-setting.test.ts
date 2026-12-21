import { describe, expect, it } from 'vitest'

import { reminderSettingFrom } from '../src/index.ts'

describe('reminderSettingFrom reads the stored reminder.* preferences like the app', () => {
  it('uses the app defaults when nothing is stored: on, 08:00 to 21:00', () => {
    expect(reminderSettingFrom(null, null)).toEqual({ enabled: true, windows: [{ startMinute: 480, endMinute: 1260 }] })
  })

  it('reads a stored switch and windows', () => {
    expect(reminderSettingFrom(false, [{ start: '07:00', end: '09:30' }, { start: '22:00', end: '01:00' }])).toEqual({
      enabled: false,
      windows: [
        { startMinute: 420, endMinute: 570 },
        { startMinute: 1320, endMinute: 60 },
      ],
    })
  })

  it('falls back to the default window for a value the app would refuse', () => {
    for (const windows of [[], [{ start: '08:00', end: '08:00' }], [{ start: '8:00', end: '09:00' }], 'x', Array.from({ length: 5 }, () => ({ start: '01:00', end: '02:00' }))]) {
      expect(reminderSettingFrom('yes', windows)).toEqual({ enabled: true, windows: [{ startMinute: 480, endMinute: 1260 }] })
    }
  })
})
