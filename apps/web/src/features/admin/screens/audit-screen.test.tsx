import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AuditLogRow } from '../data/audit-log-reader'

import { AuditScreen } from './audit-screen'

const rpc = vi.hoisted(() => ({ readAuditLogsPage: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/audit-log-reader', () => rpc)

const entry = (id: number, change: Partial<AuditLogRow> = {}): AuditLogRow => ({
  id,
  occurredAt: '2026-12-09T08:30:00Z',
  actorId: 'a1b2c3d4-0000',
  actorEmail: 'admin@memox.app',
  action: 'role.granted',
  targetType: 'user',
  targetId: '0f1e2d3c-4b5a',
  before: null,
  after: { role: 'editor' },
  reason: null,
  ...change,
})

beforeEach(() => {
  vi.resetAllMocks()
  rpc.readAuditLogsPage.mockResolvedValue({ rows: [entry(1), entry(2, { actorId: null, actorEmail: null, action: 'user.deactivated', reason: 'Spam', before: { status: 'active' }, after: { status: 'deactivated', ip: 'unknown' } })], total: 2 })
})

describe('AuditScreen (SCR-A-AUDIT)', () => {
  it('lists who did what to which account, the system when there is no actor (ST-A-AUDIT-LOADED)', async () => {
    const { container } = await renderWithRouter(<AuditScreen />, '/admin/audit')
    const table = await screen.findByRole('table', { name: 'Lịch sử thao tác quản trị' })
    assertScreenContracts(container)
    expect(within(table).getByText('Cấp vai trò Biên tập viên')).toBeInTheDocument()
    expect(within(table).getByText('admin@memox.app')).toBeInTheDocument()
    expect(within(table).getByText('Hệ thống')).toBeInTheDocument()
    expect(within(table).getAllByText('Tài khoản 0f1e2d3c')).toHaveLength(2)
  })

  it('views one entry with its reason and values before and after, read only (ACT-A-AUDIT-VIEW, SCR-A-TABLE-ROW-VIEW)', async () => {
    await renderWithRouter(<AuditScreen />, '/admin/audit')
    const table = await screen.findByRole('table', { name: 'Lịch sử thao tác quản trị' })
    await userEvent.click(within(table).getByRole('button', { name: /^Xem chi tiết: Vô hiệu hoá tài khoản/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Vô hiệu hoá tài khoản' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByText('Spam')).toBeInTheDocument()
    expect(within(dialog).getByText('Đang hoạt động')).toBeInTheDocument()
    expect(within(dialog).getByText('Đã vô hiệu hoá')).toBeInTheDocument()
    expect(within(dialog).getAllByText('Trạng thái:', { exact: false })).toHaveLength(2)
    expect(within(dialog).getByText('ip:', { exact: false })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /Xoá|Sửa/ })).toBeNull()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('reads one account when opened from it, and clears that filter (ACT-A-AUDIT-FILTER, -CLEAR)', async () => {
    const { router } = await renderWithRouter(<AuditScreen />, '/admin/audit?target=0f1e2d3c-4b5a')
    await userEvent.click(await screen.findByRole('button', { name: 'Bỏ lọc tài khoản 0f1e2d3c' }))
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('target'))
    expect(rpc.readAuditLogsPage).toHaveBeenLastCalledWith(client, expect.objectContaining({ filters: {} }), expect.any(Date))
  })

  it('says when nothing matches, and retries after a failure (ST-A-AUDIT-EMPTY, -ERROR, ACT-A-AUDIT-REFRESH)', async () => {
    rpc.readAuditLogsPage.mockReset()
    rpc.readAuditLogsPage.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<AuditScreen />, '/admin/audit')
    expect(await screen.findByText('Không tải được lịch sử thao tác.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Chưa có thao tác nào khớp bộ lọc.')).toBeInTheDocument()
  })
})
