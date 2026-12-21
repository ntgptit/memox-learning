import { useEffect, useMemo, useRef, useState } from 'react'

import { EXAM_AUDIO_RATES } from '@/features/preferences'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import { reportQuestionIssue, type QuestionReportReason } from '../data/exam-reports'
import { formatClock, type ClockUrgency } from '../domain/exam-clock'
import { isEliminated } from '../domain/exam-annotations'
import { adjacentStepIndex, hasAnswer, stepAudio, visibleStepIndices, type AnswerValue } from '../domain/exam-model'
import { strictAudioPlayLimit } from '../domain/strict-mock'
import { AttemptKeys } from '../hooks/attempt-keys'
import { pruneAttemptAnnotations, useExamAnnotations } from '../hooks/use-exam-annotations'
import { useAttemptDeadline } from '../hooks/use-attempt-deadline'
import { useAttemptTimer, type TimerDisplay } from '../hooks/use-attempt-timer'
import { useExamBackend } from '../hooks/use-exam-backend'
import { useExamAttempt } from '../hooks/use-exam-attempt'
import { clearPracticeTime } from '../hooks/use-practice-clock'
import { useExamPreferences } from '../hooks/use-exam-preferences'
import { useExamRoutes, type ExamLink } from '../hooks/use-exam-routes'
import { useMediaRead } from '../hooks/use-media-urls'
import type { AudioStatus } from '../ui/exam-audio'
import { ExamAttemptView, type SaveState } from '../ui/exam-attempt-view'
import type { PaletteCell } from '../ui/exam-palette'
import { scopeLine, SKILL_LABEL } from '../ui/use-exam-text'
import { ExamMediaProvider } from '../ui/exam-picture'

const SAVING_SHOWN_AFTER_MS = 350
const AUDIO_WAIT_LIMIT_MS = 30_000
const AUTO_ADVANCE_DELAY_MS = 280

interface ExamAttemptScreenProps {
  attemptId: string
  onNavigate: (link: ExamLink, replace?: boolean) => void
}

export function ExamAttemptScreen(props: ExamAttemptScreenProps) {
  const [run, setRun] = useState(0)
  return <AttemptScreen key={run} {...props} onRetry={() => setRun((count) => count + 1)} />
}

