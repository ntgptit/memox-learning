import { ChevronLeftIcon, SparklesIcon } from 'lucide-react'
import { useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { AppLink, SectionSurface } from '@/shared/ui'

import type { CoachQuota } from '../data/exam-coach'
import type { QuestionReportReason } from '../data/exam-reports'
import type { ExamTermLookup, ExamVocabDeck, SaveExamTermResult } from '../data/exam-vocab-bridge'
import { hasSharedContext, type AnswerValue, type QuestionStep, type RightAnswer } from '../domain/exam-model'
import { REVIEW_FILTERS, type ReviewFilter } from '../domain/result-summary'
import type { CoachEntry } from '../hooks/use-exam-coach'
import type { ExamLink } from '../hooks/use-exam-routes'
import type { SaveToSrsInput } from '../hooks/use-vocab-bridge'

import { AttemptFooter } from './exam-attempt-bars'
import { ExamAudio } from './exam-audio'
import { ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { ExamCoachSheet } from './exam-coach-sheet'
import { ExamNoteDialog } from './exam-note-dialog'
import { ExamPalette, type PaletteCell } from './exam-palette'
import { ExamAnswers, ExamGroupBlock, ExamQuestionHead, ExamSolution } from './exam-question'
import { ExamReportDialog } from './exam-report-dialog'
import { ExamContextSheet, ExamRoomPanes, QuestionTools } from './exam-room'
import { ExamVocabPopover } from './exam-vocab-popover'

const FILTER_LABEL = {
  all: 'exam.review.filter.all',
  wrong: 'exam.review.filter.wrong',
  unanswered: 'exam.chip.unanswered',
  correct: 'exam.review.filter.correct',
  bookmarked: 'exam.chip.bookmarked',
} as const

export interface ReviewQuestion {
  step: QuestionStep
  answer: AnswerValue | null
  right: RightAnswer
  correct?: boolean
  explanation: string
  transcript: string
  bookmarked: boolean
  note: string
}

export interface ExamReviewViewProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  onRetry: () => void
  title: string
  part: string | null
  trialScope: string | null
  toResult: ExamLink
  filter: ReviewFilter
  counts: Readonly<Record<ReviewFilter, number>>
  onFilterChange: (filter: ReviewFilter) => void
  question: ReviewQuestion | null
  questions?: readonly ReviewQuestion[]
  position: number
  kept: number
  canPrevious?: boolean
  canNext?: boolean
  onMove: (step: -1 | 1) => void
  cells: readonly PaletteCell[]
  current: number
  onJump: (index: number) => void
  onToggleBookmark: (ref?: string) => void
  onSaveNote: (note: string, ref?: string) => Promise<void>
  onReportQuestion?: (ref: string, reason: QuestionReportReason, detail: string) => Promise<void>
  markError: string | null
  mediaUrls: Readonly<Record<string, string>>
  audio: { mediaId: string; src: string | undefined; startSeconds: number | undefined; rate: number; unavailable?: boolean; onRetry?: () => void } | null
  vocab?: {
    decks: readonly ExamVocabDeck[]
    saving: boolean
    lookup: (word: string) => ExamTermLookup
    saveToSrs: (input: SaveToSrsInput) => Promise<SaveExamTermResult | null>
  } | null
  coach?: {
    quota: CoachQuota | null
    entryOf: (questionRef: string) => CoachEntry
    explain: (questionRef: string) => Promise<CoachEntry>
  } | null
  contained?: boolean
}

export function ExamReviewView(props: ExamReviewViewProps) {
  const t = useT()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [noteTarget, setNoteTarget] = useState<{ ref: string; number: number; note: string } | null>(null)
  const [reportTarget, setReportTarget] = useState<{ ref: string; number: number } | null>(null)
  const [coachTarget, setCoachTarget] = useState<{ ref: string; number: number } | null>(null)
  const [vocabOpen, setVocabOpen] = useState(false)
  const [selectedWord, setSelectedWord] = useState('')
  const { question } = props

  if (props.status !== 'ready') {
    return (
      <div data-launch-state={props.status} className={cn('flex flex-col bg-surface-tint pb-12 md:pb-16', props.contained ? 'flex-1' : 'min-h-vvh')}>
        <div className="@container mx-auto flex w-full max-w-200 min-w-0 flex-col gap-6 px-4 pt-8 md:px-6">
          <SectionSurface className="p-5 md:p-6">
            {props.status === 'error' ? (
              <ExamLoadError title="exam.result.errorTitle" online={props.online} onRetry={props.onRetry} />
            ) : (
              <ExamRowsSkeleton rows={4} label={t('common.loading')} />
            )}
          </SectionSurface>
        </div>
      </div>
    )
  }

  const jump = (index: number) => {
    setPaletteOpen(false)
    props.onJump(index)
  }
  const items = props.questions !== undefined && props.questions.length > 0 ? props.questions : question === null ? [] : [question]
  const multi = items.length > 1
  const openNote = (item: ReviewQuestion) => setNoteTarget({ ref: item.step.question.ref, number: item.step.question.number, note: item.note })
  const openCoach = (item: ReviewQuestion) => {
    const ref = item.step.question.ref
    setCoachTarget({ ref, number: item.step.question.number })
    if (props.coach != null && props.coach.entryOf(ref).status === 'idle') void props.coach.explain(ref)
  }
  const filterName = t(FILTER_LABEL[props.filter])
  const group = question?.step.group ?? null
  const shared = group !== null && hasSharedContext(group, props.mediaUrls)
  const renderCoachButton = (item: ReviewQuestion) =>
    props.coach == null || item.correct === true ? null : (
      <div>
        <Button variant="outline" size="sm" onClick={() => openCoach(item)}>
          <SparklesIcon data-icon="inline-start" aria-hidden="true" />
          {t('exam.coach.trigger')}
        </Button>
      </div>
    )
  const audioBar =
    props.audio === null ? null : (
      <ExamAudio key={`${props.audio.mediaId}:${props.audio.startSeconds ?? 0}`} src={props.audio.src} startSeconds={props.audio.startSeconds} rate={props.audio.rate} unavailable={props.audio.unavailable} compact surface="stage" allowScrub allowLoop onRetry={props.audio.onRetry} autoplay={false} />
    )

  return (
    <div data-launch-state={props.status} className={cn('flex flex-col bg-surface-tint', props.contained ? 'flex-1' : 'min-h-dvh lg:h-dvh lg:min-h-0')}>
      <header data-part="xbar" className="dark scheme-stage shrink-0 border-b border-border bg-stage bg-stage-exam text-foreground">
        <div className="mx-auto flex w-full max-w-360 flex-col gap-2 px-2 py-2 md:px-6 lg:h-15 lg:flex-row lg:items-center lg:gap-4 lg:py-0">
          <div className="flex min-w-0 items-center gap-2 md:gap-4 lg:contents">
            <AppLink {...props.toResult} aria-label={t('exam.review.back')} className={cn(buttonVariants({ variant: 'quiet', size: 'icon' }), 'shrink-0 lg:order-1')}>
              <ChevronLeftIcon aria-hidden="true" />
            </AppLink>
            <div className={cn('flex min-w-0 flex-1 items-center gap-2 lg:order-2', audioBar !== null && 'lg:max-w-72 lg:flex-initial')}>
              <h1 className="truncate type-item text-foreground">{t('exam.review.heading', { title: props.title })}</h1>
              {props.part === null ? null : (
                <Badge variant="secondary" className="shrink-0 max-md:hidden">
                  {props.part}
                </Badge>
              )}
            </div>
            <AppLink {...props.toResult} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'shrink-0 lg:order-4 lg:ml-auto')}>
              {t('exam.review.toResult')}
            </AppLink>
          </div>
          {audioBar === null ? null : (
            <div data-part="xbar/audio" className="lg:order-3 lg:mx-auto lg:min-w-0 lg:max-w-108 lg:flex-1">
              {audioBar}
            </div>
          )}
        </div>
      </header>
      {props.trialScope === null ? null : (
        <div className="shrink-0 border-b border-border bg-surface-raised">
          <p className="mx-auto w-full max-w-360 px-4 py-2 text-pretty type-meta text-muted-foreground md:px-6">
            <span className="type-label text-foreground">{props.trialScope}</span>
            {`\u00A0· ${glueLastWord(t('exam.trial.note'))}`}
          </p>
        </div>
      )}
      <div data-filter-bar="" className="shrink-0 border-b border-border bg-surface-raised">
        <div className="mx-auto flex w-full max-w-360 items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="-my-1 min-w-0 flex-1 scrollbar-none overflow-x-auto py-1">
            <Tabs value={props.filter} onValueChange={(value: ReviewFilter) => props.onFilterChange(value)}>
              <TabsList aria-label={t('exam.result.filter')} data-part="seg">
                {REVIEW_FILTERS.map((filter) => (
                  <TabsTrigger key={filter} value={filter}>
                    {t('exam.review.filterCount', { label: t(FILTER_LABEL[filter]), count: props.counts[filter] })}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          {props.vocab == null ? null : (
            <div className="shrink-0">
              <ExamVocabPopover open={vocabOpen} onOpenChange={setVocabOpen} initialTerm={selectedWord} contextSentence={question?.step.group.body || question?.transcript || null} decks={props.vocab.decks} saving={props.vocab.saving} lookup={props.vocab.lookup} onSave={props.vocab.saveToSrs} />
            </div>
          )}
        </div>
      </div>
      <div
        className="@container flex min-h-0 min-w-0 flex-1 flex-col"
        onMouseUp={() => {
          if (props.vocab == null) return
          const picked = window.getSelection()?.toString().trim() ?? ''
          if (picked.length > 0 && picked.length <= 40 && /[\uAC00-\uD7AF\u3130-\u318F]/u.test(picked)) {
            setSelectedWord(picked)
            setVocabOpen(true)
          }
        }}
      >
        <ExamRoomPanes
          context={shared && group !== null ? <ExamContextSheet group={group} mediaUrls={props.mediaUrls} /> : null}
          contextKey={shared && group !== null ? group.ref : null}
          questionKey={multi ? (group?.ref ?? null) : (question?.step.question.ref ?? null)}
          activeRef={question?.step.question.ref ?? null}
          rail={<ExamPalette cells={props.cells} current={props.current} onJump={jump} heading={t('exam.palette.title')} graded />}
          railLabel={t('exam.palette.title')}
        >
          {question === null ? (
            <SectionSurface radius="lg" className="p-6 text-center md:p-10">
              <p className="type-body text-muted-foreground">{t('exam.review.emptyFilter')}</p>
            </SectionSurface>
          ) : multi ? (
            <>
              <SectionSurface radius="lg" data-part="att/qsheet" className="flex min-w-0 flex-col gap-6 p-4 sm:p-5 md:p-8">
                {shared ? null : <ExamGroupBlock group={question.step.group} mediaUrls={props.mediaUrls} />}
                {items.map((item, idx) => {
                  const ref = item.step.question.ref
                  return (
                    <section
                      key={ref}
                      data-question-ref={ref}
                      aria-label={t('exam.result.questionNumber', { number: item.step.question.number })}
                      className={idx === 0 ? 'flex min-w-0 flex-col gap-5' : 'flex min-w-0 flex-col gap-5 border-t border-border pt-6'}
                    >
                      <div className="border-b border-border pb-4">
                        <QuestionTools
                          bookmarked={item.bookmarked}
                          onToggleBookmark={() => props.onToggleBookmark(ref)}
                          hasNote={item.note !== ''}
                          onNote={() => openNote(item)}
                          onReport={props.onReportQuestion === undefined ? undefined : () => setReportTarget({ ref, number: item.step.question.number })}
                        />
                      </div>
                      <ExamQuestionHead step={item.step} mediaUrls={props.mediaUrls} />
                      <ExamAnswers step={item.step} mediaUrls={props.mediaUrls} answer={item.answer} locked right={item.right} />
                      {item.answer === null ? <p className="type-label text-muted-foreground">{t('exam.question.resultSkipped')}</p> : null}
                      {renderCoachButton(item)}
                      <ExamSolution explanation={item.explanation} transcript={idx === items.length - 1 ? item.transcript : ''} note={item.note === '' ? null : item.note} />
                    </section>
                  )
                })}
              </SectionSurface>
              {props.markError === null ? null : (
                <Alert variant="destructive">
                  <AlertDescription>{props.markError}</AlertDescription>
                </Alert>
              )}
            </>
          ) : (
            <>
              <SectionSurface radius="lg" className="flex min-w-0 flex-col gap-6 p-4 sm:p-5 md:p-8">
                <div className="border-b border-border pb-4">
                  <QuestionTools
                    bookmarked={question.bookmarked}
                    onToggleBookmark={() => props.onToggleBookmark()}
                    hasNote={question.note !== ''}
                    onNote={() => openNote(question)}
                    onReport={props.onReportQuestion === undefined ? undefined : () => setReportTarget({ ref: question.step.question.ref, number: question.step.question.number })}
                  />
                </div>
                <section aria-label={t('exam.result.questionNumber', { number: question.step.question.number })} data-part="att/qsheet" className="flex min-w-0 flex-col gap-5">
                  {shared ? null : <ExamGroupBlock group={question.step.group} mediaUrls={props.mediaUrls} />}
                  <ExamQuestionHead step={question.step} mediaUrls={props.mediaUrls} />
                  <ExamAnswers step={question.step} mediaUrls={props.mediaUrls} answer={question.answer} locked right={question.right} />
                  {question.answer === null ? <p className="type-label text-muted-foreground">{t('exam.question.resultSkipped')}</p> : null}
                </section>
                {renderCoachButton(question)}
                <ExamSolution explanation={question.explanation} transcript={question.transcript} note={question.note === '' ? null : question.note} />
              </SectionSurface>
              {props.markError === null ? null : (
                <Alert variant="destructive">
                  <AlertDescription>{props.markError}</AlertDescription>
                </Alert>
              )}
            </>
          )}
        </ExamRoomPanes>
      </div>
      <AttemptFooter index={props.position} total={props.kept} canPrevious={props.canPrevious} canNext={props.canNext} summary={t('exam.review.filterCount', { label: filterName, count: props.kept })} position={t('exam.review.position', { position: props.position + 1, total: props.kept })} onPrevious={() => props.onMove(-1)} onNext={() => props.onMove(1)} onPalette={() => setPaletteOpen(true)} previousLabel={t('exam.review.previous')} nextLabel={t('exam.review.next')} />
      <Sheet open={paletteOpen} onOpenChange={setPaletteOpen}>
        <SheetContent side="bottom" closeLabel={t('common.close')}>
          <SheetHeader>
            <SheetTitle>{t('exam.palette.title')}</SheetTitle>
          </SheetHeader>
          <SheetBody>
            <ExamPalette cells={props.cells} current={props.current} onJump={jump} graded roomy />
          </SheetBody>
        </SheetContent>
      </Sheet>
      <ExamNoteDialog number={noteTarget?.number ?? null} initial={noteTarget?.note ?? ''} onOpenChange={(open) => !open && setNoteTarget(null)} onSave={(note) => (noteTarget === null ? Promise.resolve() : multi ? props.onSaveNote(note, noteTarget.ref) : props.onSaveNote(note))} />
      {props.onReportQuestion === undefined ? null : (
        <ExamReportDialog number={reportTarget?.number ?? null} onOpenChange={(open) => !open && setReportTarget(null)} onSubmit={(reason, detail) => (reportTarget === null ? Promise.resolve() : props.onReportQuestion!(reportTarget.ref, reason, detail))} />
      )}
      {props.coach == null ? null : (
        <ExamCoachSheet
          open={coachTarget !== null}
          onOpenChange={(open) => !open && setCoachTarget(null)}
          questionNumber={coachTarget?.number ?? null}
          entry={coachTarget === null ? { status: 'idle' } : props.coach.entryOf(coachTarget.ref)}
          quota={props.coach.quota}
          online={props.online}
          onRetry={() => {
            if (coachTarget !== null) void props.coach?.explain(coachTarget.ref)
          }}
          onSaveTerm={props.vocab == null ? undefined : async (term, meaning) => { await props.vocab!.saveToSrs({ term, meaning, contextSentence: question?.step.group.body || question?.transcript || null, deckId: null }) }}
        />
      )}
    </div>
  )
}
