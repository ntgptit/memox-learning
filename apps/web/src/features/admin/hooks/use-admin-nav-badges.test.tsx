import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearRemoteReadCache } from '@/shared/hooks/remote-read-cache'

import { NAV_BADGES_STALE_MS, useAdminNavBadges } from './use-admin-nav-badges'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
const client = { rpc: mocks.rpc }

const record = (supportWaiting: number) => ({
  computed_at: '2026-12-16T08:00:00Z', accounts_total: 1, accounts_new_7d: 0, accounts_new_30d: 0, accounts_deactivated: 0, learners_active_today: 0,
  learners_active_7d: 0, learners_active_30d: 0, decks_total: 0, cards_total: 0, cards_new_30d: 0, sessions_30d: 0, device_errors_24h: 7,
  device_warnings_24h: 2, questions_in_review: 1, exams_draft: 0, support_waiting: supportWaiting, comments_reported: 3, exam_reports_open: 6, daily: [],
})

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('useAdminNavBadges', () => {
  beforeEach(() => {
    clearRemoteReadCache()
    mocks.rpc.mockReset()
    mocks.rpc.mockResolvedValue({ data: record(5), error: null })
  })

  afterEach(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
  })

  it('reads the four badge counts once from the dashboard read', async () => {
    const { result } = renderHook(() => useAdminNavBadges(true))
    expect(result.current.counts).toBeNull()
    await waitFor(() => expect(result.current.counts).toEqual({ supportWaiting: 5, commentsReported: 3, examReportsOpen: 6, deviceErrors24h: 7 }))
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.rpc).toHaveBeenCalledWith('fc_admin_get_dashboard_stats')
  })

  it('does not read again when the frame re-renders on another page', async () => {
    const { result, rerender } = renderHook(() => useAdminNavBadges(true))
    await waitFor(() => expect(result.current.counts).not.toBeNull())
    rerender()
    rerender()
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
  })

  it('reads nothing and shows no badge for a viewer without the dashboard permission', async () => {
    const { result } = renderHook(() => useAdminNavBadges(false))
    await Promise.resolve()
    expect(mocks.rpc).not.toHaveBeenCalled()
    expect(result.current.counts).toBeNull()
  })

  it('reads again on refresh', async () => {
    const { result } = renderHook(() => useAdminNavBadges(true))
    await waitFor(() => expect(result.current.counts?.supportWaiting).toBe(5))
    mocks.rpc.mockResolvedValue({ data: record(2), error: null })
    act(() => result.current.refresh())
    await waitFor(() => expect(result.current.counts?.supportWaiting).toBe(2))
    expect(mocks.rpc).toHaveBeenCalledTimes(2)
  })

  it('reads again when the tab comes back after the counts went stale, not before', async () => {
    let clock = 1_000_000
    const now = () => clock
    const { result } = renderHook(() => useAdminNavBadges(true, now))
    await waitFor(() => expect(result.current.counts).not.toBeNull())
    clock += NAV_BADGES_STALE_MS - 1
    act(() => setVisibility('visible'))
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    clock += 1
    act(() => setVisibility('hidden'))
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    act(() => setVisibility('visible'))
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(2))
  })
})
