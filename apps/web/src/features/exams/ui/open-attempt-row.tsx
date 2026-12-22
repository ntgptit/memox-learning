import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, MiniSheet } from '@/shared/ui'

import { partOf } from './use-part-names'
import { openAttemptLines, type OpenAttemptItem } from './use-exam-text'

export type { OpenAttemptItem }

export function OpenAttemptRowContent({
  item,
  part,
  primary = false,
  className,
}: {
  item: OpenAttemptItem
  part?: string
  primary?: boolean
  className?: string
}) {
  const t = useT()
  const lines = openAttemptLines(t, item)
  return (
    <div data-part={part} className={cn('flex min-w-0 items-start gap-3.5 py-3.5 sm:items-center sm:gap-4', className)}>
      <span data-part={partOf(part, 'rlead')} className="shrink-0">
        <MiniSheet />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div data-part={partOf(part, 'rb')} className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span data-part={partOf(part, 'rb/tt')} data-free-name="" className="max-w-full truncate type-item text-foreground">{item.title}</span>
            <Badge variant="accent">{t('exam.hub.badgeRunning')}</Badge>
          </div>
          <span data-part={partOf(part, 'rb/st')} className="type-meta text-muted-foreground">
            {glueLastWord(`${lines.progress}. ${lines.time}`)}
          </span>
          <Progress value={clampPercent(lines.percent)} size="sm" aria-label={lines.progress} className="mt-1.5 max-w-56" />
        </div>
        <AppLink
          to="/exams/attempts/$attemptId"
          params={{ attemptId: item.attemptId }}
          aria-label={t('exam.hub.resumeOther', { title: item.title })}
          data-part={partOf(part, 'end/btn')}
          className={buttonVariants({ variant: primary ? 'default' : 'secondary', size: 'sm', className: 'shrink-0 self-start sm:self-center' })}
        >
          {t('exam.attempt.resume')}
        </AppLink>
      </div>
    </div>
  )
}
