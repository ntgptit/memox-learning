import { CheckCircle2Icon, ChevronLeftIcon, EyeIcon, EyeOffIcon, HeadphonesIcon, MicIcon, RotateCcwIcon, XCircleIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, StickyBar } from '@/shared/ui'

import { DICTATION_DIFFICULTIES, type DictationDifficulty, type DictationGrade, type DictationLine, type TranscriptLine } from '../domain/listening-intensive'
import type { ListeningMode } from '../hooks/use-listening-intensive'

import { ExamAudio } from './exam-audio'
import { EXAM_BENTO_CARD, EXAM_CARD_SURFACE, EXAM_PAGE_SHELL, ExamFramedRowsSkeleton, ExamLoadError } from './exam-blocks'

const DIFFICULTY_LABEL: Record<
  DictationDifficulty,
  'exam.listening.difficulty.easy' | 'exam.listening.difficulty.medium' | 'exam.listening.difficulty.hard'
> = {
  easy: 'exam.listening.difficulty.easy',
  medium: 'exam.listening.difficulty.medium',
  hard: 'exam.listening.difficulty.hard',
}

export interface ListeningClipSummary {
  id: string
  title: string
}

export interface ExamListeningViewProps {
  status: 'loading' | 'error' | 'empty' | 'ready'
  online: boolean
  onRetry: () => void
  clips: readonly ListeningClipSummary[]
  selectedClipId: string | null
  onSelectClip: (clipId: string) => void
  audio: { mediaId: string; src: string | undefined; startSeconds: number | undefined; rate: number; unavailable?: boolean; onRetry?: () => void } | null
  mode: ListeningMode
  onModeChange: (mode: ListeningMode) => void
  difficulty: DictationDifficulty
  onDifficultyChange: (difficulty: DictationDifficulty) => void
  lines: readonly TranscriptLine[]
  exercise: readonly DictationLine[]
  answers: Readonly<Record<string, string>>
  onAnswerChange: (blankId: string, value: string) => void
  grade: DictationGrade | null
  onCheck: () => void
  onReset: () => void
  shadowCounts: Readonly<Record<number, number>>
  onMarkShadowed: (index: number) => void
}

