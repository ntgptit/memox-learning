import * as api from './exam-attempts'
import * as catalogue from './exam-catalogue'
import { listTrials, startTrial } from './exam-trials'
import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'

const failure = new Error('offline')
function backend(data: unknown = null, error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data, error })
  return { rpc, client: { rpc } as unknown as SupabaseClient }
}

it('distinguishes rule violations from transport and unrelated errors', () => {
  expect([null, '23514', { code: 'other' }, { code: '23514' }].map(api.isRuleViolation)).toEqual([false, false, false, true])
})

it('propagates transport failures before decoding any data', async () => {
  const { client } = backend(null, failure)
  for (const request of [
    api.startAttempt(client, 'v', 'practice', null), api.getAttempt(client, 'a'), api.getResult(client, 'a'),
    api.saveAnswer(client, 'a', 'q', null, 0), api.checkAnswer(client, 'a', 'q', 1, 0),
    api.submitAttempt(client, 'a'), api.discardAttempt(client, 'a'), api.setMark(client, 'v', 'q', false, ''),
    catalogue.listPublished(client, 'f'), catalogue.listFormats(client), catalogue.listMyAttempts(client),
    listTrials(client, 'e'), startTrial(client, 'e', 'practice', null),
  ]) await expect(request).rejects.toBe(failure)
})

it('rounds elapsed time and preserves closed and locked states', async () => {
  const { rpc, client } = backend({ status: 'closed' })
  rpc.mockResolvedValueOnce({ data: { status: 'locked' } })
  expect(await api.saveAnswer(client, 'a', 'q', null, 4.7)).toBe('locked')
  expect(rpc).toHaveBeenLastCalledWith('fc_exams_save_answer', expect.objectContaining({ p_time_ms: 5, p_answer: null }))
  expect(await api.checkAnswer(client, 'a', 'q', 2, 4.2)).toEqual({ status: 'closed' })
  expect(rpc).toHaveBeenLastCalledWith('fc_exams_check_answer', expect.objectContaining({ p_time_ms: 4, p_answer: 2 }))
  rpc.mockResolvedValueOnce({ data: { status: 'submitted' } })
  expect(await api.submitAttempt(client, 'a')).toBe('submitted')
  await api.discardAttempt(client, 'a')
  await api.setMark(client, 'v', 'q', true, 'note')
  expect(rpc).toHaveBeenLastCalledWith('fc_exams_set_mark', { p_version: 'v', p_question_ref: 'q', p_bookmarked: true, p_note: 'note' })
  for (const request of [api.startAttempt(client, 'v', 'practice', null), api.getAttempt(client, 'a'), api.getResult(client, 'a'), startTrial(client, 'e', 'practice', null)]) {
    await expect(request).rejects.toThrow()
  }
})

it('signs only missing trial media and ignores malformed entries', async () => {
  const invoke = vi.fn()
  const client = { functions: { invoke } } as unknown as SupabaseClient
  expect(await api.readMediaUrls(client, [])).toEqual({})
  expect(invoke).not.toHaveBeenCalled()
  invoke.mockResolvedValueOnce({ data: { urls: { a: 'published', b: false } } })
    .mockResolvedValueOnce({ error: null, data: { url: 'signed' } })
    .mockResolvedValueOnce({ error: failure }).mockResolvedValueOnce({ error: null, data: null })
  expect(await api.readTrialMediaUrls(client, ['a', 'b', 'c', 'd'])).toEqual({ a: 'published', b: 'signed' })
  expect(invoke).toHaveBeenCalledTimes(4)
  for (const data of [null, { urls: null }, { urls: 1 }]) {
    invoke.mockResolvedValueOnce({ data, error: null })
    expect(await api.readMediaUrls(client, ['a'])).toEqual({})
  }
  invoke.mockResolvedValueOnce({ error: failure }).mockResolvedValueOnce({ error: 'bad' })
  await expect(api.readMediaUrls(client, ['a'])).rejects.toBe(failure)
  await expect(api.readMediaUrls(client, ['a'])).rejects.toThrow('reading the media')
})

it('distinguishes absent scores and counts from an actual zero', async () => {
  const { client, rpc } = backend([])
  rpc.mockResolvedValueOnce({ data: [{ my_best_score: null }, { my_best_score: 0, my_best_max: null },
    { my_best_score: 0, my_best_max: 5, my_attempts: '2', my_open_attempts: '1', features: { vocabulary_deck_id: 'd' }, sections: [{ question_count: 2 }] }] })
  expect(await catalogue.listPublished(client, 'f')).toMatchObject([
    { myBest: null, myAttempts: 0 }, { myBest: null }, { myBest: { score: 0, max: 5 }, myAttempts: 2, myOpenAttempts: 1, sections: [{ questionCount: 2 }] },
  ])
  rpc.mockResolvedValueOnce({ data: [{ duration_ms: '7' }, { duration_ms: null }] }).mockResolvedValueOnce({ data: null })
  expect(await listTrials(client, 'e')).toMatchObject([{ durationMs: 7 }, { durationMs: null }])
  expect(await listTrials(client, 'e')).toEqual([])
  await catalogue.listMyAttempts(client)
  expect(rpc).toHaveBeenLastCalledWith('fc_exams_list_my_attempts', expect.objectContaining({ p_state: null, p_limit: 100 }))
  rpc.mockResolvedValueOnce({ data: [{ duration_ms: null }, { exam_id: 'e', exam_title: 'Title', is_current_version: false, deadline_at: 'now', answered_count: '1', question_count: 2, duration_ms: '3' }] })
  expect(await catalogue.listMyAttempts(client, { state: 'closed', limit: 3, formatId: 'f', examId: 'e' })).toMatchObject([
    { durationMs: null, isCurrentVersion: true }, { durationMs: 3, answeredCount: 1, isCurrentVersion: false },
  ])
})

it('summarizes both attempt pages and rejects a failure on either page', async () => {
  const { client, rpc } = backend([])
  expect(await catalogue.readExamHomeSummary(client)).toEqual({ running: null, openExamCount: 0, closedAttemptCount: 0 })
  rpc.mockResolvedValueOnce({ data: [{ exam_count: '2' }, { skills: [], exam_count: 1 }] })
    .mockResolvedValueOnce({ data: [{ attempt_id: 'a' }] }).mockResolvedValueOnce({ data: [{ total: '5' }] })
  expect(await catalogue.readExamHomeSummary(client)).toMatchObject({ running: { attemptId: 'a' }, openExamCount: 3, closedAttemptCount: 5 })
  for (const index of [1, 2]) {
    for (let i = 0; i < 3; i++) rpc.mockResolvedValueOnce(i === index ? { error: failure } : { data: [] })
    await expect(catalogue.readExamHomeSummary(client)).rejects.toBe(failure)
  }
})
