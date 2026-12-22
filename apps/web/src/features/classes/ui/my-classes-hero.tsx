import { KeyRoundIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'

export interface MyClassesHeroProps {
  loading: boolean
  loaded: boolean
  empty: boolean
  joinFilled: boolean
  classCount: number
  todoCount: number
  onJoin: () => void
}

const PILL = 'inline-flex items-center rounded-full border border-border bg-card px-3 py-1 type-label text-muted-foreground tabular-nums'

export function MyClassesHero({ loading, loaded, empty, joinFilled, classCount, todoCount, onJoin }: MyClassesHeroProps) {
  const t = useT()
  return (
    <header
      data-part="ph"
      className={cn(
        'flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-8',
        loaded ? 'px-4 pt-5 pb-10 md:px-10 md:pt-8 md:pb-14' : 'px-4 py-5 md:px-10 md:py-8',
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2 md:gap-3">
        <h1 data-part="ph/h1" className="text-balance type-display text-foreground max-md:sr-only">
          {t('class.myClasses.title')}
        </h1>
        <p data-part="ph/lead" className="text-pretty type-lead text-muted-foreground">
          {glueLastWord(t('class.myClasses.lead'))}
        </p>
        {loading ? (
          <div aria-hidden="true" className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-7 w-28" />
          </div>
        ) : loaded ? (
          <div data-part="ph/meta" className="flex flex-wrap items-center gap-2">
            <span className={PILL}>{t('class.myClasses.classCount', { count: classCount })}</span>
            <span className={PILL}>{t('class.myClasses.todoCount', { count: todoCount })}</span>
          </div>
        ) : null}
      </div>
      {loading ? (
        <Skeleton aria-hidden="true" className="h-11 w-40 shrink-0 self-start md:self-auto" />
      ) : empty ? null : (
        <Button data-part="ph/btn" variant={joinFilled ? 'default' : 'outline'} size={joinFilled ? 'lg' : 'default'} className="self-start md:self-auto" onClick={onJoin}>
          <KeyRoundIcon data-icon="inline-start" aria-hidden="true" />
          {t('class.join.open')}
        </Button>
      )}
    </header>
  )
}
