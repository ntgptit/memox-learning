import { describe, expect, it } from 'vitest'

import {
  addReminderWindow,
  changeReminderWindow,
  clockTimeMinutes,
  DEFAULT_REMINDER_WINDOW_SETTING,
  DEFAULT_REMINDER_WINDOWS_SETTING,
  isReminderWindowSetting,
  isReminderWindowsSetting,
  minutesClockTime,
  reminderTimeOptions,
  reminderWindowFrom,
  reminderWindowsFrom,
  removeReminderWindow,
} from './reminder-setting'

describe('reminder window setting', () => {
  it('defaults to 08:00-21:00', () => {
    expect(DEFAULT_REMINDER_WINDOW_SETTING).toEqual({ start: '08:00', end: '21:00' })
    expect(reminderWindowFrom(DEFAULT_REMINDER_WINDOW_SETTING)).toEqual({ startMinute: 480, endMinute: 1260 })
  })

  it('accepts a window across midnight', () => {
    expect(isReminderWindowSetting({ start: '22:00', end: '02:00' })).toBe(true)
    expect(reminderWindowFrom({ start: '22:00', end: '02:00' })).toEqual({ startMinute: 1320, endMinute: 120 })
  })

  it('refuses equal start and end, invalid times and other shapes', () => {
    for (const value of [{ start: '08:00', end: '08:00' }, { start: '24:00', end: '08:00' }, { start: '8:00', end: '21:00' }, { start: '08:60', end: '21:00' }, { start: 480, end: 1260 }, null, 'x']) {
      expect(isReminderWindowSetting(value)).toBe(false)
    }
  })

  it('converts between HH:mm and minutes of the day', () => {
    expect(clockTimeMinutes('00:00')).toBe(0)
    expect(clockTimeMinutes('23:59')).toBe(1439)
    expect(clockTimeMinutes('7:05')).toBeNull()
    expect(minutesClockTime(65)).toBe('01:05')
    expect(() => minutesClockTime(1440)).toThrow(RangeError)
  })
})

describe('reminder windows setting', () => {
  it('defaults to one 08:00-21:00 window and accepts 1 to 4 valid windows', () => {
    expect(DEFAULT_REMINDER_WINDOWS_SETTING).toEqual([{ start: '08:00', end: '21:00' }])
    const window = { start: '07:00', end: '08:00' }
    expect(isReminderWindowsSetting([window])).toBe(true)
    expect(isReminderWindowsSetting([window, window, window, window])).toBe(true)
    expect(isReminderWindowsSetting([])).toBe(false)
    expect(isReminderWindowsSetting([window, window, window, window, window])).toBe(false)
    expect(isReminderWindowsSetting([window, { start: '09:00', end: '09:00' }])).toBe(false)
    expect(isReminderWindowsSetting(window)).toBe(false)
    expect(reminderWindowsFrom([window, { start: '22:00', end: '02:00' }])).toEqual([{ startMinute: 420, endMinute: 480 }, { startMinute: 1320, endMinute: 120 }])
  })
})

describe('editing reminder windows', () => {
  const one = [{ start: '08:00', end: '21:00' }]

  it('offers every half hour, plus a stored time off the grid', () => {
    const options = reminderTimeOptions()
    expect(options).toHaveLength(48)
    expect(options.slice(0, 3)).toEqual(['00:00', '00:30', '01:00'])
    expect(reminderTimeOptions('07:15')).toContain('07:15')
    expect(reminderTimeOptions('07:15')).toHaveLength(49)
  })

  it('adds a one-hour window 4 hours after the last, across midnight, and stops at four', () => {
    expect(addReminderWindow([{ start: '07:00', end: '08:00' }])).toEqual([{ start: '07:00', end: '08:00' }, { start: '12:00', end: '13:00' }])
    expect(addReminderWindow(one)).toEqual([...one, { start: '01:00', end: '02:00' }])
    expect(addReminderWindow([{ start: '18:00', end: '19:30' }])).toEqual([{ start: '18:00', end: '19:30' }, { start: '23:30', end: '00:30' }])
    const four = [...one, ...one, ...one, ...one]
    expect(addReminderWindow(four)).toEqual(four)
  })

  it('removes a window but never the last one', () => {
    expect(removeReminderWindow([...one, { start: '21:00', end: '22:00' }], 0)).toEqual([{ start: '21:00', end: '22:00' }])
    expect(removeReminderWindow(one, 0)).toEqual(one)
  })

  it('changes an edge, refusing a start equal to the end', () => {
    expect(changeReminderWindow(one, 0, 'end', '22:30')).toEqual([{ start: '08:00', end: '22:30' }])
    expect(changeReminderWindow(one, 0, 'start', '21:00')).toBeNull()
    expect(changeReminderWindow(one, 0, 'start', '22:00')).toEqual([{ start: '22:00', end: '21:00' }])
    expect(changeReminderWindow(one, 3, 'start', '09:00')).toBeNull()
  })
})
