import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo, useRef, useState } from 'react'

import { useAuth } from '@/features/auth'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

import type { CoachLocale } from '../data/exam-coach'
import {
  listMyWritingSubmissions,
  listWritingPrompts,
  requestWritingFeedback,
  saveWritingSubmission,
  type WritingAiRubric,
  type WritingFeedback,
  type WritingPrompt,
  type WritingSubmission,
} from '../data/exam-writing'
import { keepWritingDraft, promptsWithNewDraft, readWritingDrafts, settleWritingDraft, writingDraftKey } from '../data/writing-drafts'
import { layoutWongoji, WRITING_MAX_BODY_CHARS, writingBodyLength, type WongojiSheet } from '../domain/wongoji'
import { evaluateWritingRubricLocal, type WritingRubricResult } from '../domain/writing-rubric'

export type WritingAction = 'idle' | 'saving' | 'submitting' | 'grading'

export interface ExamWritingStudio {
  status: 'loading' | 'error' | 'ready'
  prompts: readonly WritingPrompt[]
  prompt: WritingPrompt | null
  selectPrompt: (promptId: string) => void
  submissions: readonly WritingSubmission[]
  current: WritingSubmission | null
  body: string
  setBody: (body: string) => void
  sheet: WongojiSheet | null
  localRubric: WritingRubricResult | null
  editable: boolean
  dirty: boolean
  action: WritingAction
  failed: boolean
  overBy: number
  aiFeedback: WritingFeedback | null
  displayedRubric: WritingAiRubric | null
  saveDraft: () => Promise<WritingSubmission | null>
  submit: () => Promise<WritingSubmission | null>
  requestAiFeedback: () => Promise<WritingFeedback | null>
  startNew: () => void
  reload: () => void
}

interface WritingData {
  prompts: WritingPrompt[]
  submissions: WritingSubmission[]
}

interface DraftEdit {
  text: string
  revision: number
}

const NO_PROMPTS: readonly WritingPrompt[] = []
const NO_SUBMISSIONS: readonly WritingSubmission[] = []

const writingFeedbackKey = (submissionId: string, locale: CoachLocale): string => `${submissionId}:${locale}`

function withoutKey<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  const next = { ...record }
  delete next[key]
  return next
}

export function rubricForLocale(feedback: WritingFeedback | null, current: WritingSubmission | null, locale: CoachLocale): WritingAiRubric | null {
  if (feedback?.source === 'model') return feedback.rubric
  const persisted = current?.aiRubric ?? null
  return persisted !== null && persisted.locale === locale ? persisted : null
}

function settleDraft(drafts: Readonly<Record<string, DraftEdit>>, key: string, savedKey: string, revision: number): Record<string, DraftEdit> {
  const pending = drafts[key]
  if (pending === undefined) return { ...drafts }
  if (pending.revision === revision) return withoutKey(drafts, key)
  if (key === savedKey) return { ...drafts }
  return { ...withoutKey(drafts, key), [savedKey]: pending }
}

const draftsOnDevice = (userId: string | null): Record<string, DraftEdit> =>
  Object.fromEntries(Object.entries(readWritingDrafts(userId)).map(([key, text]) => [key, { text, revision: 0 }]))

const freshPromptsOf = (drafts: Readonly<Record<string, DraftEdit>>): Record<string, boolean> =>
  Object.fromEntries(promptsWithNewDraft(drafts).map((promptId) => [promptId, true]))

