import { TZDate } from '@date-fns/tz'

export interface ZonedDate {
  year: number
  monthIndex: number
  day: number
}

export function assertTimeZone(timeZone: string): void {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
  } catch {
    throw new RangeError(`Invalid time zone: ${timeZone}`)
  }
}

export function zonedMinuteOfDay(instant: number, timeZone: string): number {
  const wall = new TZDate(instant, timeZone)
  return wall.getHours() * 60 + wall.getMinutes() + (wall.getSeconds() * 1000 + wall.getMilliseconds()) / 60_000
}

export function zonedDate(instant: number, timeZone: string): ZonedDate {
  const wall = new TZDate(instant, timeZone)
  return { year: wall.getFullYear(), monthIndex: wall.getMonth(), day: wall.getDate() }
}

export function zonedLocalToInstant(date: ZonedDate, hours: number, minutes: number, timeZone: string): number {
  return new TZDate(date.year, date.monthIndex, date.day, hours, minutes, timeZone).getTime()
}
