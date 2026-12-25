import { EllipsisIcon, Trash2Icon, WifiIcon } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import { toast } from '@/components/ui/toast'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, ConfirmDialog, CoverIllustration, EMPTY_STATE_ILLUSTRATION, MiniSheet } from '@/shared/ui'

import { BACK_LINK, BackLinkContent, EXAM_FLAT_COLUMN, EXAM_FLAT_SHELL, ExamLoadError, ExamRows, ExamRowsSkeleton } from './exam-blocks'
import { nth } from './use-part-names'
import { openAttemptLines, type OpenAttemptItem } from './use-exam-text'

export interface ExamOpenViewProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  onRetry: () => void
  attempts: readonly OpenAttemptItem[]
  onDiscard: (attemptId: string) => Promise<void>
}

function OpenAttemptRow({ item, primary, onDiscard, part }: { item: OpenAttemptItem; primary: boolean; onDiscard: () => void; part: string }) {
  const t = useT()
  const lines = openAttemptLines(t, item)
  return (
    <li data-part={part} className="py-4">
      <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
        <span data-part={`${part}/span`} className="shrink-0">
          <MiniSheet />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row md:items-center md:gap-6">
          <div data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span data-part={`${part}/rb/tt`} data-free-name="" className="max-w-full truncate type-item text-foreground">{item.title}</span>
            <span data-part={`${part}/rb/st`} className="type-meta text-muted-foreground">{lines.progress}</span>
            <Progress data-part={`${part}/rb/bar`} value={clampPercent(lines.percent)} size="sm" aria-label={lines.progress} className="max-w-90" />
            <span data-part={`${part}/rb/meta`} className="type-meta text-muted-foreground">{lines.time}</span>
          </div>
          <div data-part={`${part}/end`} className="flex shrink-0 items-center gap-2">
            <AppLink
              to="/exams/attempts/$attemptId"
              params={{ attemptId: item.attemptId }}
              aria-label={t('exam.hub.resumeOther', { title: item.title })}
              data-part={`${part}/end/btn`}
              className={buttonVariants({ variant: primary ? 'default' : 'outline' })}
            >
              {t('exam.attempt.resume')}
            </AppLink>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="icon" data-part={`${part}/end/rbtn`} aria-label={t('exam.open.menu', { title: item.title })} />}>
                <EllipsisIcon aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuItem variant="destructive" onClick={onDiscard}>
                    <Trash2Icon aria-hidden="true" />
                    {t('exam.open.discard')}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </li>
  )
}

export function ExamOpenView({ status, online, onRetry, attempts, onDiscard }: ExamOpenViewProps) {
  const t = useT()
  const [discarding, setDiscarding] = useState<OpenAttemptItem | null>(null)
  const [pending, setPending] = useState(false)

  const confirm = () => {
    if (discarding === null) return
    setPending(true)
    onDiscard(discarding.attemptId).then(
      () => {
        toast.add({ title: t('exam.discard.done'), type: 'success' })
        setDiscarding(null)
      },
      () => toast.add({ title: t('exam.discard.failed'), type: 'error', priority: 'high' }),
    ).finally(() => setPending(false))
  }

  return (
    <div data-launch-state={status} aria-busy={status === 'loading' || undefined} className={EXAM_FLAT_SHELL}>
      <div className={EXAM_FLAT_COLUMN}>
        <header className="flex flex-col gap-3">
          <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
            <BackLinkContent label={t('exam.hub.title')} />
          </AppLink>
          <div className="flex flex-wrap items-center gap-3">
            <h1 id="exam-open-title" data-part="h1" className="type-display text-foreground max-md:sr-only">
              {t('exam.open.title')}
            </h1>
            {status === 'ready' && attempts.length > 0 ? (
              <Badge variant="secondary">{t('exam.hub.allOpen', { count: attempts.length })}</Badge>
            ) : null}
          </div>
          {attempts.length === 0 ? (
            <p className="max-w-160 text-pretty type-body text-muted-foreground">
              {t('exam.open.note')}
            </p>
          ) : null}
        </header>

        {status === 'loading' ? (
          <ExamRowsSkeleton rows={3} label={t('common.loading')} />
        ) : status === 'error' ? (
          <ExamLoadError title="exam.open.errorTitle" online={online} onRetry={onRetry} />
        ) : attempts.length === 0 ? (
          <Empty className="py-6 md:py-10">
            <EmptyHeader>
              <EmptyMedia>
                <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-OPEN-EMPTY']} seed="ST-C-EXAM-OPEN-EMPTY" className="size-28" />
              </EmptyMedia>
              <EmptyTitle>{t('exam.open.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{t('exam.open.emptyBody')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>
                {t('exam.open.toHub')}
              </AppLink>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            <ExamRows data-part="rows">
              {attempts.map((item, index) => (
                <OpenAttemptRow key={item.attemptId} item={item} primary={index === 0} onDiscard={() => setDiscarding(item)} part={`rows/${nth('row', index)}`} />
              ))}
            </ExamRows>
            <p data-part="tip" className="flex items-start gap-2 type-meta text-muted-foreground">
              <WifiIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span data-part="tip/span">{t('exam.open.note')}</span>
            </p>
          </div>
        )}

        <ConfirmDialog
          open={discarding !== null}
          onOpenChange={(open) => !open && !pending && setDiscarding(null)}
          title={t('exam.discard.title')}
          description={t('exam.discard.body')}
          confirmLabel={t('exam.discard.confirm')}
          cancelLabel={t('common.cancel')}
          onConfirm={confirm}
          destructive
          pending={pending}
        />
      </div>
    </div>
  )
}
