import { KeyRoundIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

export interface MyClassesHeroProps {
  loaded: boolean
  empty: boolean
  joinFilled: boolean
  classCount: number
  todoCount: number
  onJoin: () => void
  tray?: ReactNode
}

const STAGE = 'dark scheme-stage overflow-x-clip bg-stage bg-stage-class rounded-b-4xl text-foreground shadow-paper-lift md:rounded-4xl'
const PILL = 'inline-flex items-center rounded-full border border-border bg-card px-3 py-1 type-label text-muted-foreground tabular-nums'

export function MyClassesHero({ loaded, empty, joinFilled, classCount, todoCount, onJoin, tray = null }: MyClassesHeroProps) {
  const t = useT()
  return (
    <div className="mx-auto w-full max-w-312 md:px-6 md:pt-4">
      <div data-part="band" className={STAGE}>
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
            <p data-part="ph/lead" className="type-lead text-muted-foreground">
              {t('class.myClasses.lead')}
            </p>
            {loaded ? (
              <div data-part="ph/meta" className="flex flex-wrap items-center gap-2">
                <span className={PILL}>{t('class.myClasses.classCount', { count: classCount })}</span>
                <span className={PILL}>{t('class.myClasses.todoCount', { count: todoCount })}</span>
              </div>
            ) : null}
          </div>
          {empty ? null : (
            <Button data-part="ph/btn" variant={joinFilled ? 'default' : 'outline'} size={joinFilled ? 'lg' : 'default'} className="self-start md:self-auto" onClick={onJoin}>
              <KeyRoundIcon data-icon="inline-start" aria-hidden="true" />
              {t('class.join.open')}
            </Button>
          )}
        </header>
      </div>
      {tray === null ? null : <div className="relative mx-4 -mt-6 md:mx-10 md:-mt-10">{tray}</div>}
    </div>
  )
}