function AttemptScreen({ attemptId, onNavigate, onRetry }: ExamAttemptScreenProps & { onRetry: () => void }) {
  const t = useT()
  const online = useOnlineStatus()
  const routes = useExamRoutes()
  const attempt = useExamAttempt(attemptId)
  const { preferences, save: savePreference } = useExamPreferences()
  const annotations = useExamAnnotations(attemptId)
  const autoAdvanceTimer = useRef<number | null>(null)
  const payload = attempt.load.status === 'ready' ? attempt.load.payload : null
  const info = payload?.attempt ?? null
  const media = useMediaRead(payload?.groups ?? null, { trial: info?.trial === true })
  const [checkError, setCheckError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [markError, setMarkError] = useState(false)
  const [savingShown, setSavingShown] = useState(false)
  const [confirm, setConfirm] = useState<'submit' | 'exit' | null>(null)
  const [audioStatus, setAudioStatus] = useState<{ mediaId: string; status: AudioStatus } | null>(null)
  const [audioTimedOutId, setAudioTimedOutId] = useState<string | null>(null)

  const step = attempt.steps[attempt.index] ?? null
  const audio = step === null ? null : stepAudio(step)
  const audioId = audio?.media.id ?? null
  const audioFailed = audio !== null && audioStatus !== null && audioStatus.mediaId === audio.media.id && audioStatus.status === 'failed'
  const audioReady = audio === null || (audioStatus !== null && audioStatus.mediaId === audio.media.id && audioStatus.status === 'ready')
  const audioWaiting = audio !== null && !audioReady && !audioFailed && audioTimedOutId !== audioId

  useEffect(() => {
    if (!audioWaiting || audioId === null) return
    const timer = window.setTimeout(() => setAudioTimedOutId(audioId), AUDIO_WAIT_LIMIT_MS)
    return () => window.clearTimeout(timer)
  }, [audioWaiting, audioId])

  useEffect(
    () => () => {
      if (autoAdvanceTimer.current !== null) window.clearTimeout(autoAdvanceTimer.current)
    },
    [],
  )

  const running = info !== null && attempt.closed === null
  const cancelAutoAdvance = () => {
    if (autoAdvanceTimer.current !== null) {
      window.clearTimeout(autoAdvanceTimer.current)
      autoAdvanceTimer.current = null
    }
  }
  const saveActiveTimeNow = useRef<() => Promise<void> | void>(() => undefined)
  const submit = () => {
    cancelAutoAdvance()
    setSubmitError(null)
    Promise.resolve(saveActiveTimeNow.current())
      .catch(() => undefined)
      .then(() => attempt.submit())
      .then(() => {
        pruneAttemptAnnotations(attemptId)
        clearPracticeTime(attemptId)
      })
      .catch(() => setSubmitError(t('exam.attempt.submitFailed')))
  }
  const deadline = useAttemptDeadline(attemptId, info)
  const backend = useExamBackend()
  const timer = useAttemptTimer({
    info,
    offsetMs: attempt.clockOffsetMs,
    running,
    paused: audioWaiting,
    deadlineAt: deadline.deadlineAt,
    onTimeUp: submit,
    onPauseEnd: deadline.extendBy,
    saveActiveTime: (activeMs) => backend?.saveActiveTime?.(attemptId, activeMs).catch(() => undefined),
  })
  useEffect(() => {
    saveActiveTimeNow.current = timer.saveActiveTimeNow
  })
  const rules = timer.rules

  const { setTimePaused } = attempt
  useEffect(() => {
    setTimePaused(audioWaiting)
  }, [setTimePaused, audioWaiting])

  useEffect(() => {
    if (attempt.closed !== null) onNavigate(routes.result(attemptId), true)
  }, [attempt.closed, attemptId, onNavigate, routes])

  useEffect(() => {
    if (attempt.pendingCount === 0) return
    const timer = window.setTimeout(() => setSavingShown(true), SAVING_SHOWN_AFTER_MS)
    return () => {
      window.clearTimeout(timer)
      setSavingShown(false)
    }
  }, [attempt.pendingCount])

  const local = step === null ? null : attempt.answerOf(step.question.ref)
  const mark = step === null ? undefined : attempt.markOf(step.question.ref)
  const visibleIndices = useMemo(() => visibleStepIndices(attempt.steps, attempt.index), [attempt.steps, attempt.index])
  const prevIndex = adjacentStepIndex(attempt.steps, attempt.index, -1)
  const nextIndex = adjacentStepIndex(attempt.steps, attempt.index, 1)
  const visibleQuestions = visibleIndices.flatMap((idx) => {
    const item = attempt.steps[idx]
    if (item === undefined) return []
    const itemAnswer = attempt.answerOf(item.question.ref)
    const itemMark = attempt.markOf(item.question.ref)
    return [{ step: item, answer: itemAnswer.answer, checked: itemAnswer.checked, isCorrect: itemAnswer.isCorrect, revealed: itemAnswer.revealed, bookmarked: itemMark?.bookmarked === true, note: itemMark?.note ?? '' }]
  })
  const ordinalOf = (ref: string | undefined) => (ref === undefined ? 0 : attempt.steps.findIndex((candidate) => candidate.question.ref === ref) + 1)
  const firstOrdinal = ordinalOf(visibleQuestions[0]?.step.question.ref)
  const lastOrdinal = ordinalOf(visibleQuestions[visibleQuestions.length - 1]?.step.question.ref)
  const rangeNumber = firstOrdinal === 0 ? undefined : lastOrdinal > firstOrdinal ? `${firstOrdinal}–${lastOrdinal}` : firstOrdinal
  const cells = useMemo<PaletteCell[]>(
    () =>
      attempt.steps.map((candidate) => {
        const answer = attempt.answerOf(candidate.question.ref)
        const state = answer.isCorrect === true ? 'right' : answer.isCorrect === false ? 'wrong' : hasAnswer(answer.answer) ? 'answered' : 'empty'
        return { number: candidate.question.number, state, bookmarked: attempt.markOf(candidate.question.ref)?.bookmarked === true }
      }),
    [attempt],
  )

  const setMark = (targetRef: string | undefined, bookmarked: boolean, note: string) => {
    const ref = targetRef ?? step?.question.ref
    if (ref === undefined) return Promise.resolve()
    setMarkError(false)
    return attempt.setMark(ref, bookmarked, note).catch((error: unknown) => {
      setMarkError(true)
      throw error
    })
  }

  const save: SaveState =
    attempt.pendingCount === 0 || !savingShown ? { status: 'saved' } : online ? { status: 'saving', count: attempt.pendingCount } : { status: 'unsaved', count: attempt.pendingCount }
  const nextRate = EXAM_AUDIO_RATES[(EXAM_AUDIO_RATES.indexOf(preferences.audioRate) + 1) % EXAM_AUDIO_RATES.length] ?? 1
  const inputLocked = attempt.submitting || timer.timedOut
  const part = info?.skill ?? null

  const handleCheck = (targetRef?: string) => {
    setMarkError(false)
    setCheckError(null)
    attempt.check(targetRef).catch(() => setCheckError(online ? t('exam.attempt.checkFailed') : t('exam.attempt.checkOffline')))
  }

  const handleReport = async (questionRef: string, reason: QuestionReportReason, detail: string) => {
    const client = getSupabaseClient()
    if (client === null || info === null) throw new Error('cannot report without a connection')
    await reportQuestionIssue(client, { versionId: info.versionId, questionRef, reason, detail })
  }

  const navigateTo = (targetIndex: number) => {
    cancelAutoAdvance()
    attempt.goTo(targetIndex)
  }
  const answerQuestion = (answer: AnswerValue | null, targetRef?: string) => {
    const ref = targetRef ?? step?.question.ref
    if (ref === undefined) return
    cancelAutoAdvance()
    attempt.select(ref, answer)
    if (
      running &&
      !inputLocked &&
      rules.interaction === 'save' &&
      preferences.autoAdvance &&
      visibleQuestions.length === 1 &&
      step?.question.type === 'mcq' &&
      typeof answer === 'number' &&
      nextIndex !== null
    ) {
      autoAdvanceTimer.current = window.setTimeout(() => {
        autoAdvanceTimer.current = null
        attempt.goTo(nextIndex)
      }, AUTO_ADVANCE_DELAY_MS)
    }
  }
  const answerByDigit = (position: number) => {
    if (step === null || step.question.type !== 'mcq' || position > step.question.options.length) return
    if (isEliminated(annotations.annotations, step.question.ref, position)) return
    answerQuestion(position)
  }

  return (
    <ExamMediaProvider status={media.status} retry={media.retry}>
      <AttemptKeys
        enabled={running && !inputLocked && confirm === null}
        onDigit={answerByDigit}
        onPrimary={() => (rules.interaction === 'check' && local !== null && !local.checked ? handleCheck() : nextIndex !== null && navigateTo(nextIndex))}
        onPrevious={() => prevIndex !== null && navigateTo(prevIndex)}
        onNext={() => nextIndex !== null && navigateTo(nextIndex)}
        onFlag={() => void setMark(undefined, mark?.bookmarked !== true, mark?.note ?? '').catch(() => undefined)}
        onExit={() => setConfirm('exit')}
      />
      <ExamAttemptView
        status={attempt.load.status}
        errorReason={attempt.load.status === 'error' ? attempt.load.reason : undefined}
        online={online}
        onRetry={onRetry}
        trialScope={info?.trial === true ? t('exam.trial.scope', { scope: scopeLine(t, info.mode, info.skill) }) : null}
        mode={info?.mode ?? 'mock'}
        interaction={rules.interaction}
        locked={inputLocked}
        confirm={confirm}
        onConfirmChange={setConfirm}
        top={{
          title: payload?.exam.title ?? '',
          part: part === null ? null : t(SKILL_LABEL[part]),
          clock: clockOf(t, timer.display),
          submitting: attempt.submitting,
        }}
        menu={{
          audio: audio === null ? null : { autoplay: preferences.audioAutoplay, onToggleAutoplay: () => savePreference('exam.audio_autoplay', !preferences.audioAutoplay), nextRate, onNextRate: () => savePreference('exam.audio_rate', nextRate) },
          autoAdvance: rules.interaction === 'save' ? { checked: preferences.autoAdvance, onToggle: () => savePreference('exam.auto_advance', !preferences.autoAdvance) } : null,
        }}
        question={
          step === null || local === null
            ? null
            : { step, answer: local.answer, checked: local.checked, isCorrect: local.isCorrect, revealed: local.revealed, bookmarked: mark?.bookmarked === true, note: mark?.note ?? '' }
        }
        questions={visibleQuestions.length > 1 ? visibleQuestions : undefined}
        index={attempt.index}
        total={attempt.steps.length}
        canPrevious={prevIndex !== null}
        canNext={nextIndex !== null}
        position={rangeNumber === undefined ? undefined : t('exam.attempt.position', { number: rangeNumber, total: attempt.steps.length })}
        cells={cells}
        paletteHeading={t('exam.palette.title')}
        summary={t('exam.palette.summary', { answered: attempt.counts.answered, total: attempt.counts.total })}
        onGoTo={navigateTo}
        onPrevious={() => prevIndex !== null && navigateTo(prevIndex)}
        onNext={() => nextIndex !== null && navigateTo(nextIndex)}
        onAnswer={answerQuestion}
        onReportQuestion={info?.trial === true ? undefined : handleReport}
        annotations={{
          data: annotations.annotations,
          onToggleEliminated: annotations.toggleEliminated,
          onAddHighlight: annotations.addHighlight,
          onRemoveHighlight: annotations.removeHighlight,
        }}
        onToggleBookmark={(targetRef) => {
          const ref = targetRef ?? step?.question.ref
          if (ref === undefined) return
          const targetMark = attempt.markOf(ref)
          void setMark(ref, targetMark?.bookmarked !== true, targetMark?.note ?? '').catch(() => undefined)
        }}
        onSaveNote={(note, targetRef) => {
          const ref = targetRef ?? step?.question.ref
          const targetMark = ref === undefined ? undefined : attempt.markOf(ref)
          return setMark(ref, targetMark?.bookmarked === true, note)
        }}
        onCheck={handleCheck}
        checking={attempt.checking}
        checkingRef={attempt.checkingRef}
        checkError={markError ? t('exam.mark.failed') : checkError}
        save={save}
        warning={timer.timeUp ? t('exam.attempt.timeUp') : timer.warningMs === null ? null : t('exam.attempt.warning', { minutes: Math.round(timer.warningMs / 60_000) })}
        mediaUrls={media.urls}
        audio={
          audio === null
            ? null
            : {
                mediaId: audio.media.id,
                src: media.urls[audio.media.id],
                startSeconds: audio.startSeconds,
                resumeSeconds: attempt.audioPositionOf(audio.media.id),
                rate: preferences.audioRate,
                rates: EXAM_AUDIO_RATES,
                onRateChange: (rate) => savePreference('exam.audio_rate', rate),
                autoplay: preferences.audioAutoplay,
                allowScrub: info?.mode === 'practice',
                allowLoop: info?.mode === 'practice',
                playLimit: strictAudioPlayLimit(info?.mode ?? 'mock', rules.strictAudio),
                playStorageKey: rules.strictAudio ? `${attemptId}:${audio.media.id}` : undefined,
                unavailable: media.status !== 'loading',
                onRetry: media.retry,
                onStatusChange: (status) => setAudioStatus({ mediaId: audio.media.id, status }),
                onDurationReady: (durationSeconds) => {
                  if (step?.group.skill === 'listening') deadline.fitAudio(durationSeconds)
                },
                onPositionChange: (seconds, immediate) => attempt.saveAudioPosition(audio.media.id, seconds, immediate),
              }
        }
        unanswered={attempt.counts.total - attempt.counts.answered}
        onSubmitConfirmed={submit}
        submitError={submitError}
        onExitConfirmed={() => {
          const target = info === null ? routes.fallback : routes.exam(info.examId, 'attempt')
          const pending = attempt.prepareExit()
          if (pending !== undefined) void pending.finally(() => onNavigate(target))
          else onNavigate(target)
        }}
      />
    </ExamMediaProvider>
  )
}

function clockOf(t: ReturnType<typeof useT>, display: TimerDisplay | null): { text: string; label: string; urgency: ClockUrgency } | null {
  if (display === null) return null
  if (display.kind === 'untimed') return { text: t('exam.attempt.untimed'), label: t('exam.attempt.untimed'), urgency: 'normal' }
  if (display.kind === 'overtime') return { text: `+${formatClock(display.ms)}`, label: t('exam.attempt.overtime'), urgency: 'last' }
  return { text: formatClock(display.ms, 'up'), label: t('exam.attempt.timeLeft'), urgency: display.urgency }
}
