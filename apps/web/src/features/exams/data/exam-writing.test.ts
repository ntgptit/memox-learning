import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { listMyWritingSubmissions, listWritingPrompts, requestWritingFeedback, saveWritingSubmission, teacherGradeWriting, WritingInputError } from './exam-writing'

const SUBMISSION = {
  id: 's1', promptId: 'p1', assignmentId: null, body: '저는 학생이다.', charCount: 8, status: 'submitted', aiRubric: null, teacherScore: null, teacherFeedback: null,
  teacherId: null, submittedAt: '2026-12-16T00:00:00Z', gradedAt: null, updatedAt: '2026-12-16T00:00:00Z',
}
const PROMPT = { id: 'p1', formatId: 'f1', taskNumber: 53, title: 'Chart', prompt: 'Describe.', chartData: null, minChars: 200, maxChars: 300, sampleBand5: '', sampleBand6: '', createdAt: '2026-12-16T00:00:00Z' }
const QUOTA = { isPremium: false, coachWeeklyLimit: 3, writingWeeklyLimit: 1, coachUsed: 0, writingUsed: 0, coachRemaining: 3, writingRemaining: 1 }

function clientAnswering(answer: { data: unknown; error: unknown }) {
  const rpc = vi.fn(() => Promise.resolve(answer))
  const invoke = vi.fn(() => Promise.resolve(answer))
  return { client: { rpc, functions: { invoke } } as unknown as SupabaseClient, rpc, invoke }
}

describe('the writing studio client', () => {
  it('lists published prompts and own submissions', async () => {
    const prompts = clientAnswering({ data: [PROMPT], error: null })
    await expect(listWritingPrompts(prompts.client, 'f1')).resolves.toEqual([PROMPT])
    expect(prompts.rpc).toHaveBeenCalledWith('fc_exams_list_writing_prompts', { p_format_id: 'f1' })
    const mine = clientAnswering({ data: [{ ...SUBMISSION, aiRubric: { broken: true } }], error: null })
    await expect(listMyWritingSubmissions(mine.client)).resolves.toEqual([SUBMISSION])
    expect(mine.rpc).toHaveBeenCalledWith('fc_exams_list_my_writing_submissions', { p_prompt_id: null })
  })

  it('saves a draft with line breaks normalised and submits it', async () => {
    const { client, rpc } = clientAnswering({ data: SUBMISSION, error: null })
    await saveWritingSubmission(client, { promptId: 'p1', body: '가\r\n나', submit: true })
    expect(rpc).toHaveBeenCalledWith('fc_exams_save_writing_submission', { p_submission: { id: null, prompt_id: 'p1', assignment_id: null, body: '가\n나', char_count: 4, submit: true } })
  })

  it('refuses a too long or empty submission and an out-of-range grade before calling the server', async () => {
    const { client, rpc } = clientAnswering({ data: SUBMISSION, error: null })
    await expect(saveWritingSubmission(client, { promptId: 'p1', body: '가'.repeat(2001) })).rejects.toBeInstanceOf(WritingInputError)
    await expect(saveWritingSubmission(client, { promptId: 'p1', body: '  ', submit: true })).rejects.toBeInstanceOf(WritingInputError)
    await expect(teacherGradeWriting(client, { submissionId: 's1', score: 51, feedback: '' })).rejects.toBeInstanceOf(WritingInputError)
    await expect(teacherGradeWriting(client, { submissionId: 's1', score: 2.5, feedback: '' })).rejects.toBeInstanceOf(WritingInputError)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('grades as a teacher and passes the server error on', async () => {
    const graded = clientAnswering({ data: { ...SUBMISSION, status: 'graded', teacherScore: 40 }, error: null })
    await expect(teacherGradeWriting(graded.client, { submissionId: 's1', score: 40, feedback: 'Good.' })).resolves.toMatchObject({ status: 'graded', teacherScore: 40 })
    expect(graded.rpc).toHaveBeenCalledWith('fc_exams_teacher_grade_writing', { p_submission_id: 's1', p_score: 40, p_feedback: 'Good.' })
    const failure = { code: '42501', message: 'not allowed' }
    await expect(teacherGradeWriting(clientAnswering({ data: null, error: failure }).client, { submissionId: 's1', score: 1, feedback: '' })).rejects.toBe(failure)
  })

  it('asks the exam-coach function for AI writing feedback', async () => {
    const rubric = { source: 'ai', overallPercent: 70, criteria: { taskFulfillment: 80, coherence: 70, vocabularyGrammar: 60, mechanics: 70 }, comments: ['ok'], locale: 'ko' }
    const { client, invoke } = clientAnswering({ data: { source: 'model', rubric, quota: QUOTA }, error: null })
    await expect(requestWritingFeedback(client, 's1', 'ko')).resolves.toMatchObject({ source: 'model', rubric })
    expect(invoke).toHaveBeenCalledWith('exam-coach', { body: { action: 'writing', submissionId: 's1', locale: 'ko' } })
    const unavailable = clientAnswering({ data: { source: 'unavailable', quota: QUOTA }, error: null })
    await expect(requestWritingFeedback(unavailable.client, 's1', 'vi')).resolves.toEqual({ source: 'unavailable', quota: QUOTA })
  })
})
