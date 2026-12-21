import { useCallback, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import type { ExamBackend } from '../data/exam-backend'
import type { CoachLocale } from '../data/exam-coach'
import { reportQuestionIssue, type QuestionReportReason } from '../data/exam-reports'
import { questionSteps, stepAudio, visibleStepIndices } from '../domain/exam-model'
import { countOutcomes, outcomeOf, type ReviewFilter } from '../domain/result-summary'
import { useExamCoach } from '../hooks/use-exam-coach'
import { useExamPreferences } from '../hooks/use-exam-preferences'
import { useExamRead } from '../hooks/use-exam-read'
import { useExamRoutes } from '../hooks/use-exam-routes'
import { useMediaRead } from '../hooks/use-media-urls'
import { useQuestionMarks } from '../hooks/use-question-marks'
import { useVocabBridge } from '../hooks/use-vocab-bridge'
import type { PaletteCell } from '../ui/exam-palette'
import { ExamReviewView } from '../ui/exam-review-view'
import { scopeLine, SKILL_LABEL } from '../ui/use-exam-text'
import { ExamMediaProvider } from '../ui/exam-picture'

import { reviewPlace } from './exam-review-model'

export interface ExamReviewScreenProps {
  attemptId: string
  q: number | undefined
  filter: ReviewFilter
  onPlace: (place: { q?: number; filter: ReviewFilter }) => void
  contained?: boolean
}

export function ExamReviewScreen({ attemptId, q, filter, onPlace, contained }: ExamReviewScreenProps) {
  const t = useT()
  const intl = useIntl()
  const coachLocale: CoachLocale = intl.locale.startsWith('ko') ? 'ko' : intl.locale.startsWith('en') ? 'en' : 'vi'
  const online = useOnlineStatus()
  const routes = useExamRoutes()
  const { preferences } = useExamPreferences()
  const read = useCallback((backend: ExamBackend) => backend.getResult(attemptId), [attemptId])
  const { state, reload } = useExamRead(read, 'the review')
  const result = state.status === 'ready' ? state.value : null
  const { markOf, setMark } = useQuestionMarks(result?.attempt.versionId ?? null, result?.marks ?? null)
  const vocab = useVocabBridge(result?.attempt.trial === true ? null : (result?.attempt.versionId ?? null))
  const coach = useExamCoach(result?.attempt.trial === true ? null : attemptId, coachLocale)
  const media = useMediaRead(result?.groups ?? null, { trial: result?.attempt.trial === true })
  const [markError, setMarkError] = useState<string | null>(null)

  const steps = useMemo(() => (result === null ? [] : questionSteps(result.groups)), [result])
  const graded = useMemo(() => new Map((result?.questions ?? []).map((question) => [question.ref, question])), [result])
  const bookmarked = useMemo(() => new Set(steps.filter((step) => markOf(step.question.ref)?.bookmarked === true).map((step) => step.question.number)), [steps, markOf])
  const questions = result?.questions ?? []
  const place = reviewPlace(questions, filter, bookmarked, q)
  const number = place.numbers[place.position]
  const index = steps.findIndex((step) => step.question.number === number)
  const step = steps[index] ?? null
  const question = step === null ? undefined : graded.get(step.question.ref)
  const mark = step === null ? undefined : markOf(step.question.ref)
  const keptSet = useMemo(() => new Set(place.numbers), [place.numbers])
  const visibleQuestions = useMemo(() => {
    if (index < 0) return []
    return visibleStepIndices(steps, index).flatMap((idx) => {
      const candidate = steps[idx]
      if (candidate === undefined || !keptSet.has(candidate.question.number)) return []
      const gradedItem = graded.get(candidate.question.ref)
      if (gradedItem === undefined) return []
      const itemMark = markOf(candidate.question.ref)
      return [
        {
          step: candidate,
          answer: gradedItem.answer,
          right: gradedItem.rightAnswer,
          correct: outcomeOf(gradedItem) === 'correct',
          explanation: gradedItem.explanation,
          transcript: result?.transcripts[candidate.group.ref] ?? '',
          bookmarked: itemMark?.bookmarked === true,
          note: itemMark?.note ?? '',
        },
      ]
    })
  }, [graded, index, keptSet, markOf, result, steps])
  const visibleNumbers = new Set(visibleQuestions.map((item) => item.step.question.number))
  const firstPos = place.numbers.findIndex((num) => visibleNumbers.has(num))
  const lastPos = place.numbers.reduce((last, num, pos) => (visibleNumbers.has(num) ? pos : last), -1)
  const prevNumber = firstPos > 0 ? place.numbers[firstPos - 1] : undefined
  const nextNumber = lastPos >= 0 && lastPos + 1 < place.numbers.length ? place.numbers[lastPos + 1] : undefined
  const counts = { ...countOutcomes(questions), bookmarked: bookmarked.size }
  const cells: PaletteCell[] = steps.map((candidate) => {
    const gradedQuestion = graded.get(candidate.question.ref)
    const outcome = gradedQuestion === undefined ? 'unanswered' : outcomeOf(gradedQuestion)
    return { number: candidate.question.number, state: outcome === 'correct' ? 'right' : outcome === 'wrong' ? 'wrong' : 'empty', bookmarked: bookmarked.has(candidate.question.number) }
  })
  const audio = step === null ? null : stepAudio(step)
  const save = (targetRef: string | undefined, bookmark: boolean, note: string) => {
    const ref = targetRef ?? step?.question.ref
    if (ref === undefined) return Promise.resolve()
    setMarkError(null)
    return setMark(ref, bookmark, note).catch((error: unknown) => {
      setMarkError(t('exam.mark.failed'))
      throw error
    })
  }
  const attempt = result?.attempt ?? null
  const handleReport = async (questionRef: string, reason: QuestionReportReason, detail: string) => {
    const client = getSupabaseClient()
    if (client === null || attempt === null) throw new Error('cannot report without a connection')
    await reportQuestionIssue(client, { versionId: attempt.versionId, questionRef, reason, detail })
  }

  return (
    <ExamMediaProvider status={media.status} retry={media.retry}>
      <ExamReviewView
        status={state.status}
        online={online}
        onRetry={reload}
        title={result?.exam.title ?? ''}
        part={attempt?.skill == null ? null : t(SKILL_LABEL[attempt.skill])}
        trialScope={attempt?.trial === true ? t('exam.trial.scope', { scope: scopeLine(t, attempt.mode, attempt.skill) }) : null}
        toResult={routes.result(attemptId)}
        filter={filter}
        counts={counts}
        onFilterChange={(next) => onPlace({ q: number, filter: next })}
        question={
          step === null || question === undefined
            ? null
            : {
                step,
                answer: question.answer,
                right: question.rightAnswer,
                correct: outcomeOf(question) === 'correct',
                explanation: question.explanation,
                transcript: result?.transcripts[step.group.ref] ?? '',
                bookmarked: mark?.bookmarked === true,
                note: mark?.note ?? '',
              }
        }
        questions={visibleQuestions.length > 1 ? visibleQuestions : undefined}
        position={place.position}
        kept={place.numbers.length}
        canPrevious={prevNumber !== undefined}
        canNext={nextNumber !== undefined}
        onMove={(delta) => {
          const target = delta < 0 ? prevNumber : nextNumber
          if (target !== undefined) onPlace({ q: target, filter })
        }}
        cells={cells}
        current={index}
        onJump={(target) => onPlace({ q: steps[target]?.question.number, filter: 'all' })}
        onToggleBookmark={(targetRef) => {
          const ref = targetRef ?? step?.question.ref
          if (ref === undefined) return
          const targetMark = markOf(ref)
          void save(ref, targetMark?.bookmarked !== true, targetMark?.note ?? '').catch(() => undefined)
        }}
        onSaveNote={(note, targetRef) => {
          const ref = targetRef ?? step?.question.ref
          const targetMark = ref === undefined ? undefined : markOf(ref)
          return save(ref, targetMark?.bookmarked === true, note)
        }}
        onReportQuestion={attempt?.trial === true ? undefined : handleReport}
        markError={markError}
        mediaUrls={media.urls}
        audio={audio === null ? null : { mediaId: audio.media.id, src: media.urls[audio.media.id], startSeconds: audio.startSeconds, rate: preferences.audioRate, unavailable: media.status !== 'loading', onRetry: media.retry }}
        vocab={attempt?.trial === true || vocab.pair === null ? null : { decks: vocab.decks, saving: vocab.saving, lookup: vocab.lookup, saveToSrs: vocab.saveToSrs }}
        coach={attempt?.trial === true ? null : { quota: coach.quota, entryOf: coach.entryOf, explain: coach.explain }}
        contained={contained}
      />
    </ExamMediaProvider>
  )
}
