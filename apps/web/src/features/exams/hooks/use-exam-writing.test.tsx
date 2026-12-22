import type { SupabaseClient } from '@supabase/supabase-js'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const PROMPTS = [
  { id: 'p53', formatId: 'f1', taskNumber: 53, title: 'Chart', prompt: 'Describe.', chartData: null, minChars: 10, maxChars: 30, sampleBand5: '', sampleBand6: '', createdAt: '2026-12-01T00:00:00Z' },
  { id: 'p54', formatId: 'f1', taskNumber: 54, title: 'Essay', prompt: 'Argue.', chartData: null, minChars: 600, maxChars: 700, sampleBand5: '', sampleBand6: '', createdAt: '2026-12-01T00:00:00Z' },
]
const submission = (id: string, body: string, status: 'draft' | 'submitted', updatedAt: string) => ({
  id, promptId: 'p53', assignmentId: null, body, charCount: body.length, status, aiRubric: null, teacherScore: null, teacherFeedback: null, teacherId: null,
  submittedAt: status === 'draft' ? null : updatedAt, gradedAt: null, updatedAt,
})
const QUOTA = { isPremium: false, coachWeeklyLimit: 3, writingWeeklyLimit: 1, coachUsed: 0, writingUsed: 0, coachRemaining: 3, writingRemaining: 1 }
const current: { client: SupabaseClient | null } = { client: null }

const account = { id: 'u1' }

vi.mock('@/features/auth', () => ({ useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: account.id } } } }) }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => current.client }))

const { useExamWriting } = await import('./use-exam-writing')

type Answer = Promise<{ data: unknown; error: null }>

function fakeClient(mine: unknown[]) {
  const rpc = vi.fn((name: string, args: Record<string, unknown>): Answer => {
    if (name === 'fc_exams_list_writing_prompts') return Promise.resolve({ data: PROMPTS, error: null })
    if (name === 'fc_exams_list_my_writing_submissions') return Promise.resolve({ data: mine, error: null })
    const draft = args.p_submission as { id: string | null; body: string; submit: boolean }
    return Promise.resolve({ data: submission(draft.id ?? 's-new', draft.body, draft.submit ? 'submitted' : 'draft', '2026-12-16T10:00:00Z'), error: null })
  })
  const invoke = vi.fn((): Answer => Promise.resolve({ data: { source: 'unavailable', quota: QUOTA }, error: null }))
  current.client = { rpc, functions: { invoke } } as unknown as SupabaseClient
  return { rpc, invoke }
}

beforeEach(() => {
  account.id = 'u1'
  localStorage.clear()
})

