import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { blankGroup, blankQuestion } from '../domain/exam-authoring'

import { createExam, listFrames, placeGroup, publishWithMedia, readAuthoring, saveGroup, saveGroupAt, saveQuestion, updateExam } from './exam-authoring'

const clientReturning = (...results: { data: unknown; error: unknown }[]) => {
  const rpc = vi.fn()
  for (const result of results) rpc.mockResolvedValueOnce(result)
  const invoke = vi.fn().mockResolvedValue({ data: {}, error: null })
  return { rpc, functions: { invoke } } as unknown as SupabaseClient & { functions: { invoke: ReturnType<typeof vi.fn> } }
}

const AUTHORING = {
  exam: { id: 'e1', title: 'Đề 1', code: 'de-1', status: 'draft', audio_mode: 'single', audio_media: { id: 'a1', name: 'de.mp3', kind: 'audio', status: 'draft' }, personal: false },
  frame: { format_code: 'topik-i', format_name: 'TOPIK I', skill: 'listening', question_count: 30, duration_seconds: 2400, max_score: 100, points: [4, 4, 3] },
  groups: [
    {
      id: 'g1', position: 1, first_number: 1, instruction: '※ 듣고', example: { stem: '가', options: ['네', '아니요'], answer: 1 }, body: '', transcript: '',
      media: { id: 'a1', name: 'de.mp3', kind: 'audio', status: 'draft' }, audio_start_ms: 5000, option_kind: 'image', option_columns: 2, prompt_mode: 'hidden', source_id: null,
      questions: [
        { id: 'q1', number: 1, type: 'mcq', prompt: '', stem_boxes: [], media: null, points: 4, options: [{ body: '', media: { id: 'o1', name: '1.png', kind: 'image', status: 'draft' } }, { body: 'b', media: null }], correct: 2, accepted: null, explanation: '', tag_ids: [] },
        { id: 'q2', number: 2, type: 'fill', prompt: 'Viết', stem_boxes: null, media: null, points: '4', options: [], correct: null, accepted: ['가다'], explanation: null, tag_ids: null },
      ],
    },
  ],
}

