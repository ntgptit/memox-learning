import * as exams from './exam-builder-admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'

const failure = new Error('offline')
function backend(data: unknown = null, error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data, error })
  return { rpc, client: { rpc } as unknown as SupabaseClient }
}

it('treats inaccessible or unknown exams as missing but surfaces unrelated errors', async () => {
  for (const error of [null, { code: '42501' }, { code: '22023' }]) {
    expect(await exams.getExam(backend(null, error).client, 'e')).toBeNull()
  }
  const { client, rpc } = backend()
  for (const change of [
    () => exams.publishExam(client, 'e'), () => exams.unpublishExam(client, 'e'), () => exams.reopenExam(client, 'e'),
    () => exams.deleteExam(client, 'e'), () => exams.setExamVocabulary(client, 'e', null),
  ]) {
    await expect(change()).resolves.toBeUndefined()
    rpc.mockResolvedValueOnce({ error: failure })
    await expect(change()).rejects.toBe(failure)
  }
  rpc.mockResolvedValue({ error: failure })
  await expect(exams.getExam(client, 'e')).rejects.toBe(failure)
  await expect(exams.listExams(client)).rejects.toBe(failure)
  await expect(exams.reviewDraft(client, 'e')).rejects.toBe(failure)
  await expect(exams.reviewVersion(client, 'v')).rejects.toBe(failure)
})

it('decodes section totals and issue locations for the publication checklist', async () => {
  const codes = ['media_not_published', 'count_mismatch', 'score_mismatch', 'skill_not_in_blueprint', 'out_of_order', 'empty_group',
    'unknown_licence', 'blueprint_not_active', 'answer_missing', 'option_missing', 'option_image_missing', 'prompt_missing',
    'question_image_missing', 'question_audio_missing', 'audio_missing', 'passage_missing', 'example_missing', 'no_items']
  const issues = codes.map(code => ({ code, position: '2', number: '7', skill: 'reading', expected: '3', actual: '1', media_id: 'm', name: 'clip', status: 'draft' }))
  const exam = { id: 'e', group_count: '2', version_count: '3' }
  expect(await exams.listExams(backend([exam]).client)).toMatchObject([{ groupCount: 2, versionCount: 3 }])
  for (const deck of [null, 'deck']) {
    const record = { exam: { ...exam, vocabulary_deck_id: deck }, blueprint: {}, versions: [{ total_questions: 3 }],
      check: { issues, sections: [{ actual_count: '1' }], items: [{ group_id: 'g' }], total_seconds: '300' } }
    const detail = await exams.getExam(backend(record).client, 'e')
    expect(detail).toMatchObject({ vocabularyDeckId: deck, versions: [{ totalQuestions: 3 }],
      check: { totalSeconds: 300, sections: [{ actualCount: 1 }], items: [{ groupId: 'g' }] } })
    expect(detail?.check.issues.map(issue => issue.code)).toEqual(codes)
    expect(detail?.check.issues).toEqual(expect.arrayContaining([
      { code: 'answer_missing', number: 7, position: 2 }, { code: 'media_not_published', mediaId: 'm', name: 'clip' },
      { code: 'count_mismatch', actual: 1, expected: 3, skill: 'reading' },
    ]))
  }
})

it('numbers across groups from the section offset and preserves legacy preview defaults', async () => {
  const media = { id: 'm', kind: 'image', mime_type: 'image/png' }
  const question = { media: null, options: [{ media }], answer: null }
  const group = { media: null, questions: [question] }
  const draft = { exam: { title: 'Preview' }, sections: [], groups: [group] }
  expect(await exams.reviewDraft(backend(draft).client, 'e')).toMatchObject({
    version: null, groups: [{ instruction: '', example: null, format: null, questions: [
      { number: 1, correct: null, explanation: '', stemBoxes: [], optionColumns: 1, options: [{ media: { mimeType: 'image/png' } }] },
    ] }],
  })
  const version = { ...draft, sections: [{ first_number: 7 }], version: { id: 'v' }, groups: [{ ...group, format: null },
    { media, instruction: 'read', format: { option_style: 'image', prompt_mode: 'hidden' },
      questions: [{ ...question, answer: { correct: 2, explanation: 'why' }, stem_boxes: ['box'], option_columns: 2 }] }] }
  const result = await exams.reviewVersion(backend(version).client, 'v')
  expect(result?.groups[1]).toMatchObject({ format: { optionStyle: 'image', promptMode: 'hidden' }, questions: [{ number: 8, correct: 2, explanation: 'why', optionColumns: 2 }] })
  expect(await exams.reviewVersion(backend().client, 'v')).toBeNull()
})
