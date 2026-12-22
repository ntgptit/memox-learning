import { AlertTriangleIcon, BookmarkPlusIcon, CheckIcon, LightbulbIcon, RotateCcwIcon, SearchIcon, SparklesIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { sectionSurfaceClassName } from '@/shared/ui'

import type { CoachQuota } from '../data/exam-coach'
import type { CoachEntry } from '../hooks/use-exam-coach'

export interface ExamCoachSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  questionNumber: number | null
  entry: CoachEntry
  quota: CoachQuota | null
  online: boolean
  onRetry: () => void
  onSaveTerm?: (term: string, meaning: string) => Promise<void> | void
}

export function ExamCoachSheet({
  open,
  onOpenChange,
  questionNumber,
  entry,
  quota,
  online,
  onRetry,
  onSaveTerm,
}: ExamCoachSheetProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const [savedTerms, setSavedTerms] = useState<ReadonlySet<string>>(() => new Set())
  const [savingTerm, setSavingTerm] = useState<string | null>(null)

  const handleSaveChip = async (term: string, meaning: string) => {
    if (onSaveTerm === undefined || savingTerm === term) return
    setSavingTerm(term)
    try {
      await onSaveTerm(term, meaning)
      setSavedTerms((previous) => new Set(previous).add(term))
    } finally {
      setSavingTerm(null)
    }
  }

  const quotaText =
    quota === null
      ? null
      : quota.isPremium || quota.coachRemaining === null
        ? t('exam.coach.quotaUnlimited')
        : t('exam.coach.quotaRemaining', { remaining: quota.coachRemaining, limit: quota.coachWeeklyLimit })

  const cards =
    entry.status === 'ready'
      ? [
          { id: 'whyWrong', title: t('exam.coach.whyWrong'), body: entry.explanation.payload.whyWrong, icon: AlertTriangleIcon, tone: 'bg-destructive-muted text-destructive' },
          { id: 'keyClue', title: t('exam.coach.keyClue'), body: entry.explanation.payload.keyClue, icon: SearchIcon, tone: 'bg-pillar-exam text-pillar-exam-foreground' },
          { id: 'studyTip', title: t('exam.coach.studyTip'), body: entry.explanation.payload.studyTip, icon: LightbulbIcon, tone: 'bg-pillar-award text-pillar-award-foreground' },
        ]
      : []

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" closeLabel={t('common.close')}>
        <SheetHeader>
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle>
              {questionNumber === null ? t('exam.coach.title') : `${t('exam.coach.title')} · ${t('exam.result.questionNumber', { number: questionNumber })}`}
            </SheetTitle>
          </div>
          <SheetDescription>{t('exam.coach.subtitle')}</SheetDescription>
          {quotaText === null ? null : (
            <div className="pt-1">
              <Badge variant="accent">
                <SparklesIcon aria-hidden="true" />
                {quotaText}
              </Badge>
            </div>
          )}
        </SheetHeader>

        <SheetBody className="flex flex-col gap-4">
          {entry.status === 'loading' || entry.status === 'idle' ? (
            <div role="status" aria-busy="true" aria-label={t('exam.coach.loading')} className="flex flex-col gap-4">
              <p className="type-meta text-muted-foreground">{t('exam.coach.loading')}</p>
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : entry.status === 'error' ? (
            <Alert variant={entry.code === 'quota_exceeded' || entry.code === 'in_flight' ? 'default' : 'destructive'}>
              <AlertTitle>
                {t(
                  entry.code === 'quota_exceeded'
                    ? 'exam.coach.quotaExceededTitle'
                    : entry.code === 'in_flight'
                      ? 'exam.coach.inFlightTitle'
                      : !online || entry.code === 'unreachable'
                        ? 'exam.coach.offlineTitle'
                        : 'exam.coach.errorTitle',
                )}
              </AlertTitle>
              <AlertDescription>
                {t(
                  entry.code === 'quota_exceeded'
                    ? 'exam.coach.quotaExceededBody'
                    : entry.code === 'in_flight'
                      ? 'exam.coach.inFlightBody'
                      : !online || entry.code === 'unreachable'
                        ? 'exam.coach.offlineBody'
                        : 'exam.coach.errorBody',
                )}
              </AlertDescription>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={onRetry}>
                  <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                  {t('exam.retry')}
                </Button>
              </AlertAction>
            </Alert>
          ) : (
            <>
              {entry.explanation.source === 'fallback' ? (
                <p className="type-meta text-muted-foreground">{t('exam.coach.fallbackNote')}</p>
              ) : null}

              {cards.map((card, index) => {
                const Icon = card.icon
                return (
                  <motion.section
                    key={card.id}
                    data-slot="section-surface"
                    data-surface="raised"
                    initial={reduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduced ? 0 : 0.22, delay: reduced ? 0 : index * 0.05 }}
                    className={sectionSurfaceClassName({ radius: 'lg', density: 'compact', className: 'flex flex-col gap-2.5 p-4' })}
                  >
                    <div className="flex items-center gap-2.5">
                      <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-xl', card.tone)}>
                        <Icon className="size-4" />
                      </span>
                      <h3 className="type-item text-foreground">{card.title}</h3>
                    </div>
                    <p className="type-body text-foreground">{card.body}</p>
                  </motion.section>
                )
              })}

              {entry.explanation.payload.vocabulary.length > 0 ? (
                <motion.section
                  data-slot="section-surface"
                  data-surface="raised"
                  initial={reduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduced ? 0 : 0.22, delay: reduced ? 0 : 0.15 }}
                  className={sectionSurfaceClassName({ radius: 'lg', density: 'compact', className: 'flex flex-col gap-3 p-4' })}
                >
                  <div className="flex flex-col gap-0.5">
                    <h3 className="type-item text-foreground">{t('exam.coach.vocabulary')}</h3>
                    {onSaveTerm === undefined ? null : <p className="type-meta text-muted-foreground">{t('exam.coach.vocabularyHint')}</p>}
                  </div>
                  <div className="flex flex-col gap-2">
                    {entry.explanation.payload.vocabulary.map((item) => {
                      const isSaved = savedTerms.has(item.term)
                      return (
                        <Button
                          key={item.term}
                          variant={isSaved ? 'secondary' : 'outline'}
                          size="sm"
                          disabled={onSaveTerm === undefined || savingTerm === item.term}
                          onClick={() => void handleSaveChip(item.term, item.meaning)}
                          className="justify-start"
                        >
                          {isSaved ? <CheckIcon data-icon="inline-start" aria-hidden="true" /> : <BookmarkPlusIcon data-icon="inline-start" aria-hidden="true" />}
                          <span lang="ko">{item.term}</span>
                          <span className="truncate text-muted-foreground">· {item.meaning}</span>
                          {isSaved ? <span className="ml-auto type-meta text-success">{t('exam.coach.savedChip')}</span> : null}
                        </Button>
                      )
                    })}
                  </div>
                </motion.section>
              ) : null}
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  )
}