describe('exam authoring data', () => {
  it('reads an exam whose audio comes as a file per question', async () => {
    const authoring = await readAuthoring(clientReturning({ data: { ...AUTHORING, exam: { ...AUTHORING.exam, audio_mode: 'per_question' } }, error: null }), 'e1')
    expect(authoring?.exam.audioMode).toBe('per_question')
  })

  it('lists the frames', async () => {
    const client = clientReturning({ data: [{ blueprint_id: 'b1', format_code: 'topik-i', format_name: 'TOPIK I', skill: 'reading', question_count: 40, duration_seconds: '3600', max_score: 100 }], error: null })
    await expect(listFrames(client)).resolves.toEqual([{ blueprintId: 'b1', formatCode: 'topik-i', formatName: 'TOPIK I', skill: 'reading', questionCount: 40, durationSeconds: 3600, maxScore: 100 }])
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_list_frames', undefined)
  })

  it('creates and edits an exam with a clean code', async () => {
    const client = clientReturning({ data: 'e9', error: null }, { data: null, error: null }, { data: null, error: null })
    await expect(createExam(client, { title: ' Đề ', code: ' DE-9 ', blueprintId: 'b1', audioMode: 'per_group', personal: true, kind: 'practice' })).resolves.toBe('e9')
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_create_exam', { p_title: 'Đề', p_code: 'de-9', p_blueprint_id: 'b1', p_audio_mode: 'per_group', p_personal: true, p_kind: 'practice' })
    await updateExam(client, 'e9', { title: 'Đề', code: 'de-9', audioMode: 'per_group', audioMediaId: 'a1' })
    expect(client.rpc).toHaveBeenLastCalledWith('fc_exams_update_exam', { p_id: 'e9', p_title: 'Đề', p_code: 'de-9', p_audio_mode: 'per_group', p_audio_media_id: null })
    await updateExam(client, 'e9', { title: 'Đề', code: 'de-9', audioMode: null, audioMediaId: null, kind: 'test' })
    expect(client.rpc).toHaveBeenLastCalledWith('fc_exams_update_exam', { p_id: 'e9', p_title: 'Đề', p_code: 'de-9', p_audio_mode: null, p_audio_media_id: null, p_kind: 'test' })
  })

  it('reads an exam with its groups and questions', async () => {
    const authoring = await readAuthoring(clientReturning({ data: AUTHORING, error: null }), 'e1')
    expect(authoring?.exam.audioMode).toBe('single')
    expect(authoring?.frame.points).toEqual([4, 4, 3])
    expect(authoring?.frame.firstNumber).toBe(1)
    const group = authoring?.groups[0]
    expect(group).toMatchObject({ firstNumber: 1, optionKind: 'image', optionColumns: 2, promptMode: 'hidden', audioStartMs: 5000, example: { stem: '가', options: ['네', '아니요'], answer: 1 } })
    expect(group?.questions[0]).toMatchObject({ correct: 2, accepted: [], options: [{ body: '', media: { id: 'o1' } }, { body: 'b', media: null }] })
    expect(group?.questions[1]).toMatchObject({ type: 'fill', points: 4, correct: null, accepted: ['가다'], stemBoxes: [], explanation: '', tagIds: [] })
  })

  it('reads an exam that is not the caller’s as not found', async () => {
    await expect(readAuthoring(clientReturning({ data: null, error: { code: '42501' } }), 'e1')).resolves.toBeNull()
    const failure = { code: 'PGRST000' }
    await expect(readAuthoring(clientReturning({ data: null, error: failure }), 'e1')).rejects.toBe(failure)
  })

  it('sends a group and a question by the ids of their files', async () => {
    const client = clientReturning({ data: 'g1', error: null }, { data: 'q1', error: null })
    await saveGroup(client, 'e1', null, { ...blankGroup('image'), media: { id: 'a1', name: 'a.mp3', kind: 'audio', status: 'draft' }, audioStartMs: 65000, instruction: ' ※ ' })
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_save_group', {
      p_exam: 'e1',
      p_id: null,
      p_group: { instruction: '※', example: null, body: '', transcript: '', media_id: 'a1', audio_start_ms: 65000, option_kind: 'image', option_columns: 2, prompt_mode: 'shown', source_id: null },
    })
    const question = { ...blankQuestion({ optionKind: 'text' }, 3), prompt: ' Câu ', stemBoxes: [' 가 ', ''], correct: 2, options: [{ body: ' a ', media: null }, { body: 'b', media: { id: 'm2', name: 'b.png', kind: 'image' as const, status: 'draft' as const } }] }
    await saveQuestion(client, 'e1', 'g1', null, question)
    expect(client.rpc).toHaveBeenLastCalledWith('fc_exams_save_question', {
      p_exam: 'e1',
      p_group: 'g1',
      p_id: null,
      p_question: { type: 'mcq', prompt: 'Câu', stem_boxes: ['가'], media_id: null, points: 3, options: [{ body: 'a', media_id: null }, { body: 'b', media_id: 'm2' }], correct: 2, accepted: null, explanation: '', tag_ids: [] },
    })
  })

  it('adds a group at a place, and puts one at another', async () => {
    const client = clientReturning({ data: 'g7', error: null }, { data: null, error: null })
    await expect(saveGroupAt(client, 'e1', 2, blankGroup('text'))).resolves.toBe('g7')
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_save_group_at', { p_exam: 'e1', p_position: 2, p_group: expect.objectContaining({ option_kind: 'text', option_columns: 1 }) })
    await placeGroup(client, 'e1', 'g7', 1)
    expect(client.rpc).toHaveBeenLastCalledWith('fc_exams_place_group', { p_exam: 'e1', p_id: 'g7', p_position: 1 })
  })

  it('publishes the draft files of a system exam before the exam, each once', async () => {
    const client = clientReturning({ data: AUTHORING, error: null }, { data: null, error: null })
    const authoring = (await readAuthoring(client, 'e1'))!
    await publishWithMedia(client, authoring)
    expect(client.functions.invoke.mock.calls).toEqual([
      ['media', { body: { action: 'publish', id: 'a1' } }],
      ['media', { body: { action: 'publish', id: 'o1' } }],
    ])
    expect(client.rpc).toHaveBeenLastCalledWith('fc_exams_publish_exam', { p_id: 'e1' })
  })

  it('leaves the files of a personal exam alone', async () => {
    const client = clientReturning({ data: AUTHORING, error: null }, { data: null, error: null })
    const authoring = (await readAuthoring(client, 'e1'))!
    await publishWithMedia(client, { ...authoring, exam: { ...authoring.exam, personal: true } })
    expect(client.functions.invoke).not.toHaveBeenCalled()
    expect(client.rpc).toHaveBeenLastCalledWith('fc_exams_publish_exam', { p_id: 'e1' })
  })
})

describe('a template group as the server describes it', () => {
  it('reads the paper’s first number, the <보기>, the content of each question and the template’s lead-in', async () => {
    const template = { label: '9~12', question_count: 4, has_passage: false, has_passage_image: false, has_transcript: false, question_content: 'text', question_contents: ['image', 'image', 'text', 'text'], has_example: true, instruction: '※ [9～12] 다음 내용과 같은 것을 고르십시오.' }
    const record = { ...AUTHORING, frame: { ...AUTHORING.frame, first_number: 31 }, groups: [{ ...AUTHORING.groups[0], template }] }
    const authoring = await readAuthoring(clientReturning({ data: record, error: null }), 'e1')
    expect(authoring?.frame.firstNumber).toBe(31)
    expect(authoring?.groups[0]?.template).toMatchObject({ questionContents: ['image', 'image', 'text', 'text'], hasExample: true, instruction: '※ [9～12] 다음 내용과 같은 것을 고르십시오.' })
  })
})