export function ExamListeningView(props: ExamListeningViewProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const [revealedLines, setRevealedLines] = useState<ReadonlySet<number>>(() => new Set())

  if (props.status === 'loading' || props.status === 'error') {
    return (
      <div className={EXAM_PAGE_SHELL}>
        <div className="mx-auto flex w-full max-w-220 flex-col gap-6 px-4 pt-8 md:px-6">
          {props.status === 'error' ? (
            <ExamLoadError title="exam.listening.errorTitle" online={props.online} onRetry={props.onRetry} />
          ) : (
            <ExamFramedRowsSkeleton count={4} label={t('common.loading')} />
          )}
        </div>
      </div>
    )
  }

  const gradeById = new Map((props.grade?.blanks ?? []).map((item) => [item.id, item]))
  const selectedClip = props.clips.find((clip) => clip.id === props.selectedClipId) ?? props.clips[0] ?? null
  const blankNumberById = new Map(
    props.exercise
      .flatMap((line) => line.blankIds)
      .map((id, index) => [id, index + 1]),
  )

  const toggleReveal = (index: number) => {
    setRevealedLines((previous) => {
      const next = new Set(previous)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  return (
    <div className={EXAM_PAGE_SHELL}>
      <StickyBar className="border-border/80 bg-background/92 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-220 items-center gap-3 px-4 py-3 md:px-6">
          <AppLink to="/exams" aria-label={t('exam.listening.back')} className={buttonVariants({ variant: 'quiet', size: 'icon' })}>
            <ChevronLeftIcon aria-hidden="true" />
          </AppLink>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="truncate type-item text-foreground">{t('exam.listening.title')}</h1>
            {selectedClip === null ? null : <span className="truncate type-meta text-muted-foreground">{selectedClip.title}</span>}
          </div>
        </div>
      </StickyBar>

      <main className="mx-auto flex w-full max-w-220 flex-1 flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
        {props.status === 'empty' || props.clips.length === 0 ? (
          <div className={EXAM_BENTO_CARD}>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <HeadphonesIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('exam.listening.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('exam.listening.emptyBody')}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>
                  {t('exam.listening.back')}
                </AppLink>
              </EmptyContent>
            </Empty>
          </div>
        ) : (
          <>
            {props.clips.length > 1 ? (
              <Select
                value={selectedClip?.id ?? ''}
                onValueChange={(value) => {
                  if (value !== null) {
                    setRevealedLines(new Set())
                    props.onSelectClip(value)
                  }
                }}
              >
                <SelectTrigger aria-label={t('exam.listening.clipSelector')} className="w-full">
                  <SelectValue>{selectedClip?.title}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {props.clips.map((clip) => (
                    <SelectItem key={clip.id} value={clip.id}>
                      {clip.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}

            {props.audio === null ? null : (
              <ExamAudio
                key={`${props.selectedClipId ?? props.audio.mediaId}:${props.audio.startSeconds ?? 0}`}
                src={props.audio.src}
                startSeconds={props.audio.startSeconds}
                rate={props.audio.rate}
                autoplay={false}
                allowScrub
                allowLoop
                unavailable={props.audio.unavailable}
                onRetry={props.audio.onRetry}
              />
            )}

            <div data-filter-bar="" className="flex flex-wrap items-center justify-between gap-3">
              <Tabs value={props.mode} onValueChange={(value: ListeningMode) => props.onModeChange(value)}>
                <TabsList>
                  <TabsTrigger value="dictation">{t('exam.listening.tabDictation')}</TabsTrigger>
                  <TabsTrigger value="shadowing">{t('exam.listening.tabShadowing')}</TabsTrigger>
                </TabsList>
              </Tabs>

              {props.mode === 'dictation' ? (
                <Tabs value={props.difficulty} onValueChange={(value: DictationDifficulty) => props.onDifficultyChange(value)}>
                  <TabsList aria-label={t('exam.listening.difficultyLabel')}>
                    {DICTATION_DIFFICULTIES.map((level) => (
                      <TabsTrigger key={level} value={level}>
                        {t(DIFFICULTY_LABEL[level])}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              ) : null}
            </div>

            {props.mode === 'dictation' ? (
              <section className={cn(EXAM_CARD_SURFACE, 'flex flex-col gap-5')}>
                {props.grade === null ? null : (
                  <motion.div
                    initial={reduced ? false : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduced ? 0 : 0.2 }}
                    className="flex flex-col gap-2 rounded-3xl border border-border bg-surface-tint p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-label text-foreground">
                        {t('exam.listening.dictationScore', {
                          correct: props.grade.correctCount,
                          total: props.grade.total,
                          percent: props.grade.accuracyPercent,
                        })}
                      </span>
                    </div>
                    <Progress
                      value={props.grade.accuracyPercent}
                      size="sm"
                      aria-label={t('exam.listening.dictationScore', {
                        correct: props.grade.correctCount,
                        total: props.grade.total,
                        percent: props.grade.accuracyPercent,
                      })}
                    />
                  </motion.div>
                )}

                <div className="flex flex-col divide-y divide-border">
                  {props.exercise.map((line) => (
                    <div key={line.index} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                      {line.speaker === null ? null : (
                        <div>
                          <Badge variant="secondary">{line.speaker}</Badge>
                        </div>
                      )}
                      <div lang="ko" className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
                        {line.tokens.map((token, idx) => {
                          if (token.kind === 'text') {
                            return (
                              <span key={idx} className="type-body text-foreground">
                                {token.text}
                              </span>
                            )
                          }
                          const currentNumber = blankNumberById.get(token.id) ?? 1
                          const result = gradeById.get(token.id)
                          return (
                            <span key={token.id} className="inline-flex flex-col gap-1">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-2xl',
                                  result !== undefined && (result.correct ? 'bg-success-muted pr-2 text-success' : 'bg-destructive-muted pr-2 text-destructive'),
                                )}
                              >
                                <Input
                                  lang="ko"
                                  value={props.answers[token.id] ?? ''}
                                  onChange={(event) => props.onAnswerChange(token.id, event.target.value)}
                                  placeholder={t('exam.listening.blankPlaceholder')}
                                  aria-label={t('exam.listening.blankAria', { number: currentNumber })}
                                  aria-invalid={result !== undefined && !result.correct}
                                  className="w-36"
                                />
                                {result === undefined ? null : result.correct ? (
                                  <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0 text-success" />
                                ) : (
                                  <XCircleIcon aria-hidden="true" className="size-4 shrink-0 text-destructive" />
                                )}
                              </span>
                              {result !== undefined && !result.correct ? (
                                <span className="type-meta text-destructive">
                                  {t('exam.listening.expectedWord', { word: result.expected })}
                                </span>
                              ) : null}
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <ActionGroup>
                  <Button size="lg" onClick={props.onCheck}>
                    {t('exam.listening.check')}
                  </Button>
                  <Button variant="outline" size="lg" onClick={props.onReset}>
                    <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                    {t('exam.listening.reset')}
                  </Button>
                </ActionGroup>
              </section>
            ) : (
              <section className="flex flex-col gap-4">
                <p className="type-meta text-muted-foreground">{t('exam.listening.shadowHint')}</p>
                {props.lines.map((line) => {
                  const revealed = revealedLines.has(line.index)
                  const count = props.shadowCounts[line.index] ?? 0
                  return (
                    <article key={line.index} className="flex flex-col gap-3 rounded-3xl border border-border bg-surface-raised p-5 shadow-card-rest">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {line.speaker === null ? null : <Badge variant="exam">{line.speaker}</Badge>}
                          {count > 0 ? <Badge variant="success">{t('exam.listening.shadowCount', { count })}</Badge> : null}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" onClick={() => toggleReveal(line.index)}>
                            {revealed ? <EyeOffIcon data-icon="inline-start" aria-hidden="true" /> : <EyeIcon data-icon="inline-start" aria-hidden="true" />}
                            {t(revealed ? 'exam.listening.hideLine' : 'exam.listening.revealLine')}
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => props.onMarkShadowed(line.index)}>
                            <MicIcon data-icon="inline-start" aria-hidden="true" />
                            {t('exam.listening.markShadowed')}
                          </Button>
                        </div>
                      </div>
                      <p lang="ko" className={cn('type-body text-foreground transition', !revealed && 'blur-sm select-none')}>
                        {line.text}
                      </p>
                    </article>
                  )
                })}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}