describe('useExamWriting', () => {
  it('opens the latest draft of the first prompt with its 원고지 sheet and local rubric', async () => {
    fakeClient([submission('s-old', '옛 글이다.', 'submitted', '2026-12-01T00:00:00Z'), submission('s-draft', '저는 학생이다.', 'draft', '2026-12-10T00:00:00Z')])
    const { result } = renderHook(() => useExamWriting('f1', 'vi'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.prompt?.id).toBe('p53')
    expect(result.current.current?.id).toBe('s-draft')
    expect(result.current.body).toBe('저는 학생이다.')
    expect(result.current.editable).toBe(true)
    expect(result.current.sheet?.charCount).toBe(9)
    expect(result.current.sheet?.zone).toBe('short')
    expect(result.current.localRubric?.source).toBe('local')
    act(() => result.current.setBody('저는 대학생이다. 그리고 서울에 산다.'))
    expect(result.current.dirty).toBe(true)
    expect(result.current.sheet?.zone).toBe('optimal')
  })

  it('saves the draft, submits it, then asks for AI feedback', async () => {
    const { rpc, invoke } = fakeClient([])
    const { result } = renderHook(() => useExamWriting(null, 'ko', 'as1'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.current).toBeNull()
    act(() => result.current.setBody('첫 글이다.'))
    await act(async () => {
      await result.current.saveDraft()
    })
    expect(rpc).toHaveBeenCalledWith('fc_exams_save_writing_submission', { p_submission: { id: null, prompt_id: 'p53', assignment_id: 'as1', body: '첫 글이다.', char_count: 7, submit: false } })
    expect(result.current.current?.id).toBe('s-new')
    expect(result.current.dirty).toBe(false)
    await act(async () => {
      await result.current.submit()
    })
    expect(result.current.current?.status).toBe('submitted')
    expect(result.current.editable).toBe(false)
    await act(async () => {
      await result.current.requestAiFeedback()
    })
    expect(invoke).toHaveBeenCalledWith('exam-coach', { body: { action: 'writing', submissionId: 's-new', locale: 'ko' } })
    expect(result.current.aiFeedback?.source).toBe('unavailable')
    act(() => result.current.startNew())
    expect(result.current.current).toBeNull()
    expect(result.current.body).toBe('')
    act(() => result.current.selectPrompt('p54'))
    expect(result.current.prompt?.taskNumber).toBe(54)
  })
})

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe('useExamWriting keeps each edit with its own prompt and submission', () => {
  it('keeps both unsaved drafts when switching prompts A, B, then A', async () => {
    fakeClient([])
    const { result } = renderHook(() => useExamWriting('f1', 'vi'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setBody('A 초안이다.'))
    act(() => result.current.selectPrompt('p54'))
    expect(result.current.body).toBe('')
    act(() => result.current.setBody('B 초안이다.'))
    act(() => result.current.selectPrompt('p53'))
    expect(result.current.body).toBe('A 초안이다.')
    act(() => result.current.selectPrompt('p54'))
    expect(result.current.body).toBe('B 초안이다.')
  })

  it('keeps what the learner typed while the first save of a new draft was in flight', async () => {
    const { rpc } = fakeClient([])
    const pending = deferred<{ data: unknown; error: null }>()
    rpc.mockImplementation((name: string): Answer => {
      if (name === 'fc_exams_list_writing_prompts') return Promise.resolve({ data: PROMPTS, error: null })
      if (name === 'fc_exams_list_my_writing_submissions') return Promise.resolve({ data: [], error: null })
      return pending.promise
    })
    const { result } = renderHook(() => useExamWriting('f1', 'vi'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setBody('첫 문장이다.'))
    let saving: Promise<unknown> = Promise.resolve()
    act(() => {
      saving = result.current.saveDraft()
    })
    expect(result.current.action).toBe('saving')
    act(() => result.current.setBody('첫 문장이다. 둘째 문장이다.'))
    await act(async () => {
      pending.resolve({ data: submission('s-1', '첫 문장이다.', 'draft', '2026-12-16T10:00:00Z'), error: null })
      await saving
    })
    expect(result.current.current?.id).toBe('s-1')
    expect(result.current.body).toBe('첫 문장이다. 둘째 문장이다.')
    expect(result.current.dirty).toBe(true)
  })

  it('locks the text while it is being submitted', async () => {
    const { rpc } = fakeClient([submission('s-draft', '초안이다.', 'draft', '2026-12-10T00:00:00Z')])
    const pending = deferred<{ data: unknown; error: null }>()
    const base = rpc.getMockImplementation()
    if (base === undefined) throw new Error('no fake rpc')
    rpc.mockImplementation((name: string, args: Record<string, unknown>) => (name === 'fc_exams_save_writing_submission' ? pending.promise : base(name, args)))
    const { result } = renderHook(() => useExamWriting('f1', 'vi'))
    await waitFor(() => expect(result.current.current?.id).toBe('s-draft'))
    let submitting: Promise<unknown> = Promise.resolve()
    act(() => {
      submitting = result.current.submit()
    })
    expect(result.current.editable).toBe(false)
    act(() => result.current.setBody('바뀐 글이다.'))
    expect(result.current.body).toBe('초안이다.')
    await act(async () => {
      pending.resolve({ data: submission('s-draft', '초안이다.', 'submitted', '2026-12-16T10:00:00Z'), error: null })
      await submitting
    })
    expect(result.current.current?.status).toBe('submitted')
  })

  it('shows late AI feedback only on the submission and locale it was asked for', async () => {
    const other = { ...submission('s-b', 'B 글이다.', 'submitted', '2026-12-11T00:00:00Z'), promptId: 'p54' }
    const { invoke } = fakeClient([submission('s-a', 'A 글이다.', 'submitted', '2026-12-10T00:00:00Z'), other])
    const pending = deferred<{ data: unknown; error: null }>()
    invoke.mockImplementation(() => pending.promise)
    const rubric = { source: 'ai', overallPercent: 70, criteria: { taskFulfillment: 70, coherence: 70, vocabularyGrammar: 70, mechanics: 70 }, comments: [], locale: 'vi' }
    const { result, rerender } = renderHook(({ locale }: { locale: 'vi' | 'en' }) => useExamWriting('f1', locale), { initialProps: { locale: 'vi' as 'vi' | 'en' } })
    await waitFor(() => expect(result.current.current?.id).toBe('s-a'))
    let asking: Promise<unknown> = Promise.resolve()
    act(() => {
      asking = result.current.requestAiFeedback()
    })
    act(() => result.current.selectPrompt('p54'))
    await act(async () => {
      pending.resolve({ data: { source: 'model', rubric, quota: QUOTA }, error: null })
      await asking
    })
    expect(result.current.current?.id).toBe('s-b')
    expect(result.current.aiFeedback).toBeNull()
    expect(result.current.current?.aiRubric).toBeNull()
    act(() => result.current.selectPrompt('p53'))
    expect(result.current.aiFeedback?.source).toBe('model')
    expect(result.current.current?.aiRubric?.overallPercent).toBe(70)
    expect(result.current.displayedRubric?.overallPercent).toBe(70)
    rerender({ locale: 'en' })
    expect(result.current.aiFeedback).toBeNull()
    expect(result.current.displayedRubric).toBeNull()
  })
})

const VI_RUBRIC = { source: 'ai', overallPercent: 60, criteria: { taskFulfillment: 60, coherence: 60, vocabularyGrammar: 60, mechanics: 60 }, comments: ['Tốt.'], locale: 'vi' }

describe('useExamWriting scopes the rubric, the failure and a new draft', () => {
  it('shows a saved rubric only in the language it was written in, after a reload too', async () => {
    fakeClient([{ ...submission('s-a', 'A 글이다.', 'submitted', '2026-12-10T00:00:00Z'), aiRubric: VI_RUBRIC }])
    const { result, rerender } = renderHook(({ locale }: { locale: 'vi' | 'en' }) => useExamWriting('f1', locale), { initialProps: { locale: 'vi' as 'vi' | 'en' } })
    await waitFor(() => expect(result.current.current?.id).toBe('s-a'))
    expect(result.current.displayedRubric?.comments).toEqual(['Tốt.'])
    rerender({ locale: 'en' })
    expect(result.current.current?.aiRubric?.locale).toBe('vi')
    expect(result.current.displayedRubric).toBeNull()
  })

  it('hides a saved rubric that names no language', async () => {
    const { locale: _dropped, ...unnamed } = VI_RUBRIC
    fakeClient([{ ...submission('s-a', 'A 글이다.', 'submitted', '2026-12-10T00:00:00Z'), aiRubric: unnamed }])
    const { result } = renderHook(() => useExamWriting('f1', 'vi'))
    await waitFor(() => expect(result.current.current?.id).toBe('s-a'))
    expect(result.current.current?.aiRubric?.overallPercent).toBe(60)
    expect(result.current.displayedRubric).toBeNull()
  })

  it('keeps a failed save on its own submission', async () => {
    const { rpc } = fakeClient([])
    const base = rpc.getMockImplementation()
    if (base === undefined) throw new Error('no fake rpc')
    rpc.mockImplementation((name: string, args: Record<string, unknown>) => (name === 'fc_exams_save_writing_submission' ? Promise.reject(new Error('offline')) : base(name, args)))
    const { result } = renderHook(() => useExamWriting('f1', 'vi'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setBody('A 초안이다.'))
    await act(async () => {
      await result.current.saveDraft()
    })
    expect(result.current.failed).toBe(true)
    act(() => result.current.selectPrompt('p54'))
    expect(result.current.failed).toBe(false)
    act(() => result.current.selectPrompt('p53'))
    expect(result.current.failed).toBe(true)
  })

  it('keeps a new draft of prompt A when a new draft of prompt B is started', async () => {
    const other = { ...submission('s-b', 'B 글이다.', 'submitted', '2026-12-11T00:00:00Z'), promptId: 'p54' }
    fakeClient([submission('s-a', 'A 글이다.', 'submitted', '2026-12-10T00:00:00Z'), other])
    const { result } = renderHook(() => useExamWriting('f1', 'vi'))
    await waitFor(() => expect(result.current.current?.id).toBe('s-a'))
    act(() => result.current.startNew())
    act(() => result.current.setBody('새 A 글이다.'))
    act(() => result.current.selectPrompt('p54'))
    expect(result.current.current?.id).toBe('s-b')
    act(() => result.current.startNew())
    expect(result.current.current).toBeNull()
    act(() => result.current.selectPrompt('p53'))
    expect(result.current.current).toBeNull()
    expect(result.current.body).toBe('새 A 글이다.')
  })
})

describe('useExamWriting keeps unsaved writing on the device', () => {
  const openStudio = async () => {
    const hook = renderHook(() => useExamWriting('f1', 'vi'))
    await waitFor(() => expect(hook.result.current.status).toBe('ready'))
    return hook
  }

  it('brings back the unsaved text after the screen was closed', async () => {
    fakeClient([submission('s-draft', '저는 학생이다.', 'draft', '2026-12-10T00:00:00Z')])
    const first = await openStudio()
    act(() => first.result.current.setBody('저는 학생이다. 이어서 쓴다.'))
    first.unmount()
    const second = await openStudio()
    expect(second.result.current.body).toBe('저는 학생이다. 이어서 쓴다.')
    expect(second.result.current.dirty).toBe(true)
  })

  it('reopens a new writing that was started after a submitted one', async () => {
    fakeClient([submission('s-old', '옛 글이다.', 'submitted', '2026-12-01T00:00:00Z')])
    const first = await openStudio()
    act(() => first.result.current.startNew())
    act(() => first.result.current.setBody('새 글이다.'))
    first.unmount()
    const second = await openStudio()
    expect(second.result.current.current).toBeNull()
    expect(second.result.current.body).toBe('새 글이다.')
  })

  it('forgets the device copy once saved, even when the screen closed before the answer', async () => {
    const { rpc } = fakeClient([])
    const pending = deferred<{ data: unknown; error: null }>()
    const first = await openStudio()
    act(() => first.result.current.setBody('첫 글이다.'))
    rpc.mockImplementationOnce(() => pending.promise)
    let saving: Promise<unknown> = Promise.resolve()
    act(() => {
      saving = first.result.current.saveDraft()
    })
    first.unmount()
    pending.resolve({ data: submission('s-new', '첫 글이다.', 'draft', '2026-12-16T10:00:00Z'), error: null })
    await saving
    const second = await openStudio()
    expect(second.result.current.body).toBe('')
  })

  it('does not show the text of another account', async () => {
    fakeClient([])
    const first = await openStudio()
    act(() => first.result.current.setBody('비밀 글이다.'))
    first.unmount()
    account.id = 'u2'
    expect((await openStudio()).result.current.body).toBe('')
  })

  it('shows the submitted text, not an old edit, when the writing was submitted on another device', async () => {
    fakeClient([submission('s1', '초안', 'draft', '2026-12-10T00:00:00Z')])
    const first = await openStudio()
    act(() => first.result.current.setBody('고친 초안'))
    first.unmount()
    fakeClient([submission('s1', '제출한 글', 'submitted', '2026-12-11T00:00:00Z')])
    expect((await openStudio()).result.current.body).toBe('제출한 글')
  })

  it('says how far a too long writing is over the limit and does not send it', async () => {
    const { rpc } = fakeClient([])
    const { result } = await openStudio()
    act(() => result.current.setBody('가'.repeat(2003)))
    expect(result.current.overBy).toBe(3)
    rpc.mockClear()
    await act(async () => {
      await result.current.submit()
    })
    expect(rpc).not.toHaveBeenCalled()
    expect(result.current.failed).toBe(false)
    act(() => result.current.setBody('가'.repeat(2000)))
    expect(result.current.overBy).toBe(0)
  })
})
