import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { createLogger } from '@/shared/logging/logger'

import { ExamNotDownloadedError } from '../data/exam-local-store'
import { drop, enqueue, loadQueue, settle, storeQueue, type PendingSave } from '../domain/answer-queue'
import { clockOffset } from '../domain/exam-clock'
import { capFillAnswer, hasAnswer, questionSteps, type AnswerValue, type AttemptPayload, type AttemptStatus, type QuestionStep, type Revealed } from '../domain/exam-model'
import { useExamBackend } from './use-exam-backend'
import { readResumeMirror, useExamResume } from './use-exam-resume'
import { useQuestionMarks, type QuestionMarks } from './use-question-marks'

const log = createLogger('exam-attempt')

const RETRY_MS = 5000

export interface LocalAnswer {
  answer: AnswerValue | null
  checked: boolean
  isCorrect: boolean | null
  revealed: Revealed | null
}

const NO_ANSWER: LocalAnswer = { answer: null, checked: false, isCorrect: null, revealed: null }

export type AttemptLoad = { status: 'loading' } | { status: 'error'; reason: 'not-downloaded' | 'failed' } | { status: 'ready'; payload: AttemptPayload }

export interface ExamAttemptController {
  load: AttemptLoad
  steps: readonly QuestionStep[]
  index: number
  goTo: (index: number) => void
  answerOf: (ref: string) => LocalAnswer
  select: (ref: string, answer: AnswerValue | null) => void
  check: (ref?: string) => Promise<void>
  checking: boolean
  checkingRef: string | null
  pendingCount: number
  submit: () => Promise<void>
  submitting: boolean
  closed: AttemptStatus | null
  markOf: QuestionMarks['markOf']
  setMark: QuestionMarks['setMark']
  clockOffsetMs: number
  setTimePaused: (paused: boolean) => void
  audioPositionOf: (mediaId: string) => number | undefined
  lastAudioPositionOf: (mediaId: string) => number | undefined
  saveAudioPosition: (mediaId: string, seconds: number, immediate?: boolean) => void
  prepareExit: () => Promise<void> | void
  counts: { answered: number; correct: number; wrong: number; total: number }
}

