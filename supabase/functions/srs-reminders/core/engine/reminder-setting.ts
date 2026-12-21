import { DEFAULT_REMINDER_WINDOW, REMINDER_MAX_WINDOWS, type ReminderWindow } from './reminder-plan.ts'

export interface ReminderWindowSetting {
  start: string
  end: string
}

export interface ReminderSetting {
  enabled: boolean
  windows: ReminderWindow[]
}

export const DEFAULT_REMINDER_WINDOW_SETTING: ReminderWindowSetting = { start: '08:00', end: '21:00' }
export const DEFAULT_REMINDER_WINDOWS_SETTING: readonly ReminderWindowSetting[] = [DEFAULT_REMINDER_WINDOW_SETTING]

const CLOCK_TIME = /^([01]\d|2[0-3]):([0-5]\d)$/

export function clockTimeMinutes(value: string): number | null {
  const match = CLOCK_TIME.exec(value)
  if (match === null) return null
  return Number(match[1]) * 60 + Number(match[2])
}

export function isReminderWindowSetting(value: unknown): value is ReminderWindowSetting {
  if (typeof value !== 'object' || value === null) return false
  const { start, end } = value as Record<string, unknown>
  if (typeof start !== 'string' || typeof end !== 'string') return false
  const startMinute = clockTimeMinutes(start)
  const endMinute = clockTimeMinutes(end)
  return startMinute !== null && endMinute !== null && startMinute !== endMinute
}

export function reminderWindowFrom(setting: ReminderWindowSetting): ReminderWindow {
  const startMinute = clockTimeMinutes(setting.start)
  const endMinute = clockTimeMinutes(setting.end)
  if (startMinute === null || endMinute === null) throw new RangeError(`Invalid reminder window: ${setting.start}-${setting.end}`)
  return { startMinute, endMinute }
}

export function isReminderWindowsSetting(value: unknown): value is ReminderWindowSetting[] {
  return Array.isArray(value) && value.length >= 1 && value.length <= REMINDER_MAX_WINDOWS && value.every(isReminderWindowSetting)
}

export function reminderWindowsFrom(settings: readonly ReminderWindowSetting[]): ReminderWindow[] {
  return settings.map(reminderWindowFrom)
}

export function reminderSettingFrom(enabled: unknown, windows: unknown): ReminderSetting {
  return {
    enabled: typeof enabled === 'boolean' ? enabled : true,
    windows: isReminderWindowsSetting(windows) ? reminderWindowsFrom(windows) : [{ ...DEFAULT_REMINDER_WINDOW }],
  }
}
