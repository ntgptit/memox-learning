import { useMemo, useState } from 'react'

import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { studyDayKey } from '@/shared/lib/dates'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { readStreakCalendar, STUDY_STREAK_TABLES } from '../data/study-streak'
import { compareMonths, monthOf, shiftMonth, type CalendarMonth } from '../domain/streak-calendar'
import type { StreakViewProps } from '../ui/streak-view'
import { moveDay, streakModel } from './streak-model'

const readCalendar = (database: SqlDatabase) => readStreakCalendar(database, new Date())

function openingDay(month: CalendarMonth, today: string): string {
  return compareMonths(month, monthOf(today)) === 0 ? today : studyDayKey(new Date(month.year, month.month, 1))
}

export function useStreakPage(): StreakViewProps {
  const database = useLocalDatabase()
  const [today] = useState(() => studyDayKey(new Date()))
  const [month, setMonth] = useState<CalendarMonth>(() => monthOf(today))
  const [selected, setSelected] = useState(today)
  const read = useLiveRead(database, readCalendar, STUDY_STREAK_TABLES)
  const model = useMemo(() => (read.status === 'ready' ? streakModel(read.data, month, selected, today) : null), [read, month, selected, today])
  const goTo = (step: number) => {
    const next = shiftMonth(month, step)
    setMonth(next)
    setSelected(openingDay(next, today))
  }
  const onToday = () => {
    setMonth(monthOf(today))
    setSelected(today)
  }
  return {
    status: read.status === 'error' ? 'error' : model === null ? 'loading' : 'ready',
    model,
    onPrevious: () => goTo(-1),
    onNext: () => goTo(1),
    onToday,
    onSelect: setSelected,
    onKey: (key) => moveDay(selected, key, month, today),
  }
}
