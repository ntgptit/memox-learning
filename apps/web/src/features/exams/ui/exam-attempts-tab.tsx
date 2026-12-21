import { BookOpenIcon, EllipsisIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { toast } from '@/components/ui/toast'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, ConfirmDialog } from '@/shared/ui'

import type { AttemptRow } from '../data/exam-catalogue'
import { attemptProgress } from '../domain/attempt-progress'

import { EXAM_ROW_LINK, ExamLoadError, ExamRowContent, ExamRows, ExamRowsSkeleton } from './exam-blocks'
import { durationText, scopeLine } from './use-exam-text'

export interface ExamAttemptsTabProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  onRetry: () => void
  attempts: readonly AttemptRow[]
  onDiscard: (attemptId: string) => Promise<void>
}

function AttemptLine({ row, onDiscard }: { row: AttemptRow; onDiscard: () => void }) {
  const t = useT()
  const intl = useIntl()
  const running = row.status === 'in_progress'
  const progress = attemptProgress(row.answeredCount, row.questionCount)
  const meta = running
    ? t('exam.open.progress', { scope: scopeLine(t, row.mode, row.skill), answered: progress.answered, total: progress.total })
    : t('exam.row.attemptMeta', { scope: scopeLine(t, row.mode, row.skill), duration: durationText(t, row.durationMs ?? 0), date: intl.formatDate(row.submittedAt ?? row.startedAt, { day: '2-digit', month: '2-digit' }) })
  const score = row.mode === 'mock' && row.totalScore !== null && row.maxScore !== null ? t('exam.row.score', { score: row.totalScore, max: row.maxScore }) : t('exam.row.correctOf', { correct: row.correctCount ?? 0, total: row.questionCount })
  const title = intl.formatDate(row.startedAt, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  const content = (
    <ExamRowContent
      title={title}
      meta={meta}
      trailing={
        running ? (
          <Badge variant="accent">{t('exam.history.runningTag')}</Badge>
        ) : (
          <>
            {row.isCurrentVersion ? null : <Badge variant="secondary">{t('exam.attempt.olderVersion')}</Badge>}
            <span className="type-item text-foreground tabular-nums">{score}</span>
          </>
        )
      }
    />
  )
  return (
    <li className="flex min-w-0 items-center gap-2">
      {running ? (
        <>
          <AppLink to="/exams/attempts/$attemptId" params={{ attemptId: row.attemptId }} className={cn(EXAM_ROW_LINK, 'flex-1')}>
            {content}
          </AppLink>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="quiet" size="icon" aria-label={t('exam.discard.item', { scope: scopeLine(t, row.mode, row.skill) })} />}>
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
        </>
      ) : (
        <AppLink to="/exams/attempts/$attemptId/result" params={{ attemptId: row.attemptId }} className={cn(EXAM_ROW_LINK, 'flex-1')}>
          {content}
        </AppLink>
      )}
    </li>
  )
}

export function ExamAttemptsTab({ status, online, onRetry, attempts, onDiscard }: ExamAttemptsTabProps) {
  const t = useT()
  const [discarding, setDiscarding] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const confirm = () => {
    if (discarding === null) return
    setPending(true)
    onDiscard(discarding)
      .then(
        () => {
          toast.add({ title: t('exam.discard.done'), type: 'success' })
          setDiscarding(null)
        },
        () => toast.add({ title: t('exam.discard.failed'), type: 'error', priority: 'high' }),
      )
      .finally(() => setPending(false))
  }
  return (
    <div className="pt-6">
      {status === 'loading' ? (
        <ExamRowsSkeleton label={t('common.loading')} />
      ) : status === 'error' ? (
        <ExamLoadError title="exam.history.errorTitle" online={online} onRetry={onRetry} />
      ) : attempts.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t('exam.overview.emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('exam.overview.emptyBody')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ExamRows>
          {attempts.map((row) => (
            <AttemptLine key={row.attemptId} row={row} onDiscard={() => setDiscarding(row.attemptId)} />
          ))}
        </ExamRows>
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
  )
}

export type ExamWordsState = { status: 'loading' } | { status: 'unavailable' } | { status: 'ready'; total: number; words: readonly { term: string; meaning: string }[] }

export function ExamWordsTab({ words, lang, onCopy }: { words: ExamWordsState; lang: string; onCopy: () => Promise<void> }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  if (words.status === 'loading') return <div className="pt-6"><ExamRowsSkeleton label={t('common.loading')} /></div>
  if (words.status === 'unavailable') {
    return (
      <Empty className="pt-6">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BookOpenIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{t('exam.words.unavailableTitle')}</EmptyTitle>
          <EmptyDescription>{t('exam.words.unavailableBody')}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  const copy = () => {
    setPending(true)
    onCopy()
      .then(
        () => {
          toast.add({ title: t('exam.words.copied'), type: 'success' })
          setOpen(false)
        },
        () => toast.add({ title: t('exam.words.copyFailed'), type: 'error', priority: 'high' }),
      )
      .finally(() => setPending(false))
  }
  return (
    <div className="flex flex-col gap-4 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-meta text-muted-foreground">{words.total > words.words.length ? t('exam.words.shown', { shown: words.words.length, total: words.total }) : t('exam.words.count', { count: words.total })}</p>
        <Button variant="outline" onClick={() => setOpen(true)}>
          {t('exam.words.copy')}
        </Button>
      </div>
      <ul className="grid gap-x-8 lg:grid-cols-2">
        {words.words.map((word, index) => (
          <li key={`${word.term}:${index}`} className="flex min-w-0 items-baseline gap-3 border-b border-border py-3">
            <span lang={lang} className="break-keep type-item text-foreground">
              {word.term}
            </span>
            <span className="min-w-0 truncate type-meta text-muted-foreground">{word.meaning}</span>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => !pending && setOpen(next)}
        title={t('exam.words.copyTitle')}
        description={t('exam.words.copyBody', { count: words.total })}
        confirmLabel={t('exam.words.copy')}
        cancelLabel={t('common.cancel')}
        onConfirm={copy}
        pending={pending}
      />
    </div>
  )
}
