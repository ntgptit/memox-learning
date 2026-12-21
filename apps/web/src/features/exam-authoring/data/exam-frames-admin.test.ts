import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { deleteFrame, listFramesManage, saveFrame, setFrameStatus } from './exam-frames-admin'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

const row = {
  id: 'b1',
  format_id: 'f1',
  format_code: 'topik-ii',
  format_name: 'TOPIK II (PBT)',
  delivery: 'pbt',
  type_name: 'TOPIK',
  level_name: 'TOPIK II',
  version: 2,
  status: 'active',
  edition: null,
  effective_from: '2026-11-20',
  regulation_note: '',
  skill: 'reading',
  question_count: 50,
  duration_seconds: 4200,
  max_score: 100,
  first_number: 1,
  points: null,
  bands: [{ level: 0, min_total: 0 }, { level: 3, min_total: 40 }],
  section_id: 's1',
  group_count: '19',
  consistent: true,
  exam_count: '3',
  published_count: 1,
}

describe('listFramesManage', () => {
  it('maps the frames, numbers as numbers', async () => {
    const client = clientReturning({ data: [row], error: null })
    const [frame] = await listFramesManage(client)
    expect(frame).toMatchObject({ id: 'b1', formatId: 'f1', status: 'active', edition: null, durationSeconds: 4200, groupCount: 19, examCount: 3, bands: [{ level: 0, minTotal: 0 }, { level: 3, minTotal: 40 }] })
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_list_frames_manage', undefined)
  })
})

describe('listFramesManage with a frame of a skill the app does not author', () => {
  it('leaves that frame out instead of failing the whole page', async () => {
    const frames = await listFramesManage(clientReturning({ data: [row, { ...row, id: 'b2', skill: 'writing' }], error: null }))
    expect(frames.map((frame) => frame.id)).toEqual(['b1'])
  })
})

describe('saveFrame', () => {
  it('sends the sheet with the server names and resolves to the frame it saved', async () => {
    const client = clientReturning({ data: 'b9', error: null })
    const input = { formatId: null, skill: 'reading' as const, edition: null, effectiveFrom: null, regulationNote: '', questionCount: 4, durationSeconds: 600, maxScore: 8, firstNumber: 1, points: [2, 2, 2, 2], bands: [{ level: 0, minTotal: 0 }] }
    await expect(saveFrame(client, 'b1', input)).resolves.toBe('b9')
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_save_frame', {
      p_id: 'b1',
      p_frame: { format_id: null, skill: 'reading', edition: null, effective_from: null, regulation_note: '', question_count: 4, duration_seconds: 600, max_score: 8, first_number: 1, points: [2, 2, 2, 2], bands: [{ level: 0, min_total: 0 }] },
    })
  })
})

describe('setFrameStatus and deleteFrame', () => {
  it('call their routine and throw what the server refused with', async () => {
    const client = clientReturning({ data: null, error: null })
    await setFrameStatus(client, 'b1', 'retired')
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_set_frame_status', { p_id: 'b1', p_status: 'retired' })
    const refusal = { code: '23514', message: 'only a draft frame no exam uses is deleted' }
    await expect(deleteFrame(clientReturning({ data: null, error: refusal }), 'b1')).rejects.toBe(refusal)
  })
})
