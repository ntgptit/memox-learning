import { addDays } from 'date-fns/addDays'
import { format } from 'date-fns/format'
import { parseISO } from 'date-fns/parseISO'

export interface DayActivity {
  answers: number
  studyMs: number
  exam: boolean
}

export interface CalendarDay {
  day: string
  date: number
  studied: boolean
  exam: boolean
  today: boolean
  future: boolean
  joinsPrevious: boolean
  joinsNext: boolean
}

export type CalendarWeek = (CalendarDay | null)[]

export interface CalendarMonth {
  year: number
  month: number
}

export const isStudyDay = (activity: DayActivity | undefined): boolean => activity !== undefined && (activity.answers > 0 || activity.exam)

const keyOf = (date: Date) => format(date, 'yyyy-MM-dd')

export function monthOf(day: string): CalendarMonth {
  const date = parseISO(day)
  return { year: date.getFullYear(), month: date.getMonth() }
}

export function shiftMonth(month: CalendarMonth, step: number): CalendarMonth {
  const date = new Date(month.year, month.month + step, 1)
  return { year: date.getFullYear(), month: date.getMonth() }
}

export function compareMonths(a: CalendarMonth, b: CalendarMonth): number {
  return a.year === b.year ? a.month - b.month : a.year - b.year
}

export function monthWeeks(month: CalendarMonth, activity: ReadonlyMap<string, DayActivity>, today: string): CalendarWeek[] {
  const first = new Date(month.year, month.month, 1)
  const length = new Date(month.year, month.month + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const studied = (date: Date) => isStudyDay(activity.get(keyOf(date)))
  const cells: (CalendarDay | null)[] = Array.from({ length: lead }, () => null)
  for (let date = 1; date <= length; date += 1) {
    const value = new Date(month.year, month.month, date)
    const day = keyOf(value)
    const column = (lead + date - 1) % 7
    const isStudied = studied(value)
    cells.push({
      day,
      date,
      studied: isStudied,
      exam: activity.get(day)?.exam === true,
      today: day === today,
      future: day > today,
      joinsPrevious: isStudied && column > 0 && date > 1 && studied(addDays(value, -1)),
      joinsNext: isStudied && column < 6 && date < length && studied(addDays(value, 1)),
    })
  }
  while (cells.length % 7 !== 0) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7))
}

export function runAround(day: string, activity: ReadonlyMap<string, DayActivity>): { first: string; last: string; days: number } | null {
  if (!isStudyDay(activity.get(day))) return null
  const at = parseISO(day)
  let back = 0
  while (isStudyDay(activity.get(keyOf(addDays(at, -(back + 1)))))) back += 1
  let ahead = 0
  while (isStudyDay(activity.get(keyOf(addDays(at, ahead + 1))))) ahead += 1
  return { first: keyOf(addDays(at, -back)), last: keyOf(addDays(at, ahead)), days: back + ahead + 1 }
}

export function runsIn(month: CalendarMonth, activity: ReadonlyMap<string, DayActivity>): { first: string; last: string; days: number }[] {
  const length = new Date(month.year, month.month + 1, 0).getDate()
  const runs: { first: string; last: string; days: number }[] = []
  let open: { first: string; last: string; days: number } | null = null
  for (let date = 1; date <= length; date += 1) {
    const day = keyOf(new Date(month.year, month.month, date))
    if (!isStudyDay(activity.get(day))) {
      open = null
      continue
    }
    if (open === null) {
      open = { first: day, last: day, days: 1 }
      runs.push(open)
    } else {
      open.last = day
      open.days += 1
    }
  }
  return runs
}

export function studyDaysIn(month: CalendarMonth, activity: ReadonlyMap<string, DayActivity>): number {
  let count = 0
  for (const [day, value] of activity) {
    const at = monthOf(day)
    if (at.year === month.year && at.month === month.month && isStudyDay(value)) count += 1
  }
  return count
}
