import { useEffect, useMemo, useRef, useState } from 'react'
import { createStore } from 'zustand'

import { EXAM_AUDIO_RATES } from '@/features/preferences'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useLeaveGuard } from '@/shared/hooks/use-leave-guard'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import { reportQuestionIssue, type QuestionReportReason } from '../data/exam-reports'
import { attemptRulesOf } from '../domain/attempt-settings'
import { isEliminated } from '../domain/exam-annotations'
import { adjacentStepIndex, autoAdvanceIndex, hasAnswer, recordingStartSeconds, stepAudio, visibleStepIndices, type AnswerValue } from '../domain/exam-model'
import { AttemptKeys } from '../hooks/attempt-keys'
import { pruneAttemptAnnotations, useExamAnnotations } from '../hooks/use-exam-annotations'
import { useAttemptDeadline } from '../hooks/use-attempt-deadline'
import { TIMER_RUNNING } from '../hooks/use-attempt-timer'
import { useAudioWait } from '../hooks/use-audio-wait'
import { useExamDevice } from '../hooks/use-exam-device'
import { useExamBackend } from '../hooks/use-exam-backend'
import { useExamAttempt } from '../hooks/use-exam-attempt'
import { clearPracticeTime } from '../hooks/use-practice-clock'
import { useExamPreferences } from '../hooks/use-exam-preferences'
import { useExamRoutes, type ExamLink } from '../hooks/use-exam-routes'
import { useMediaRead } from '../hooks/use-media-urls'
import { ExamAttemptView, type SaveState } from '../ui/exam-attempt-view'
import type { PaletteCell } from '../ui/exam-palette'
import { scopeLine, SKILL_LABEL } from '../ui/use-exam-text'
import { ExamMediaProvider } from '../ui/exam-picture'

import { AttemptClock, AttemptTicker, type ClockFace } from './attempt-clock'

const SAVING_SHOWN_AFTER_MS = 350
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
  const [clockFace] = useState(() => createStore<ClockFace>(() => ({ display: null })))
  const [timer, setTimer] = useState(TIMER_RUNNING)

  const step = attempt.steps[attempt.index] ?? null
  const audio = step === null ? null : stepAudio(step)
  const { audioWaiting, setAudioStatus } = useAudioWait(audio?.media.id ?? null)

  useEffect(
    () => () => {
      if (autoAdvanceTimer.current !== null) window.clearTimeout(autoAdvanceTimer.current)
    },
    [],
  )

  const running = info !== null && attempt.closed === null
  const leaving = useRef(false)
  const device = useExamDevice(running && info.trial !== true ? attemptId : null, onRetry)
  const working = running && !device.taken
  const guard = useLeaveGuard(() => working && !leaving.current, { warnOnReload: false })
  const shownConfirm = device.taken ? null : (confirm ?? (guard.blocked ? 'exit' : null))
  const closeConfirm = () => {
    setConfirm(null)
    if (guard.blocked) guard.stay()
  }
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
  const rules = attemptRulesOf({ mode: info?.mode ?? 'mock', settings: info?.settings })
  const examMode = info?.mode === 'mock'

  const { setTimePaused } = attempt
  useEffect(() => {
    setTimePaused(audioWaiting || device.taken)
  }, [setTimePaused, audioWaiting, device.taken])

  useEffect(() => {
    if (attempt.closed === null) return
    leaving.current = true
    onNavigate(routes.result(attemptId), true)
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
  const { steps, answerOf, markOf } = attempt
  const cells = useMemo<PaletteCell[]>(
    () =>
      steps.map((candidate) => {
        const answer = answerOf(candidate.question.ref)
        const state = answer.isCorrect === true ? 'right' : answer.isCorrect === false ? 'wrong' : hasAnswer(answer.answer) ? 'answered' : 'empty'
        return { number: candidate.question.number, state, bookmarked: markOf(candidate.question.ref)?.bookmarked === true }
      }),
    [steps, answerOf, markOf],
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
  const inputLocked = attempt.submitting || timer.timedOut || device.taken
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
    const wasAnswered = hasAnswer(attempt.answerOf(ref).answer)
    attempt.select(ref, answer)
    if (!running || inputLocked || rules.interaction !== 'save' || !preferences.autoAdvance || typeof answer !== 'number') return
    const answered = attempt.steps.findIndex((candidate) => candidate.question.ref === ref)
    if (attempt.steps[answered]?.question.type !== 'mcq') return
    const target = autoAdvanceIndex(attempt.steps, answered, (index) => hasAnswer(attempt.answerOf(attempt.steps[index]?.question.ref ?? '').answer), wasAnswered)
    if (target === null) return
    autoAdvanceTimer.current = window.setTimeout(() => {
      autoAdvanceTimer.current = null
      attempt.goTo(target)
    }, AUTO_ADVANCE_DELAY_MS)
  }
  const answerByDigit = (position: number) => {
    if (step === null || step.question.type !== 'mcq' || position > step.question.options.length) return
    if (isEliminated(annotations.annotations, step.question.ref, position)) return
    answerQuestion(position)
  }

  const leaveToExam = () => onNavigate(info === null ? routes.fallback : routes.exam(info.examId, 'attempt'), true)
  const exitConfirmed = () => {
    const leave = guard.blocked ? guard.leave : leaveToExam
    leaving.current = true
    setConfirm(null)
    const pending = attempt.prepareExit()
    if (pending !== undefined) void pending.finally(leave)
    else leave()
  }

  return (
    <ExamMediaProvider status={media.status} retry={media.retry}>
      <AttemptTicker
        info={info}
        offsetMs={attempt.clockOffsetMs}
        running={working}
        paused={audioWaiting}
        deadlineAt={deadline.deadlineAt}
        onTimeUp={submit}
        onPaused={deadline.extendBy}
        saveActiveTime={(activeMs) => backend?.saveActiveTime?.(attemptId, activeMs).catch(() => undefined)}
        face={clockFace}
        onStatus={setTimer}
        saveNowRef={saveActiveTimeNow}
      />
      <AttemptKeys
        enabled={running && !inputLocked && shownConfirm === null}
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
        device={{ open: device.taken, checking: device.checking, onRetry: device.retry, onLeave: leaveToExam }}
        confirm={shownConfirm}
        onConfirmChange={(next) => (next === null ? closeConfirm() : setConfirm(next))}
        top={{
          title: payload?.exam.title ?? '',
          part: part === null ? null : t(SKILL_LABEL[part]),
          clock: <AttemptClock face={clockFace} />,
          submitting: attempt.submitting,
        }}
        menu={{
          audio: audio === null ? null : { autoplay: preferences.audioAutoplay, onToggleAutoplay: () => savePreference('exam.audio_autoplay', !preferences.audioAutoplay), rate: examMode ? null : { next: nextRate, onNext: () => savePreference('exam.audio_rate', nextRate) } },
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
          audio === null || device.taken
            ? null
            : {
                mediaId: audio.media.id,
                src: media.urls[audio.media.id],
                playThrough: examMode,
                startSeconds: examMode ? recordingStartSeconds(attempt.steps, audio.media.id) : audio.startSeconds,
                resumeSeconds: examMode ? attempt.lastAudioPositionOf(audio.media.id) : attempt.audioPositionOf(audio.media.id),
                rate: examMode ? 1 : preferences.audioRate,
                rates: EXAM_AUDIO_RATES,
                onRateChange: (rate) => savePreference('exam.audio_rate', rate),
                autoplay: preferences.audioAutoplay,
                allowScrub: !examMode,
                allowLoop: !examMode,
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
        onExitConfirmed={exitConfirmed}
      />
    </ExamMediaProvider>
  )
}
