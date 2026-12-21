import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { restoreExams, softDeleteExams } from './exam-trash-admin'

describe('exam trash', () => {
  it('sends the ids and answers how many changed', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 2, error: null })
    const client = { rpc } as unknown as SupabaseClient
    expect(await softDeleteExams(client, ['a', 'b', 'c'])).toBe(2)
    expect(rpc).toHaveBeenLastCalledWith('fc_exams_soft_delete_exams', { p_ids: ['a', 'b', 'c'] })
    expect(await restoreExams(client, ['a'])).toBe(2)
    expect(rpc).toHaveBeenLastCalledWith('fc_exams_restore_exams', { p_ids: ['a'] })
  })

  it('throws the server error', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: '42501' } })
    await expect(softDeleteExams({ rpc } as unknown as SupabaseClient, ['a'])).rejects.toMatchObject({ code: '42501' })
  })
})
