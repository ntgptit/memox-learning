import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { listManagedFrames, saveSectionTemplates } from './exam-templates'

const clientReturning = (data: unknown) => ({ rpc: vi.fn().mockResolvedValue({ data, error: null }) }) as unknown as SupabaseClient

const frameRow = (id: string, status: string) => ({
  id, format_id: 'f1', format_code: 'topik-ii', format_name: 'TOPIK II (PBT)', delivery: 'pbt', type_name: 'TOPIK', level_name: 'TOPIK II', version: 3, status,
  edition: '83–', effective_from: null, regulation_note: '', skill: 'reading', question_count: 50, duration_seconds: 4200, max_score: 100, first_number: 1,
  points: null, bands: [], section_id: `s-${id}`, group_count: 0, consistent: false, exam_count: 0, published_count: 0,
})

describe('listManagedFrames', () => {
  it('offers the draft and active frames, not the retired ones, with their section', async () => {
    const frames = await listManagedFrames(clientReturning([frameRow('b1', 'active'), frameRow('b2', 'draft'), frameRow('b3', 'retired')]))
    expect(frames.map((frame) => [frame.blueprintId, frame.status, frame.sectionId])).toEqual([
      ['b1', 'active', 's-b1'],
      ['b2', 'draft', 's-b2'],
    ])
    expect(frames[0]).toMatchObject({ levelName: 'TOPIK II', skill: 'reading', questionCount: 50, version: 3 })
  })
})

describe('saveSectionTemplates', () => {
  it('sends the groups in order, a new one without an id, and resolves to how many there are', async () => {
    const client = clientReturning(2)
    await expect(
      saveSectionTemplates(client, 's1', [
        { id: 't1', label: '1~2', questionCount: 2, hasPassage: false, questionContent: 'text' },
        { id: null, label: '3~6', questionCount: 4, hasPassage: true, questionContent: 'image' },
      ]),
    ).resolves.toBe(2)
    expect(client.rpc).toHaveBeenCalledWith('fc_exams_save_section_templates', {
      p_section: 's1',
      p_groups: [
        { id: 't1', label: '1~2', question_count: 2, has_passage: false, question_content: 'text' },
        { label: '3~6', question_count: 4, has_passage: true, question_content: 'image' },
      ],
    })
  })
})
