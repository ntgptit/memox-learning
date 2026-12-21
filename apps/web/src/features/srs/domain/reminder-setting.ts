import {
  clockTimeMinutes,
  DEFAULT_REMINDER_WINDOW_SETTING,
  isReminderWindowSetting,
  REMINDER_MAX_WINDOWS,
  type ReminderWindowSetting,
} from '@memox/srs-reminder'

export {
  clockTimeMinutes,
  DEFAULT_REMINDER_WINDOW_SETTING,
  DEFAULT_REMINDER_WINDOWS_SETTING,
  isReminderWindowSetting,
  isReminderWindowsSetting,
  reminderWindowFrom,
  reminderWindowsFrom,
  type ReminderWindowSetting,
} from '@memox/srs-reminder'

export function minutesClockTime(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 24 * 60) throw new RangeError(`Invalid minute of the day: ${minutes}`)
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export const REMINDER_TIME_STEP_MINUTES = 30

export function reminderTimeOptions(current?: string): string[] {
  const options = Array.from({ length: (24 * 60) / REMINDER_TIME_STEP_MINUTES }, (_, index) => minutesClockTime(index * REMINDER_TIME_STEP_MINUTES))
  if (current !== undefined && clockTimeMinutes(current) !== null && !options.includes(current)) options.push(current)
  return options.sort()
}

const NEW_WINDOW_GAP_MINUTES = 4 * 60
const NEW_WINDOW_LENGTH_MINUTES = 60

export function addReminderWindow(windows: readonly ReminderWindowSetting[]): ReminderWindowSetting[] {
  if (windows.length >= REMINDER_MAX_WINDOWS) return [...windows]
  const last = windows.at(-1) ?? DEFAULT_REMINDER_WINDOW_SETTING
  const day = 24 * 60
  const start = ((clockTimeMinutes(last.end) ?? 0) + NEW_WINDOW_GAP_MINUTES) % day
  return [...windows, { start: minutesClockTime(start), end: minutesClockTime((start + NEW_WINDOW_LENGTH_MINUTES) % day) }]
}

export function removeReminderWindow(windows: readonly ReminderWindowSetting[], index: number): ReminderWindowSetting[] {
  if (windows.length <= 1) return [...windows]
  return windows.filter((_, position) => position !== index)
}

export function changeReminderWindow(
  windows: readonly ReminderWindowSetting[],
  index: number,
  edge: 'start' | 'end',
  time: string,
): ReminderWindowSetting[] | null {
  const window = windows[index]
  if (window === undefined || clockTimeMinutes(time) === null) return null
  const next = { ...window, [edge]: time }
  if (!isReminderWindowSetting(next)) return null
  return windows.map((current, position) => (position === index ? next : current))
}
