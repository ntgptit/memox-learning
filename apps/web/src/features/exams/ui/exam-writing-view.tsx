import { CheckCircle2Icon, ChevronLeftIcon, Grid3X3Icon, PenLineIcon, SaveIcon, SendIcon, SparklesIcon } from 'lucide-react'
import { useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import {
  ActionGroup,
  AppLink,
  CoverIllustration,
  EMPTY_STATE_ILLUSTRATION,
  FocusPageShell,
  SectionSurface,
  StickyBar,
} from '@/shared/ui'

import type { WritingAiRubric, WritingFeedback, WritingPrompt, WritingStatus, WritingSubmission } from '../data/exam-writing'
import type { WongojiSheet } from '../domain/wongoji'
import type { WritingRubricResult } from '../domain/writing-rubric'
import type { WritingAction } from '../hooks/use-exam-writing'

import { ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { ExamWongojiGrid } from './exam-wongoji-grid'
import { ExamWritingChart } from './exam-writing-chart'
import { ExamWritingRubricCard } from './exam-writing-rubric-card'

const STATUS_LABEL: Record<WritingStatus, 'exam.writing.status.draft' | 'exam.writing.status.submitted' | 'exam.writing.status.graded'> = {
  draft: 'exam.writing.status.draft',
  submitted: 'exam.writing.status.submitted',
  graded: 'exam.writing.status.graded',
}

export interface ExamWritingViewProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  onRetry: () => void
  prompts: readonly WritingPrompt[]
  prompt: WritingPrompt | null
  onSelectPrompt: (promptId: string) => void
  submissions: readonly WritingSubmission[]
  current: WritingSubmission | null
  body: string
  onBodyChange: (body: string) => void
  sheet: WongojiSheet | null
  localRubric: WritingRubricResult | null
  editable: boolean
  action: WritingAction
  failed: boolean
  overBy: number
  aiFeedback: WritingFeedback | null
  displayedRubric: WritingAiRubric | null
  onSaveDraft: () => void
  onSubmit: () => void
  onRequestAiFeedback: () => void
  onStartNew: () => void
}

export function ExamWritingView(props: ExamWritingViewProps) {
  const t = useT()
  const [editorMode, setEditorMode] = useState<'free' | 'wongoji'>('free')
  const [showLocalRubric, setShowLocalRubric] = useState(false)

  const prompt = props.prompt
  const hasMobileStatus = props.status === 'ready' && props.current !== null
  const topBar = (
    <>
      <StickyBar className={cn('top-13 border-border/80 bg-background/92 backdrop-blur-md md:top-16', !hasMobileStatus && 'max-md:sr-only')}>
        <div className="mx-auto flex w-full max-w-240 items-center gap-3 px-4 py-2 md:px-6 md:py-3">
          <AppLink to="/exams" aria-label={t('exam.writing.back')} className={cn(buttonVariants({ variant: 'quiet', size: 'icon' }), 'max-md:hidden')}>
            <ChevronLeftIcon aria-hidden="true" />
          </AppLink>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="truncate type-item text-foreground max-md:sr-only">{t('exam.writing.title')}</h1>
            {prompt === null || props.status !== 'ready' ? null : (
              <span data-free-name="" className="truncate type-meta text-muted-foreground">{prompt.title}</span>
            )}
          </div>
          {hasMobileStatus && props.current !== null ? (
            <Badge variant={props.current.status === 'graded' ? 'success' : 'accent'} className="shrink-0">
              {t(STATUS_LABEL[props.current.status])}
            </Badge>
          ) : null}
        </div>
      </StickyBar>
      {props.status !== 'ready' || prompt === null ? null : (
        <div data-filter-bar="" className="border-b border-border bg-surface-raised">
          <div className="mx-auto w-full max-w-240 scrollbar-none overflow-x-auto px-4 py-3 md:px-6">
            <Tabs value={prompt.id} onValueChange={props.onSelectPrompt} className="w-full sm:w-72">
              <TabsList aria-label={t('exam.writing.taskSelector')} className="grid w-max min-w-full grid-flow-col auto-cols-fr">
                {props.prompts.map((item) => (
                  <TabsTrigger key={item.id} value={item.id}>
                    {t('exam.writing.taskLabel', { number: item.taskNumber })}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        </div>
      )}
    </>
  )

  if (props.status === 'loading' || props.status === 'error') {
    return (
      <FocusPageShell slot="exam-writing-shell" width="standard" topBar={topBar} mainClassName="gap-6 pt-6 md:pt-8">
        <SectionSurface className="p-5 md:p-6">
          {props.status === 'error' ? (
            <ExamLoadError title="exam.writing.errorTitle" online={props.online} onRetry={props.onRetry} />
          ) : (
            <ExamRowsSkeleton rows={4} label={t('common.loading')} />
          )}
        </SectionSurface>
      </FocusPageShell>
    )
  }

  const busy = props.action !== 'idle'
  const tooLong = props.overBy > 0
  const activeAiRubric = props.displayedRubric
  const shouldShowRubric = showLocalRubric || activeAiRubric !== null || (props.current !== null && props.current.status !== 'draft')

  return (
    <FocusPageShell slot="exam-writing-shell" width="standard" topBar={topBar} mainClassName="gap-6 pt-6 pb-10 md:pt-8 md:pb-12">
      {prompt === null ? (
        <SectionSurface className="p-6 md:p-10">
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-LIST-EMPTY']} seed="ST-C-EXAM-WRITING-EMPTY" className="size-24" />
              </EmptyMedia>
              <EmptyTitle>{t('exam.writing.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{glueLastWord(t('exam.writing.emptyBody'))}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>
                {t('exam.writing.back')}
              </AppLink>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      ) : (
        <>
          <SectionSurface as="section" radius="lg" className="flex min-w-0 flex-col gap-4 p-4 sm:p-5 md:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 data-free-name="" className="min-w-0 text-balance type-heading text-foreground">{prompt.title}</h2>
              <Badge variant="exam">{t('exam.writing.taskLabel', { number: prompt.taskNumber })}</Badge>
            </div>
            <p lang="ko" data-free-name="" className="min-w-0 break-keep whitespace-pre-wrap type-body text-foreground">
              {prompt.prompt}
            </p>
            {prompt.chartData !== null ? <ExamWritingChart data={prompt.chartData} /> : null}
          </SectionSurface>

          <SectionSurface as="section" radius="lg" className="flex min-w-0 flex-col gap-5 p-4 sm:p-5 md:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="-my-1 w-full scrollbar-none overflow-x-auto py-1 sm:w-72">
                <Tabs value={editorMode} onValueChange={(value: 'free' | 'wongoji') => setEditorMode(value)} className="w-full">
                  <TabsList className="grid w-max min-w-full grid-flow-col auto-cols-fr">
                    <TabsTrigger value="free">
                      <PenLineIcon aria-hidden="true" />
                      {t('exam.writing.modeFree')}
                    </TabsTrigger>
                    <TabsTrigger value="wongoji">
                      <Grid3X3Icon aria-hidden="true" />
                      {t('exam.writing.modeWongoji')}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              {!props.editable ? (
                <Button variant="outline" size="sm" disabled={props.action === 'submitting'} onClick={props.onStartNew}>
                  {t('exam.writing.startNew')}
                </Button>
              ) : null}
            </div>

            {editorMode === 'free' ? (
              <div className="flex min-w-0 flex-col gap-3">
                <Textarea
                  lang="ko"
                  rows={6}
                  value={props.body}
                  readOnly={!props.editable}
                  disabled={!props.editable}
                  onChange={(event) => props.onBodyChange(event.target.value)}
                  placeholder={t('exam.writing.placeholder')}
                  aria-label={t('exam.writing.modeFree')}
                  className="min-h-32 md:min-h-48"
                />
                {props.sheet !== null ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="type-meta text-muted-foreground tabular-nums">
                      {t('exam.writing.charProgress', { count: props.sheet.charCount, max: props.sheet.maxChars })}
                    </span>
                    <span className="type-meta text-muted-foreground tabular-nums">
                      {t('exam.writing.targetRange', { min: props.sheet.minChars, max: props.sheet.maxChars })}
                    </span>
                  </div>
                ) : null}
              </div>
            ) : props.sheet !== null ? (
              <ExamWongojiGrid sheet={props.sheet} />
            ) : null}

            {props.overBy > 0 ? (
              <Alert variant="destructive">
                <AlertDescription>{t('exam.writing.tooLong', { count: props.overBy })}</AlertDescription>
              </Alert>
            ) : null}

            {props.failed ? (
              <Alert variant="destructive">
                <AlertDescription>{t('exam.writing.saveFailed')}</AlertDescription>
              </Alert>
            ) : null}

            {props.aiFeedback?.source === 'unavailable' ? (
              <Alert>
                <AlertDescription>{t('exam.writing.aiUnavailable')}</AlertDescription>
              </Alert>
            ) : null}

            <ActionGroup>
              {props.editable ? (
                <>
                  <Button size="lg" disabled={busy || tooLong || !props.editable || props.body.trim() === ''} onClick={props.onSubmit}>
                    {props.action === 'submitting' ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" aria-hidden="true" />}
                    {props.action === 'submitting' ? t('exam.writing.submitting') : t('exam.writing.submit')}
                  </Button>
                  <Button variant="outline" size="lg" disabled={busy || tooLong || !props.editable} onClick={props.onSaveDraft}>
                    {props.action === 'saving' ? <Spinner data-icon="inline-start" /> : <SaveIcon data-icon="inline-start" aria-hidden="true" />}
                    {props.action === 'saving' ? t('exam.writing.saving') : t('exam.writing.saveDraft')}
                  </Button>
                </>
              ) : (
                <Button size="lg" disabled={busy} onClick={props.onRequestAiFeedback}>
                  {props.action === 'grading' ? <Spinner data-icon="inline-start" /> : <SparklesIcon data-icon="inline-start" aria-hidden="true" />}
                  {props.action === 'grading' ? t('exam.writing.gradingAi') : t('exam.writing.checkAi')}
                </Button>
              )}
              <Button variant="outline" size="lg" onClick={() => setShowLocalRubric(true)}>
                <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
                {t('exam.writing.checkLocal')}
              </Button>
            </ActionGroup>
          </SectionSurface>

          {shouldShowRubric ? (
            <ExamWritingRubricCard
              localRubric={props.localRubric}
              aiRubric={activeAiRubric}
              body={props.body}
              sampleBand5={prompt.sampleBand5}
              sampleBand6={prompt.sampleBand6}
              teacherScore={props.current?.teacherScore ?? null}
              teacherFeedback={props.current?.teacherFeedback ?? null}
            />
          ) : null}

          {props.submissions.length > 0 ? (
            <SectionSurface as="section" aria-labelledby="writing-history-heading" className="flex min-w-0 flex-col gap-3 p-5 md:p-6">
              <h2 id="writing-history-heading" className="type-heading text-foreground">
                {t('exam.writing.historyTitle')}
              </h2>
              <ul className="flex flex-col divide-y divide-border">
                {props.submissions.slice(0, 5).map((item) => (
                  <li key={item.id} className="flex min-w-0 items-center justify-between gap-3 py-3">
                    <span className="min-w-0 truncate type-label text-foreground">
                      {item.body.slice(0, 60) || t('exam.writing.status.draft')}
                    </span>
                    <Badge variant={item.status === 'graded' ? 'success' : 'secondary'} className="shrink-0">
                      {t(STATUS_LABEL[item.status])}
                    </Badge>
                  </li>
                ))}
              </ul>
            </SectionSurface>
          ) : null}
        </>
      )}
    </FocusPageShell>
  )
}
