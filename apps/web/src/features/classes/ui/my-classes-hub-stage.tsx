import { useIntl } from 'react-intl'

import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, LogoMonogram } from '@/shared/ui'

import { AssignmentDateLeaf, AssignmentDueChip } from './assignment-due'
import type { MyClassesStage } from './my-classes-types'
import { useAssignmentDetail } from './use-assignment-detail'

const LIFT = 'min-w-0 rounded-4xl shadow-paper-lift'
const BLOCK = 'dark scheme-stage relative grid grid-cols-fill-content overflow-hidden rounded-4xl bg-stage bg-stage-class text-foreground md:grid-rows-fill-content'
const WORDS = 'relative flex min-w-0 flex-col items-start pt-5 pl-5 large-type:pr-5 md:pt-8 md:pl-10 md:large-type:pr-10'
const FOOT = 'relative col-span-2 row-start-2 flex min-w-0 flex-col px-5 pt-4 pb-5 md:col-span-1 md:pr-0 md:pb-8 md:pl-10 md:large-type:pr-10'
const ACTION = buttonVariants({ size: 'lg', className: 'w-full md:w-auto md:self-start' })
const TITLE_ID = 'my-classes-hub-stage-title'

function Watermark() {
  return <LogoMonogram className="absolute -top-21.5 -left-49 size-128 opacity-5 md:-top-72.5 md:-left-100 md:size-275" />
}

function StageClear() {
  const t = useT()
  return (
    <div className={LIFT}>
      <section aria-labelledby={TITLE_ID} data-part="band" className={BLOCK}>
        <Watermark />
        <div className={cn(WORDS, 'col-span-2 pr-5 pb-5 md:pr-10 md:pb-8')}>
          <h2 id={TITLE_ID} data-part="band/h2" className="type-title">
            {t('class.myClasses.stage.clear')}
          </h2>
          <p data-part="band/meta" className="mt-2 type-meta text-muted-foreground md:type-lead">
            {t('class.myClasses.stage.clearBody')}
          </p>
        </div>
      </section>
    </div>
  )
}

export function MyClassesHubStage({ stage }: { stage: MyClassesStage }) {
  const t = useT()
  const { formatNumber } = useIntl()
  const detail = useAssignmentDetail()
  if (stage.kind === 'clear') return <StageClear />
  const { row, todoCount } = stage
  return (
    <div className={LIFT}>
      <section aria-labelledby={TITLE_ID} data-part="band" className={BLOCK}>
        <Watermark />
        <div className={WORDS}>
          <p data-part="band/lb" className="inline-flex w-fit items-center rounded-full border border-border bg-card px-3 py-1 type-label text-muted-foreground">
            {t('class.myClasses.stage.label')}
          </p>
          <h2 id={TITLE_ID} data-part="band/h2" data-free-name="" className="mt-3.5 line-clamp-2 type-title">
            {row.title}
          </h2>
          <p data-part="band/meta" className="mt-1 line-clamp-3 text-pretty type-meta text-muted-foreground md:line-clamp-2 md:type-lead">
            {detail(row)}
            <span className="sr-only"> {t('class.myClasses.todoCount', { count: todoCount })}</span>
          </p>
          <div className="mt-3">
            <AssignmentDueChip part="band/chip" due={row.due} />
          </div>
          <p aria-hidden="true" data-part="band/score" className="mt-4 flex flex-wrap items-baseline gap-x-2 md:mt-auto md:gap-x-3 md:pt-4">
            <span data-part="band/score/b" className="type-score tabular-nums">
              {formatNumber(todoCount)}
            </span>{' '}
            <span data-part="band/score/u" className="type-lead whitespace-nowrap text-muted-foreground">
              {t('class.myClasses.stage.todoUnit', { count: todoCount })}
            </span>
          </p>
        </div>
        <div aria-hidden="true" data-part="band/scl" className="relative col-start-2 row-start-1 self-center py-5 pr-5 pl-3 md:row-span-2 md:py-8 md:pr-10 md:pl-6 large-type:hidden">
          <AssignmentDateLeaf at={row.tileAt} />
        </div>
        <div className={FOOT}>
          <AppLink to="/exams/$examId" params={{ examId: row.examId }} search={{ assignment: row.id }} data-part="band/btn" data-primary-action="" className={ACTION}>
            {t('class.mine.start')}
          </AppLink>
        </div>
      </section>
    </div>
  )
}

export function MyClassesHubStageSkeleton() {
  const t = useT()
  return (
    <div className={LIFT}>
      <div role="status" aria-busy="true" aria-label={t('common.loading')} data-part="band" className={BLOCK}>
        <Watermark />
        <div className={WORDS}>
          <Skeleton className="h-7 w-32" />
          <Skeleton className="mt-3.5 h-7 w-44 md:h-9 md:w-72" />
          <Skeleton className="mt-2 h-5 w-40 md:w-56" />
          <Skeleton className="mt-4 h-14 w-32 md:mt-auto md:h-20 md:w-44" />
        </div>
        <div className={FOOT}>
          <Skeleton className="h-12 w-full md:h-13 md:w-32" />
        </div>
      </div>
    </div>
  )
}