export function useExamAttempt(attemptId: string): ExamAttemptController {
  const backend = useExamBackend()
  const [load, setLoad] = useState<AttemptLoad>({ status: 'loading' })
  const [answers, setAnswers] = useState<ReadonlyMap<string, LocalAnswer>>(new Map())
  const [index, setIndex] = useState(0)
  const [pendingCount, setPendingCount] = useState(0)
  const [checkingRef, setCheckingRef] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [closed, setClosed] = useState<AttemptStatus | null>(null)
  const [clockOffsetMs, setClockOffsetMs] = useState(0)
  const [timePaused, setTimePaused] = useState(false)

  const payload = load.status === 'ready' ? load.payload : null
  const steps = useMemo(() => (payload === null ? [] : questionSteps(payload.groups)), [payload])

  const queue = useRef<PendingSave[]>([])
  const sending = useRef<Promise<boolean> | null>(null)
  const submittingRef = useRef(false)
  const times = useRef(new Map<string, number>())
  const shownSince = useRef<number | null>(null)
  const currentRef = useRef<string | null>(null)
  const latest = useRef({ answers, steps, index, closed, submitting })
  useEffect(() => {
    latest.current = { answers, steps, index, closed, submitting }
  })
  const { seed: seedResume, persist: persistResume, audioPositionOf, lastAudioPositionOf, saveAudioPosition } = useExamResume(
    attemptId, backend, () => currentRef.current, () => latest.current.closed !== null,
  )

  const setQueue = useCallback(
    (next: PendingSave[]) => {
      queue.current = next
      setPendingCount(next.length)
      storeQueue(localStorage, attemptId, next)
    },
    [attemptId],
  )

  useEffect(() => {
    if (backend === null) return
    const request = new AbortController()
    backend.getAttempt(attemptId).then(
      (loaded) => {
        if (request.signal.aborted) return
        const kept = loadQueue(localStorage, attemptId)
        const next = new Map<string, LocalAnswer>()
        for (const saved of loaded.answers) {
          next.set(saved.ref, { answer: saved.answer, checked: saved.checked, isCorrect: saved.isCorrect, revealed: saved.revealed })
          times.current.set(saved.ref, saved.timeMs)
        }
        const waiting = kept.filter((save) => next.get(save.ref)?.checked !== true)
        for (const save of waiting) {
          if (save.timeOnly !== true) next.set(save.ref, { ...NO_ANSWER, answer: save.answer })
          times.current.set(save.ref, Math.max(save.timeMs, times.current.get(save.ref) ?? 0))
        }
        queue.current = waiting
        setPendingCount(waiting.length)
        setAnswers(next)
        setClockOffsetMs(clockOffset(loaded.serverNow, Date.now()))
        if (loaded.attempt.status !== 'in_progress') setClosed(loaded.attempt.status)
        const loadedSteps = questionSteps(loaded.groups)
        const mirror = readResumeMirror(attemptId)
        const lastRef = mirror === null ? (loaded.attempt.lastQuestionRef ?? null) : mirror.ref
        const resumedIndex = lastRef ? loadedSteps.findIndex((step) => step.question.ref === lastRef) : -1
        const initialIndex = Math.max(resumedIndex >= 0 ? resumedIndex : loadedSteps.findIndex((step) => !hasAnswer(next.get(step.question.ref)?.answer)), 0)
        currentRef.current = loadedSteps[initialIndex]?.question.ref ?? null
        seedResume(mirror === null ? (loaded.attempt.lastQuestionRef ?? null) : null, mirror?.positions ?? loaded.attempt.audioPositions)
        setIndex(initialIndex)
        setLoad({ status: 'ready', payload: loaded })
      },
      (error: unknown) => {
        log.warn('loading the attempt failed', error)
        if (!request.signal.aborted) setLoad({ status: 'error', reason: error instanceof ExamNotDownloadedError ? 'not-downloaded' : 'failed' })
      },
    )
    return () => request.abort()
  }, [attemptId, backend, seedResume])

  const commitTime = useCallback((targetRef?: string): { ref: string; timeMs: number } | null => {
    const step = latest.current.steps[latest.current.index]
    const ref = targetRef ?? step?.question.ref
    if (ref === undefined) return null
    const now = Date.now()
    const total = (times.current.get(ref) ?? 0) + (shownSince.current === null ? 0 : now - shownSince.current)
    times.current.set(ref, total)
    shownSince.current = !timePaused && document.visibilityState === 'visible' ? now : null
    return { ref, timeMs: total }
  }, [timePaused])

  const counting = payload !== null && closed === null && !timePaused
  useEffect(() => {
    if (!counting) {
      shownSince.current = null
      return
    }
    shownSince.current = document.visibilityState === 'visible' ? Date.now() : null
    const onVisibility = () => {
      if (document.visibilityState === 'visible') shownSince.current = Date.now()
      else commitTime()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      commitTime()
      shownSince.current = null
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [counting, commitTime])

  const sendQueue = useCallback(async (): Promise<boolean> => {
    if (backend === null) return false
    try {
      while (queue.current.length > 0 && latest.current.closed === null) {
        const next = queue.current[0]
        if (next === undefined) break
        const status =
          next.timeOnly === true && backend.saveAnswerTime !== undefined
            ? await backend.saveAnswerTime(attemptId, next.ref, next.timeMs)
            : await backend.saveAnswer(attemptId, next.ref, next.answer, next.timeMs)
        if (status === 'saved') setQueue(settle(queue.current, next))
        else if (status === 'locked') setQueue(drop(queue.current, next.ref))
        else {
          setQueue([])
          setClosed(status === 'expired' ? 'expired' : 'submitted')
        }
      }
      return queue.current.length === 0
    } catch (error) {
      log.warn('saving an answer failed; it stays queued', error)
      return false
    }
  }, [attemptId, backend, setQueue])

  const flush = useCallback(async (): Promise<boolean> => {
    while (sending.current !== null) await sending.current
    const run = sendQueue().finally(() => {
      sending.current = null
    })
    sending.current = run
    return run
  }, [sendQueue])

  useEffect(() => {
    if (pendingCount === 0 || closed !== null) return
    const retry = () => void flush()
    const timer = window.setInterval(retry, RETRY_MS)
    window.addEventListener('online', retry)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', retry)
    }
  }, [pendingCount, closed, flush])

  useEffect(() => {
    if (payload !== null) void flush()
  }, [payload, flush])

  const queueSave = useCallback(
    (ref: string, answer: AnswerValue | null, timeMs: number, timeOnly = false) => {
      setQueue(enqueue(queue.current, timeOnly ? { ref, answer, timeMs, timeOnly: true } : { ref, answer, timeMs }))
      void flush()
    },
    [flush, setQueue],
  )

  const select = useCallback(
    (ref: string, answer: AnswerValue | null) => {
      const state = latest.current
      if (state.closed !== null || state.submitting || submittingRef.current || state.answers.get(ref)?.checked === true) return
      const value = hasAnswer(answer) ? capFillAnswer(answer) : null
      setAnswers((previous) => new Map(previous).set(ref, { ...NO_ANSWER, answer: value }))
      const committed = commitTime(ref)
      queueSave(ref, value, committed?.ref === ref ? committed.timeMs : (times.current.get(ref) ?? 0))
    },
    [commitTime, queueSave],
  )

  const goTo = useCallback(
    (target: number) => {
      const state = latest.current
      if (target < 0 || target >= state.steps.length || target === state.index) return
      const committed = commitTime()
      if (committed !== null && state.closed === null && state.answers.get(committed.ref)?.checked !== true) {
        queueSave(committed.ref, state.answers.get(committed.ref)?.answer ?? null, committed.timeMs, true)
      }
      shownSince.current = !timePaused && document.visibilityState === 'visible' ? Date.now() : null
      const targetRef = state.steps[target]?.question.ref ?? null
      currentRef.current = targetRef
      setIndex(target)
      void persistResume(targetRef, true)
    },
    [commitTime, persistResume, queueSave, timePaused],
  )

  const check = useCallback(
    async (targetRef?: string) => {
      const state = latest.current
      const step = targetRef === undefined ? state.steps[state.index] : state.steps.find((item) => item.question.ref === targetRef)
      const chosen = step === undefined ? null : (state.answers.get(step.question.ref)?.answer ?? null)
      if (backend === null || step === undefined || !hasAnswer(chosen) || state.closed !== null || state.submitting || submittingRef.current) return
      const ref = step.question.ref
      const committed = commitTime(ref)
      setCheckingRef(ref)
      try {
        const flushed = await flush()
        if (!flushed) throw new Error('some answers could not be saved')
        const outcome = await backend.checkAnswer(attemptId, ref, capFillAnswer(chosen), committed?.ref === ref ? committed.timeMs : (times.current.get(ref) ?? 0))
        if (outcome.status === 'closed') {
          setClosed('submitted')
          return
        }
        setQueue(drop(queue.current, ref))
        setAnswers((previous) =>
          new Map(previous).set(ref, {
            answer: outcome.answer,
            checked: true,
            isCorrect: outcome.isCorrect,
            revealed: { rightAnswer: outcome.rightAnswer, explanation: outcome.explanation, transcript: outcome.transcript },
          }),
        )
      } finally {
        setCheckingRef(null)
      }
    },
    [attemptId, backend, commitTime, flush, setQueue],
  )

  const submit = useCallback(async () => {
    const state = latest.current
    if (backend === null || state.closed !== null || submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    try {
      const committed = commitTime()
      if (committed !== null && state.answers.get(committed.ref)?.checked !== true) {
        setQueue(enqueue(queue.current, { ref: committed.ref, answer: state.answers.get(committed.ref)?.answer ?? null, timeMs: committed.timeMs }))
      }
      const sent = await flush()
      if (latest.current.closed !== null) return
      if (!sent) throw new Error('some answers could not be saved')
      setClosed(await backend.submitAttempt(attemptId))
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }, [attemptId, backend, commitTime, flush, setQueue])

  const { markOf, setMark } = useQuestionMarks(payload?.attempt.versionId ?? null, payload?.marks ?? null)

  const counts = useMemo(() => {
    let answered = 0
    let correct = 0
    let wrong = 0
    for (const step of steps) {
      const answer = answers.get(step.question.ref)
      if (hasAnswer(answer?.answer)) answered += 1
      if (answer?.isCorrect === true) correct += 1
      if (answer?.isCorrect === false) wrong += 1
    }
    return { answered, correct, wrong, total: steps.length }
  }, [answers, steps])

  const prepareExit = useCallback((): Promise<void> | void => {
    const state = latest.current
    const committed = commitTime()
    if (committed !== null && state.closed === null && state.answers.get(committed.ref)?.checked !== true) {
      queueSave(committed.ref, state.answers.get(committed.ref)?.answer ?? null, committed.timeMs, true)
    }
    return persistResume(currentRef.current, true)
  }, [commitTime, persistResume, queueSave])

  const answerOf = useCallback((ref: string) => answers.get(ref) ?? NO_ANSWER, [answers])

  return { load, steps, index, goTo, answerOf, select, check, checking: checkingRef !== null, checkingRef, pendingCount, submit, submitting, closed, markOf, setMark, clockOffsetMs, setTimePaused, audioPositionOf, lastAudioPositionOf, saveAudioPosition, prepareExit, counts }
}
