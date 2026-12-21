import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { banCommenter, listReportedComments, moderateComment } from './story-moderation-rpc'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

const record = {
  id: 'k1', body: 'Rude', status: 'auto_hidden', paragraph_id: 'p1', created_at: 't1', story_id: 's1', story_title: 'Talk', chapter_id: 'c1',
  chapter_position: 2, chapter_title: 'Two', author_id: 'u1', author_name: 'Lan', author_banned_until: 'infinity', report_count: 3,
  reasons: { abuse: 2, other: 1 }, notes: ['insults'], last_reported_at: 't2',
}

describe('comment moderation calls (stories.md STY-36, STY-37)', () => {
  it('reads the queue, a permanent ban as "forever"', async () => {
    const client = clientReturning({ data: [record, { ...record, id: 'k2', author_banned_until: null, reasons: null, notes: null }], error: null })
    const queue = await listReportedComments(client)
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_list_comment_reports', {})
    expect(queue[0]).toMatchObject({ id: 'k1', status: 'auto_hidden', chapterPosition: 2, authorBannedUntil: 'forever', reportCount: 3, reasons: { abuse: 2, other: 1 }, notes: ['insults'] })
    expect(queue[1]).toMatchObject({ authorBannedUntil: null, reasons: {}, notes: [] })
  })

  it('decides and bans with the server names', async () => {
    const client = clientReturning({ data: null, error: null })
    await moderateComment(client, 'k1', 'hide', 'Spoils it')
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_moderate_comment', { p_id: 'k1', p_action: 'hide', p_reason: 'Spoils it' })
    await banCommenter(client, 'u1', 'infinity', 'Insults')
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_ban_commenter', { p_user_id: 'u1', p_until: 'infinity', p_reason: 'Insults' })
  })

  it('throws what the server refused', async () => {
    const refusal = { code: '42501', message: 'admin role required' }
    await expect(listReportedComments(clientReturning({ data: null, error: refusal }))).rejects.toBe(refusal)
    await expect(moderateComment(clientReturning({ data: null, error: refusal }), 'k1', 'keep', null)).rejects.toBe(refusal)
    await expect(banCommenter(clientReturning({ data: null, error: refusal }), 'u1', null, null)).rejects.toBe(refusal)
  })
})
