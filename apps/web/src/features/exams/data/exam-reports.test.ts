import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { MAX_QUESTION_REPORT_DETAIL_LENGTH, QuestionReportInputError, reportQuestionIssue, type QuestionReportReason } from './exam-reports'

const clientAnswering = (answer: { data: unknown; error: unknown }) => {
  const rpc = vi.fn(() => Promise.resolve(answer))
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

describe('reportQuestionIssue', () => {
  it('sends the report with a trimmed detail and returns its id', async () => {
    const { client, rpc } = clientAnswering({ data: 'r1', error: null })
    await expect(reportQuestionIssue(client, { versionId: 'v1', questionRef: 'q2', reason: 'typo', detail: '  a typo  ' })).resolves.toBe('r1')
    expect(rpc).toHaveBeenCalledWith('fc_exams_report_question_issue', { p_version_id: 'v1', p_question_ref: 'q2', p_reason: 'typo', p_detail: 'a typo' })
  })

  it('refuses a wrong reason or a long detail before calling the server', async () => {
    const { client, rpc } = clientAnswering({ data: 'r1', error: null })
    await expect(reportQuestionIssue(client, { versionId: 'v1', questionRef: 'q2', reason: 'boring' as QuestionReportReason })).rejects.toBeInstanceOf(QuestionReportInputError)
    await expect(reportQuestionIssue(client, { versionId: 'v1', questionRef: 'q2', reason: 'other', detail: 'x'.repeat(MAX_QUESTION_REPORT_DETAIL_LENGTH + 1) })).rejects.toBeInstanceOf(QuestionReportInputError)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('passes the server error on', async () => {
    const failure = { code: '22023', message: 'unknown question' }
    const { client } = clientAnswering({ data: null, error: failure })
    await expect(reportQuestionIssue(client, { versionId: 'v1', questionRef: 'q9', reason: 'wrong_key' })).rejects.toBe(failure)
  })
})
