import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ClientLogIssue } from '../data/client-log-issues'

import { LogIssuesScreen } from './log-issues-screen'

type IssuesRead = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: ClientLogIssue[] }
const state = vi.hoisted(() => ({ issues: { status: 'loading' } as IssuesRead, reload: vi.fn() }))
const rpc = vi.hoisted(() => ({ setClientLogIssueStatus: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/client-log-issues', async (importOriginal) => ({ ...(await importOriginal<typeof import('../data/client-log-issues')>()), ...rpc }))
vi.mock('../hooks/use-client-log-issues', () => ({ useClientLogIssues: () => ({ state: state.issues, reload: state.reload }) }))

const issue = (fingerprint: string, change: Partial<ClientLogIssue> = {}): ClientLogIssue => ({
  fingerprint,
  pattern: 'app-sync · PowerSync connect failed · ',
  logger: 'app-sync',
  level: 'error',
  sampleMessage: 'PowerSync connect failed',
  sampleDetails: 'Error: socket closed',
  lines: 12,
  sessions: 3,
  owners: 1,
  devices: 2,
  firstSeen: '2026-12-11T10:00:00Z',
  lastSeen: '2026-12-18T09:00:00Z',
  appVersions: ['a1b2c3d'],
  envs: ['production'],
  daily: [0, 0, 1, 2, 3, 4, 2],
  isNew: false,
  isRegressed: false,
  status: 'open',
  defectId: null,
  note: null,
  ...change,
})

beforeEach(() => {
  vi.resetAllMocks()
  state.issues = { status: 'ready', value: [issue('a'.repeat(32), { isRegressed: true, status: 'resolved' }), issue('b'.repeat(32), { sampleMessage: 'reading the exams failed', logger: 'exam-read', isNew: true })] }
  rpc.setClientLogIssueStatus.mockResolvedValue(undefined)
})

describe('LogIssuesScreen (SCR-A-LOG-ISSUES)', () => {
  it('lists the issues in the order of the server with their flags and week (ST-A-LOG-ISSUES-LOADED)', async () => {
    const { container } = await renderWithRouter(<LogIssuesScreen />, '/admin/logs/issues')
    const table = await screen.findByRole('table', { name: 'Vấn đề từ thiết bị' })
    assertScreenContracts(container)
    const rows = within(table).getAllByRole('row').slice(1)
    expect(within(rows[0]!).getByText('Tái phát')).toBeInTheDocument()
    expect(within(rows[0]!).getByText('Đã sửa')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('Mới')).toBeInTheDocument()
    expect(within(rows[0]!).getByLabelText('7 ngày qua, cũ trước: 0, 0, 1, 2, 3, 4, 2')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Theo tài khoản' })).toHaveAttribute('href', '/admin/logs')
  })

  it('shows the empty and failed states (ST-A-LOG-ISSUES-EMPTY, ST-A-LOG-ISSUES-ERROR)', async () => {
    state.issues = { status: 'ready', value: [] }
    const { unmount } = await renderWithRouter(<LogIssuesScreen />, '/admin/logs/issues')
    expect(await screen.findByText('Không có cảnh báo hay lỗi nào trong khoảng này.')).toBeInTheDocument()
    unmount()
    state.issues = { status: 'error' }
    await renderWithRouter(<LogIssuesScreen />, '/admin/logs/issues')
    expect(await screen.findByText(/Không tải được danh sách vấn đề/)).toBeInTheDocument()
  })

  it('opens an issue and saves its status with a defect id, then reloads (ACT-A-LOG-ISSUES-STATUS, ST-A-LOG-ISSUES-SAVING)', async () => {
    const user = userEvent.setup()
    await renderWithRouter(<LogIssuesScreen />, '/admin/logs/issues')
    await user.click(within(await screen.findByRole('table', { name: 'Vấn đề từ thiết bị' })).getByRole('button', { name: 'Xem vấn đề: reading the exams failed' }))
    const dialog = await screen.findByRole('dialog')
    assertScreenContracts(dialog)
    expect(within(dialog).getByText('Error: socket closed')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Mã sổ lỗi'), '2026-12-18-exam-read')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu trạng thái' }))
    await waitFor(() =>
      expect(rpc.setClientLogIssueStatus).toHaveBeenCalledWith(client, { fingerprint: 'b'.repeat(32), status: 'open', defectId: '2026-12-18-exam-read', resolvedInVersion: '', note: '' }),
    )
    expect(state.reload).toHaveBeenCalled()
  })

  it('keeps the form and says so when saving fails', async () => {
    rpc.setClientLogIssueStatus.mockRejectedValue(new Error('offline'))
    const user = userEvent.setup()
    await renderWithRouter(<LogIssuesScreen />, '/admin/logs/issues')
    await user.click(within(await screen.findByRole('table', { name: 'Vấn đề từ thiết bị' })).getByRole('button', { name: 'Xem vấn đề: reading the exams failed' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Ghi chú'), 'looking')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu trạng thái' }))
    expect(await within(dialog).findByText('Không lưu được trạng thái.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Ghi chú')).toHaveValue('looking')
    expect(state.reload).not.toHaveBeenCalled()
  })
})
