import { addDays } from 'date-fns/addDays'
import { format } from 'date-fns/format'
import { parseISO } from 'date-fns/parseISO'
import { startOfISOWeek } from 'date-fns/startOfISOWeek'

export interface StreakWeekDay {
  day: string
  studied: boolean
  today: boolean
}

export interface StudyStreak {
  current: number
  longest: number
  longestRange: { from: string; to: string } | null
  studiedToday: boolean
  week: StreakWeekDay[]
}

const dayAfter = (day: string) => format(addDays(parseISO(day), 1), 'yyyy-MM-dd')
const dayBefore = (day: string) => format(addDays(parseISO(day), -1), 'yyyy-MM-dd')

export function studyStreakOf(answeredDays: readonly string[], today: string): StudyStreak {
  const studied = new Set(answeredDays)
  let current = 0
  for (let day = studied.has(today) ? today : dayBefore(today); studied.has(day); day = dayBefore(day)) current += 1

  let longest = 0
  let longestRange: StudyStreak['longestRange'] = null
  let run = 0
  let runStart = ''
  let previous: string | null = null
  for (const day of [...studied].sort()) {
    const continues = previous !== null && dayAfter(previous) === day
    run = continues ? run + 1 : 1
    if (!continues) runStart = day
    if (run >= longest) {
      longest = run
      longestRange = { from: runStart, to: day }
    }
    previous = day
  }

  const monday = startOfISOWeek(parseISO(today))
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = format(addDays(monday, index), 'yyyy-MM-dd')
    return { day, studied: studied.has(day), today: day === today }
  })
  return { current, longest, longestRange, studiedToday: studied.has(today), week }
}