export function useExamWriting(formatId: string | null, locale: CoachLocale, assignmentId: string | null = null): ExamWritingStudio {
  const { state: auth } = useAuth()
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null
  const read = useCallback(
    async (client: SupabaseClient): Promise<WritingData> => ({ prompts: await listWritingPrompts(client, formatId), submissions: await listMyWritingSubmissions(client) }),
    [formatId],
  )
  const loaded = useServerRead(read, 'the writing studio')
  const [chosenPromptId, setChosenPromptId] = useState<string | null>(null)
  const [saved, setSaved] = useState<readonly WritingSubmission[]>([])
  const [drafts, setDrafts] = useState<Readonly<Record<string, DraftEdit>>>(() => draftsOnDevice(userId))
  const [freshPromptIds, setFreshPromptIds] = useState<Readonly<Record<string, boolean>>>(() => freshPromptsOf(drafts))
  const [draftOwner, setDraftOwner] = useState(userId)
  if (draftOwner !== userId) {
    const restored = draftsOnDevice(userId)
    setDraftOwner(userId)
    setDrafts(restored)
    setFreshPromptIds(freshPromptsOf(restored))
  }
  const [busy, setBusy] = useState<Readonly<Record<string, WritingAction>>>({})
  const [failedKeys, setFailedKeys] = useState<Readonly<Record<string, boolean>>>({})
  const [feedbacks, setFeedbacks] = useState<Readonly<Record<string, WritingFeedback>>>({})
  const revisionRef = useRef(0)

  const prompts = loaded.state.status === 'ready' ? loaded.state.value.prompts : NO_PROMPTS
  const prompt = prompts.find((candidate) => candidate.id === chosenPromptId) ?? prompts[0] ?? null
  const submissions = useMemo(() => {
    const fromServer = loaded.state.status === 'ready' ? loaded.state.value.submissions : NO_SUBMISSIONS
    const byId = new Map(fromServer.map((submission) => [submission.id, submission]))
    for (const submission of saved) byId.set(submission.id, submission)
    return [...byId.values()].toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [loaded.state, saved])
  const ofPrompt = submissions.filter((submission) => submission.promptId === prompt?.id)
  const current = prompt !== null && freshPromptIds[prompt.id] === true ? null : (ofPrompt[0] ?? null)
  const editKey = prompt === null ? '' : writingDraftKey(prompt.id, current?.id ?? null)
  const draft = current === null || current.status === 'draft' ? drafts[editKey] : undefined
  const body = draft?.text ?? current?.body ?? ''
  const action = busy[editKey] ?? 'idle'
  const locked = action === 'submitting'
  const editable = (current === null || current.status === 'draft') && !locked
  const sheet = prompt === null ? null : layoutWongoji(body, prompt)
  const localRubric = prompt === null ? null : evaluateWritingRubricLocal(body, prompt)
  const aiFeedback = current === null ? null : (feedbacks[writingFeedbackKey(current.id, locale)] ?? null)
  const displayedRubric = rubricForLocale(aiFeedback, current, locale)
  const failed = failedKeys[editKey] === true
  const overBy = Math.max(0, writingBodyLength(body) - WRITING_MAX_BODY_CHARS)

  const setBody = useCallback(
    (next: string) => {
      if (editKey === '' || locked) return
      revisionRef.current += 1
      const revision = revisionRef.current
      setDrafts((all) => ({ ...all, [editKey]: { text: next, revision } }))
      keepWritingDraft(userId, editKey, next)
    },
    [editKey, locked, userId],
  )
  const selectPrompt = useCallback((promptId: string) => setChosenPromptId(promptId), [])
  const startNew = useCallback(() => {
    if (prompt === null) return
    const promptId = prompt.id
    setFreshPromptIds((all) => ({ ...all, [promptId]: true }))
  }, [prompt])

  const persist = useCallback(
    async (submit: boolean): Promise<WritingSubmission | null> => {
      const client = getSupabaseClient()
      if (client === null || prompt === null || current?.status === 'submitted' || current?.status === 'graded' || busy[editKey] !== undefined || overBy > 0) return null
      const key = editKey
      const promptId = prompt.id
      const revision = draft?.revision ?? 0
      setBusy((all) => ({ ...all, [key]: submit ? 'submitting' : 'saving' }))
      setFailedKeys((all) => withoutKey(all, key))
      try {
        const next = await saveWritingSubmission(client, { id: current?.id ?? null, promptId, assignmentId: current?.assignmentId ?? assignmentId, body, submit })
        settleWritingDraft(userId, key, writingDraftKey(promptId, next.id), body)
        setSaved((list) => [...list.filter((item) => item.id !== next.id), next])
        setFreshPromptIds((all) => withoutKey(all, promptId))
        setDrafts((all) => settleDraft(all, key, writingDraftKey(promptId, next.id), revision))
        return next
      } catch {
        setFailedKeys((all) => ({ ...all, [key]: true }))
        return null
      } finally {
        setBusy((all) => withoutKey(all, key))
      }
    },
    [assignmentId, body, busy, current, draft, editKey, overBy, prompt, userId],
  )

  const saveDraft = useCallback(() => persist(false), [persist])
  const submit = useCallback(() => persist(true), [persist])

  const requestAiFeedback = useCallback(async (): Promise<WritingFeedback | null> => {
    const client = getSupabaseClient()
    if (client === null || current === null || current.status === 'draft') return null
    const key = editKey
    const submissionId = current.id
    const asked = current
    const askedLocale = locale
    setBusy((all) => ({ ...all, [key]: 'grading' }))
    setFailedKeys((all) => withoutKey(all, key))
    try {
      const feedback = await requestWritingFeedback(client, submissionId, askedLocale)
      setFeedbacks((all) => ({ ...all, [writingFeedbackKey(submissionId, askedLocale)]: feedback }))
      if (feedback.source === 'model') {
        setSaved((list) => {
          const latest = list.find((item) => item.id === submissionId) ?? asked
          return [...list.filter((item) => item.id !== submissionId), { ...latest, aiRubric: feedback.rubric }]
        })
      }
      return feedback
    } catch {
      setFailedKeys((all) => ({ ...all, [key]: true }))
      return null
    } finally {
      setBusy((all) => withoutKey(all, key))
    }
  }, [current, editKey, locale])

  return {
    status: loaded.state.status,
    prompts,
    prompt,
    selectPrompt,
    submissions,
    current,
    body,
    setBody,
    sheet,
    localRubric,
    editable,
    dirty: body !== (current?.body ?? ''),
    action,
    failed,
    overBy,
    aiFeedback,
    displayedRubric,
    saveDraft,
    submit,
    requestAiFeedback,
    startNew,
    reload: loaded.reload,
  }
}
