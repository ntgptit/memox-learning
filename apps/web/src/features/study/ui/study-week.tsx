import type { StreakWeekDay } from '@/features/stats'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { StreakDay } from '@/shared/ui'

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const

export interface StudyWeekProps {
  week: readonly StreakWeekDay[]
  part: string
  justStudied?: boolean
}

export function StudyWeek({ week, part, justStudied = false }: StudyWeekProps) {
  const t = useT()
  return (
    <ol aria-label={t('today.week.label')} data-part={part} className={cn('grid grid-cols-7 gap-1', justStudied && 'w-full max-w-80 md:pt-4')}>
      {week.map((day, index) => {
        const short = t('home.streak.day', { weekday: WEEKDAYS[index] ?? 7 })
        const said = t(day.studied ? 'today.week.day' : 'today.week.missed', { day: short })
        return (
          <li key={day.day} className={cn('flex flex-col items-center', justStudied ? 'gap-1 md:gap-2' : 'gap-2')}>
            <span
              data-part={index === 0 ? `${part}/i` : `${part}/i-${index + 1}`}
              className={cn(
                'grid place-items-center rounded-full',
                justStudied ? 'size-6 md:size-8' : 'size-8',
                day.studied ? null : 'bg-rail',
                day.today && !day.studied ? 'ring-2 ring-rail-fill' : null,
                justStudied && day.today && 'motion-safe:animate-pop',
              )}
            >
              {day.studied ? <StreakDay className="size-full" /> : null}
            </span>
            <span aria-hidden="true" className="type-meta text-muted-foreground">
              {short}
            </span>
            <span className="sr-only type-meta">{day.today ? t('today.week.today', { label: said }) : said}</span>
          </li>
        )
      })}
    </ol>
  )
}
