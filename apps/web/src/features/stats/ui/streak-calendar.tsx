import { parseISO } from 'date-fns/parseISO'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { SectionSurface } from '@/shared/ui'

import type { CalendarDay } from '../domain/streak-calendar'
import type { StreakModel } from '../screens/streak-model'

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)

export interface StreakCalendarProps {
  model: StreakModel
  onPrevious: () => void
  onNext: () => void
  onToday?: () => void
  onSelect: (day: string) => void
  onKey: (key: string) => string | null
  className?: string
}

function partNames(model: StreakModel): Map<string, string> {
  const names = new Map<string, string>()
  const counts = { a: 0, x: 0 }
  for (const day of model.weeks.flat()) {
    if (day === null) continue
    if (day.today) {
      names.set(day.day, 'today')
      continue
    }
    const kind = day.studied ? 'a' : 'x'
    names.set(day.day, nth(kind, counts[kind]))
    counts[kind] += 1
  }
  return names
}

function useDayLabel(): (day: CalendarDay) => string {
  const t = useT()
  const intl = useIntl()
  return (day) => {
    const date = intl.formatDate(parseISO(day.day), { day: 'numeric', month: 'numeric' })
    const base = t(day.studied ? (day.exam ? 'stats.calendar.dayExam' : 'stats.calendar.dayStudied') : 'stats.calendar.dayMissed', { date })
    return day.today ? t('stats.calendar.dayToday', { label: base }) : base
  }
}

export function StreakCalendar({ model, onPrevious, onNext, onToday, onSelect, onKey, className }: StreakCalendarProps) {
  const t = useT()
  const label = useDayLabel()
  const title = t('stats.calendar.monthTitle', { month: model.month.month + 1, year: model.month.year })
  const selected = model.detail.day
  const tabStop = model.weeks.flat().some((day) => day?.day === selected && !day.future) ? selected : model.weeks.flat().find((day) => day !== null)?.day
  const parts = partNames(model)
  const onGridKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = onKey(event.key)
    if (next === null) return
    event.preventDefault()
    event.currentTarget.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus()
  }
  return (
    <SectionSurface as="section" aria-label={title} data-part="panel" className={cn('flex flex-col gap-4 p-5 md:gap-5 md:p-6', className)}>
      <div data-part="panel/cl" className="flex items-center justify-between gap-2">
        <Button variant="outline" size="icon" aria-label={t('stats.calendar.previous')} disabled={!model.canPrevious} onClick={onPrevious} data-part="panel/cl/rbtn">
          <ChevronLeftIcon aria-hidden="true" data-part="panel/cl/rbtn/i" />
        </Button>
        <h2 aria-live="polite" data-part="panel/cl/h3" className="type-item text-foreground">
          {title}
        </h2>
        <Button variant="outline" size="icon" aria-label={t('stats.calendar.next')} disabled={!model.canNext} onClick={onNext} data-part="panel/cl/rbtn-2">
          <ChevronRightIcon aria-hidden="true" data-part="panel/cl/rbtn-2/i" />
        </Button>
      </div>
      <div role="grid" aria-label={title} data-part="panel/cal" className="flex flex-col gap-1.5" onKeyDown={onGridKey}>
        <div role="row" className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((weekday, column) => (
            <span key={weekday} role="columnheader" data-part={`panel/cal/${nth('span', column)}`} className="pb-1 text-center type-meta text-muted-foreground">
              {t('stats.calendar.weekday', { weekday: String(weekday) })}
            </span>
          ))}
        </div>
        {model.weeks.map((week, row) => (
          <div key={row} role="row" className="grid grid-cols-7 gap-1.5">
            {week.map((day, column) => {
              if (day === null) return <span key={`pad-${row}-${column}`} role="gridcell" />
              const part = `panel/cal/${parts.get(day.day)}`
              const isSelected = day.day === selected
              return (
                <span key={day.day} role="gridcell" aria-selected={isSelected} className="min-w-0">
                  <Button
                    variant="day"
                    className="w-full flex-col gap-0 px-0"
                    data-part={part}
                    data-day={day.day}
                    data-studied={day.studied ? '' : undefined}
                    data-selected={isSelected ? 'true' : undefined}
                    aria-label={label(day)}
                    aria-current={day.today ? 'date' : undefined}
                    disabled={day.future}
                    tabIndex={day.day === tabStop ? 0 : -1}
                    onClick={() => onSelect(day.day)}
                    onFocus={() => onSelect(day.day)}
                  >
                    {day.date}
                    {day.exam ? <span aria-hidden="true" className="size-1 rounded-full bg-link" /> : null}
                  </Button>
                </span>
              )
            })}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 type-meta text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-full border border-rail-fill/60 bg-accent" />
            <span>{t('stats.calendar.legendStudied')}</span>
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm bg-surface-raised ring-2 ring-inset ring-rail-fill" />
            <span>{t('stats.calendar.legendSelected')}</span>
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-full bg-link" />
            <span>{t('stats.calendar.legendExam')}</span>
          </li>
        </ul>
        {model.canNext && onToday !== undefined ? (
          <Button variant="outline" size="sm" onClick={onToday}>
            {t('stats.calendar.today')}
          </Button>
        ) : null}
      </div>
    </SectionSurface>
  )
}
