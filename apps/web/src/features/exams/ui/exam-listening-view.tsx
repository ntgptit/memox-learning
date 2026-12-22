import { CheckCircle2Icon, ChevronLeftIcon, EyeIcon, EyeOffIcon, MicIcon, RotateCcwIcon, XCircleIcon } from 'lucide-react'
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
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION, FocusPageShell, SectionSurface, StickyBar } from '@/shared/ui'

import { DICTATION_DIFFICULTIES, type DictationDifficulty, type DictationGrade, type DictationLine, type TranscriptLine } from '../domain/listening-intensive'
import type { ListeningMode } from '../hooks/use-listening-intensive'

import { ExamAudio } from './exam-audio'
import { ExamLoadError, ExamRowsSkeleton } from './exam-blocks'

const DIFFICULTY_LABEL: Record<
  DictationDifficulty,
  'exam.listening.difficulty.easy' | 'exam.listening.difficulty.medium' | 'exam.listening.difficulty.hard'
> = {
  easy: 'exam.listening.difficulty.easy',
  medium: 'exam.listening.difficulty.medium',
  hard: 'exam.listening.difficulty.hard',
}

const DEFAULT_AUDIO_RATES: readonly number[] = [0.75, 1, 1.25, 1.5]

function blankWidthClass(length: number): string {
  if (length <= 4) return 'w-24'
  if (length <= 6) return 'w-28'
  if (length <= 8) return 'w-32'
  return 'w-40'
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
  audio: {
    mediaId: string
    src: string | undefined
    startSeconds: number | undefined
    rate: number
    rates?: readonly number[]
    onRateChange?: (rate: number) => void
    unavailable?: boolean
    onRetry?: () => void
  } | null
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
  const [localRate, setLocalRate] = useState<number | null>(null)

  const selectedClip = props.clips.find((clip) => clip.id === props.selectedClipId) ?? props.clips[0] ?? null
  const hasMobileClip = selectedClip !== null && props.status === 'ready'
  const topBar = (
    <StickyBar className={cn('top-13 border-border/80 bg-background/92 backdrop-blur-md md:top-16', !hasMobileClip && 'max-md:sr-only')}>
      <div className="mx-auto flex w-full max-w-240 items-center gap-3 px-4 py-2 md:px-6 md:py-3">
        <AppLink to="/exams" aria-label={t('exam.listening.back')} className={cn(buttonVariants({ variant: 'quiet', size: 'icon' }), 'max-md:hidden')}>
          <ChevronLeftIcon aria-hidden="true" />
        </AppLink>
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="truncate type-item text-foreground max-md:sr-only">{t('exam.listening.title')}</h1>
          {!hasMobileClip ? null : (
            <span data-free-name="" className="truncate type-meta text-muted-foreground">{selectedClip.title}</span>
          )}
        </div>
      </div>
    </StickyBar>
  )

  if (props.status === 'loading' || props.status === 'error') {
    return (
      <FocusPageShell slot="exam-listening-shell" width="standard" topBar={topBar} mainClassName="gap-6 pt-6 md:pt-8">
        <SectionSurface className="p-5 md:p-6">
          {props.status === 'error' ? <ExamLoadError title="exam.listening.errorTitle" online={props.online} onRetry={props.onRetry} /> : <ExamRowsSkeleton rows={4} label={t('common.loading')} />}
        </SectionSurface>
      </FocusPageShell>
    )
  }

  const gradeById = new Map((props.grade?.blanks ?? []).map((item) => [item.id, item]))
  const blankNumberById = new Map(props.exercise.flatMap((line) => line.blankIds).map((id, index) => [id, index + 1]))
  const toggleReveal = (index: number) => {
    setRevealedLines((previous) => {
      const next = new Set(previous)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }
  const activeRate = props.audio === null ? 1 : (props.audio.onRateChange !== undefined ? props.audio.rate : (localRate ?? props.audio.rate))

  return (
    <FocusPageShell slot="exam-listening-shell" width="standard" topBar={topBar} mainClassName="gap-6 pt-6 pb-10 md:pt-8 md:pb-12">
      {props.status === 'empty' || props.clips.length === 0 ? (
        <SectionSurface density="flush" className="px-2 md:p-4">
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-LIST-EMPTY']} seed="ST-C-EXAM-LISTENING-EMPTY" className="size-24" />
              </EmptyMedia>
              <EmptyTitle>{t('exam.listening.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{glueLastWord(t('exam.listening.emptyBody'))}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>{t('exam.listening.back')}</AppLink>
            </EmptyContent>
          </Empty>
        </SectionSurface>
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
                {props.clips.map((clip) => <SelectItem key={clip.id} value={clip.id}>{clip.title}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : null}

          {props.audio === null ? null : (
            <ExamAudio
              key={`${props.selectedClipId ?? props.audio.mediaId}:${props.audio.startSeconds ?? 0}`}
              src={props.audio.src}
              startSeconds={props.audio.startSeconds}
              rate={activeRate}
              rates={props.audio.rates ?? DEFAULT_AUDIO_RATES}
              onRateChange={props.audio.onRateChange ?? setLocalRate}
              playVariant="secondary"
              autoplay={false}
              allowScrub
              allowLoop
              unavailable={props.audio.unavailable}
              onRetry={props.audio.onRetry}
            />
          )}

          <SectionSurface density="compact" data-filter-bar="" className="flex min-w-0 flex-col gap-2.5 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-3.5">
            <div className="-my-1 w-full scrollbar-none overflow-x-auto py-1 sm:max-w-md sm:flex-1">
              <Tabs value={props.mode} onValueChange={(value: ListeningMode) => props.onModeChange(value)} className="w-full">
                <TabsList className="grid w-max min-w-full grid-flow-col auto-cols-fr">
                  <TabsTrigger value="dictation">{t('exam.listening.tabDictation')}</TabsTrigger>
                  <TabsTrigger value="shadowing">{t('exam.listening.tabShadowing')}</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            {props.mode === 'dictation' ? (
              <div className="-my-1 w-full scrollbar-none overflow-x-auto py-1 sm:w-56">
                <Tabs value={props.difficulty} onValueChange={(value: DictationDifficulty) => props.onDifficultyChange(value)} className="w-full">
                  <TabsList aria-label={t('exam.listening.difficultyLabel')} className="grid w-max min-w-full grid-flow-col auto-cols-fr">
                    {DICTATION_DIFFICULTIES.map((level) => <TabsTrigger key={level} value={level}>{t(DIFFICULTY_LABEL[level])}</TabsTrigger>)}
                  </TabsList>
                </Tabs>
              </div>
            ) : null}
          </SectionSurface>

          {props.mode === 'dictation' ? (
            <SectionSurface as="section" radius="lg" className="flex min-w-0 flex-col gap-5 p-3.5 sm:p-5 md:p-7">
              {props.grade === null ? null : (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduced ? 0 : 0.2 }}
                  className="flex flex-col gap-2 rounded-2xl border border-border bg-surface-tint p-4"
                >
                  <span className="type-label text-foreground">
                    {t('exam.listening.dictationScore', { correct: props.grade.correctCount, total: props.grade.total, percent: props.grade.accuracyPercent })}
                  </span>
                  <Progress
                    value={props.grade.accuracyPercent}
                    size="sm"
                    aria-label={t('exam.listening.dictationScore', { correct: props.grade.correctCount, total: props.grade.total, percent: props.grade.accuracyPercent })}
                  />
                </motion.div>
              )}

              <div className="flex flex-col divide-y divide-border">
                {props.exercise.map((line) => {
                  const hasSpeakers = props.exercise.some((entry) => entry.speaker !== null)
                  return (
                    <div key={line.index} className="flex min-w-0 items-start gap-3 py-3 first:pt-0 last:pb-0">
                      {hasSpeakers ? (
                        <div className="flex min-h-11 min-w-14 shrink-0 items-center">
                          {line.speaker === null ? null : (
                            <Badge variant="secondary" className="min-w-14 shrink-0 justify-center">
                              {line.speaker}
                            </Badge>
                          )}
                        </div>
                      ) : null}
                      <div lang="ko" className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
                        {line.tokens.map((token, idx) => {
                          if (token.kind === 'text') return <span key={idx} className="break-keep type-body text-foreground">{token.text}</span>
                          const currentNumber = blankNumberById.get(token.id) ?? 1
                          const result = gradeById.get(token.id)
                          const typed = props.answers[token.id] ?? ''
                          const widthCls = blankWidthClass(Math.max([...token.answer].length, [...typed].length))
                          return (
                            <span key={token.id} className="inline-flex max-w-full flex-wrap items-center gap-1.5 align-middle">
                              <label className="relative inline-flex min-h-11 max-w-full items-center gap-1 align-middle">
                                <Input
                                  size="inline"
                                  tone={result?.correct ? 'valid' : 'default'}
                                  lang="ko"
                                  value={typed}
                                  onChange={(event) => props.onAnswerChange(token.id, event.target.value)}
                                  placeholder={t('exam.listening.blankPlaceholder', { number: currentNumber })}
                                  aria-label={t('exam.listening.blankAria', { number: currentNumber })}
                                  aria-invalid={result !== undefined && !result.correct}
                                  className={cn('min-w-24 max-w-full text-center', widthCls)}
                                />
                                {result?.correct ? <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0 text-success" /> : null}
                              </label>
                              {result !== undefined && !result.correct ? (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-destructive-muted px-2 py-0.5 type-meta text-destructive">
                                  <XCircleIcon aria-hidden="true" className="size-3.5 shrink-0" />
                                  {t('exam.listening.expectedWord', { word: result.expected })}
                                </span>
                              ) : null}
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>

              <ActionGroup className="w-full min-w-0 gap-2 sm:gap-3">
                <Button onClick={props.onCheck} className="grow sm:grow-0">{t('exam.listening.check')}</Button>
                <Button variant="outline" onClick={props.onReset} className="grow sm:grow-0">
                  <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                  {t('exam.listening.reset')}
                </Button>
              </ActionGroup>
            </SectionSurface>
          ) : (
            <section className="flex min-w-0 flex-col gap-4">
              <p className="text-pretty type-meta text-muted-foreground">{glueLastWord(t('exam.listening.shadowHint'))}</p>
              {props.lines.map((line) => {
                const revealed = revealedLines.has(line.index)
                const count = props.shadowCounts[line.index] ?? 0
                const hasSpeakers = props.lines.some((entry) => entry.speaker !== null)
                return (
                  <SectionSurface as="article" key={line.index} radius="lg" className="flex min-w-0 flex-col gap-3 p-4 md:p-5">
                    <div className="flex min-w-0 items-start gap-3">
                      {hasSpeakers ? (
                        <div className="flex min-h-7 min-w-14 shrink-0 items-center">
                          {line.speaker === null ? null : (
                            <Badge variant="exam" className="min-w-14 shrink-0 justify-center">
                              {line.speaker}
                            </Badge>
                          )}
                        </div>
                      ) : null}
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <p lang="ko" className={cn('min-w-0 break-keep type-body text-foreground transition', !revealed && 'blur-sm select-none')}>
                          {line.text}
                        </p>
                        {count > 0 ? (
                          <div>
                            <Badge variant="success">{t('exam.listening.shadowCount', { count })}</Badge>
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <ActionGroup className="w-full min-w-0 gap-2.5 sm:w-auto sm:self-end">
                      <Button variant="outline" size="sm" onClick={() => toggleReveal(line.index)} className="grow sm:grow-0">
                        {revealed ? <EyeOffIcon data-icon="inline-start" aria-hidden="true" /> : <EyeIcon data-icon="inline-start" aria-hidden="true" />}
                        {t(revealed ? 'exam.listening.hideLine' : 'exam.listening.revealLine')}
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => props.onMarkShadowed(line.index)} className="grow sm:grow-0">
                        <MicIcon data-icon="inline-start" aria-hidden="true" />
                        {t('exam.listening.markShadowed')}
                      </Button>
                    </ActionGroup>
                  </SectionSurface>
                )
              })}
            </section>
          )}
        </>
      )}
    </FocusPageShell>
  )
}
