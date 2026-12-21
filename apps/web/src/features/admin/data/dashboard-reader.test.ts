import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { readDashboardStats } from './dashboard-reader'

const record = {
  computed_at: '2026-11-10T12:00:00Z', accounts_total: 10, accounts_new_7d: 2, accounts_new_30d: 5, accounts_deactivated: 1,
  learners_active_today: 3, learners_active_7d: 6, learners_active_30d: 8, decks_total: 20, cards_total: 400, cards_new_30d: 90,
  sessions_30d: 77, device_errors_24h: 4, device_warnings_24h: 9, questions_in_review: 7, exams_draft: 2, daily: [{ day: '2026-11-10', sessions: 5, active_learners: 3, new_cards: 12 }],
}

describe('readDashboardStats', () => {
  it('maps the numbers and the daily series to camelCase', async () => {
    const client = { rpc: vi.fn().mockResolvedValue({ data: record, error: null }) } as unknown as SupabaseClient
    const stats = await readDashboardStats(client)
    expect(client.rpc).toHaveBeenCalledWith('fc_admin_get_dashboard_stats')
    expect(stats).toMatchObject({ accountsTotal: 10, learnersActive7d: 6, deviceErrors24h: 4, questionsInReview: 7, examsDraft: 2, computedAt: '2026-11-10T12:00:00Z' })
    expect(stats.daily).toEqual([{ day: '2026-11-10', sessions: 5, activeLearners: 3, newCards: 12 }])
  })

  it('keeps only the date of a timestamp day key', async () => {
    const withTimestamp = { ...record, daily: [{ day: '2026-11-10T00:00:00+00:00', sessions: 1, active_learners: 1, new_cards: 0 }] }
    const client = { rpc: vi.fn().mockResolvedValue({ data: withTimestamp, error: null }) } as unknown as SupabaseClient
    expect((await readDashboardStats(client)).daily[0]?.day).toBe('2026-11-10')
  })

  it('defaults the newer counts to zero, the week before to null and the recent items to none when an older server leaves them out', async () => {
    const client = { rpc: vi.fn().mockResolvedValue({ data: record, error: null }) } as unknown as SupabaseClient
    const stats = await readDashboardStats(client)
    expect(stats).toMatchObject({
      supportWaiting: 0, sessions7d: 0, examAttempts7d: 0, ebookReads7d: 0, commentsReported: 0, examReportsOpen: 0, ebooksDraft: 0, mediaDraft: 0,
      accountsNewPrev7d: null, learnersActivePrev7d: null, sessionsPrev7d: null, examAttemptsPrev7d: null, ebookReadsPrev7d: null,
    })
    expect(stats.recentItems).toEqual([])
  })

  it('reads a record missing the daily series or a count without throwing', async () => {
    const { daily: _daily, accounts_total: _total, ...partial } = record
    const client = { rpc: vi.fn().mockResolvedValue({ data: { ...partial, recent_items: null }, error: null }) } as unknown as SupabaseClient
    const stats = await readDashboardStats(client)
    expect(stats.daily).toEqual([])
    expect(stats.accountsTotal).toBe(0)
    expect(stats.recentItems).toEqual([])
  })

  it('maps the v2 counts and the recent items, dropping an item of an unknown kind or without an id', async () => {
    const v2 = {
      ...record, support_waiting: 5, accounts_new_prev_7d: 1, learners_active_prev_7d: 4, sessions_7d: 30, sessions_prev_7d: 25, exam_attempts_7d: 9,
      exam_attempts_prev_7d: 11, ebook_reads_7d: 6, ebook_reads_prev_7d: 2, comments_reported: 3, exam_reports_open: 2, ebooks_draft: 1, media_draft: 8,
      recent_items: [
        { kind: 'curated_deck', id: 'd1', title: 'Deck', status: 'draft', updated_at: '2026-12-16T08:00:00Z' },
        { kind: 'exam', id: 'e1', title: null, status: 'published', updated_at: '2026-12-16T07:00:00Z' },
        { kind: 'lesson', id: 'x1', title: 'Unknown', status: 'draft', updated_at: '2026-12-16T06:00:00Z' },
        { kind: 'story', title: 'No id', status: 'draft', updated_at: '2026-12-16T05:00:00Z' },
      ],
    }
    const client = { rpc: vi.fn().mockResolvedValue({ data: v2, error: null }) } as unknown as SupabaseClient
    const stats = await readDashboardStats(client)
    expect(stats).toMatchObject({
      supportWaiting: 5, accountsNewPrev7d: 1, learnersActivePrev7d: 4, sessions7d: 30, sessionsPrev7d: 25, examAttempts7d: 9, examAttemptsPrev7d: 11,
      ebookReads7d: 6, ebookReadsPrev7d: 2, commentsReported: 3, examReportsOpen: 2, ebooksDraft: 1, mediaDraft: 8,
    })
    expect(stats.recentItems).toEqual([
      { kind: 'curatedDeck', id: 'd1', title: 'Deck', status: 'draft', updatedAt: '2026-12-16T08:00:00Z' },
      { kind: 'exam', id: 'e1', title: '', status: 'published', updatedAt: '2026-12-16T07:00:00Z' },
    ])
  })

  it('throws the server error', async () => {
    const client = { rpc: vi.fn().mockResolvedValue({ data: null, error: new Error('denied') }) } as unknown as SupabaseClient
    await expect(readDashboardStats(client)).rejects.toThrow('denied')
  })
})
