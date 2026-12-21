import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { listExamCatalogue, saveExamFormat, saveExamType } from './exam-catalogue-admin'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('listExamCatalogue', () => {
  it('maps types and formats, counts as numbers', async () => {
    const client = clientReturning({
      data: {
        types: [{ id: 't1', code: 'topik', name: 'TOPIK', sort_order: 1, active: true, format_count: '4' }],
        formats: [
          { id: 'f1', type_id: 't1', code: 'topik-ii', level_code: 'ii', level_name: 'TOPIK II', delivery: 'pbt', name: 'TOPIK II (PBT)', active: false, frame_count: '4', exam_count: 2 },
          { id: 'f2', type_id: null, code: 'old', level_code: null, level_name: null, delivery: 'ibt', name: 'Old', active: true, frame_count: 0, exam_count: '0' },
        ],
      },
      error: null,
    })
    await expect(listExamCatalogue(client)).resolves.toEqual({
      types: [{ id: 't1', code: 'topik', name: 'TOPIK', sortOrder: 1, active: true, formatCount: 4 }],
      formats: [
        { id: 'f1', typeId: 't1', code: 'topik-ii', levelCode: 'ii', levelName: 'TOPIK II', delivery: 'pbt', name: 'TOPIK II (PBT)', active: false, frameCount: 4, examCount: 2 },
        { id: 'f2', typeId: null, code: 'old', levelCode: null, levelName: null, delivery: 'ibt', name: 'Old', active: true, frameCount: 0, examCount: 0 },
      ],
    })
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_list_exam_catalogue', undefined)
  })

  it('throws what the server refused with', async () => {
    const refusal = { code: '42501', message: 'editor or admin role required' }
    await expect(listExamCatalogue(clientReturning({ data: null, error: refusal }))).rejects.toBe(refusal)
  })
})

describe('saveExamType', () => {
  it('sends every field and resolves to the id', async () => {
    const client = clientReturning({ data: 't9', error: null })
    await expect(saveExamType(client, { id: null, code: 'opic', name: 'OPIc', sortOrder: 6, active: false })).resolves.toBe('t9')
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_save_exam_type', { p_id: null, p_code: 'opic', p_name: 'OPIc', p_sort_order: 6, p_active: false })
  })
})

describe('saveExamFormat', () => {
  it('sends no level as nulls', async () => {
    const client = clientReturning({ data: 'f9', error: null })
    await expect(saveExamFormat(client, { id: null, typeId: 't1', levelCode: null, levelName: null, delivery: 'ibt', name: 'TOPIK (IBT)', active: true })).resolves.toBe('f9')
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_save_exam_format', {
      p_id: null,
      p_type_id: 't1',
      p_level_code: null,
      p_level_name: null,
      p_delivery: 'ibt',
      p_name: 'TOPIK (IBT)',
      p_active: true,
    })
  })
})
