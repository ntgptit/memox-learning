import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ClientLogAccount, ClientLogRow } from '../data/client-log-reader'
import { logsHistogramFromCounts, type LogsHistogram } from '../domain/logs-histogram'

import { LogsScreen } from './logs-screen'

type AccountRead = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: ClientLogAccount | null }
type HistogramRead = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: LogsHistogram }
const state = vi.hoisted(() => ({
  account: { status: 'loading' } as AccountRead,
  histogram: { status: 'loading' } as HistogramRead,
}))
const rpc = vi.hoisted(() => ({ readClientLogAccountsPage: vi.fn(), readClientLogsPage: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/client-log-reader', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../data/client-log-reader')>()
  return { ...actual, ...rpc }
})
vi.mock('../hooks/use-client-logs', () => ({
  useClientLogAccount: () => ({ state: state.account, reload: vi.fn() }),
  useClientLogsHistogram: () => ({ state: state.histogram, reload: vi.fn() }),
}))

const ACCOUNT: ClientLogAccount = { id: 'u1', email: 'lan@example.com', entries: 14, devices: ['Android|app', 'Windows|Edge'], lastReceivedAt: '2026-12-09T08:30:00Z' }
const line = (id: string, change: Partial<ClientLogRow> = {}): ClientLogRow => ({
  id,
  receivedAt: '2026-12-09T08:30:00Z',
  occurredAt: '2026-12-09T08:29:58Z',
  level: 'error',
  logger: 'sync',
  message: 'Upload failed: 503 from PowerSync',
  details: 'Error: 503\n    at upload (connector.ts:42)',
  deviceId: 'd1',
  ownerId: 'u1',
  sessionId: 's1',
  appVersion: '2.4.1',
  context: { path: '/study', online: true },
  device: 'Android|app',
  ...change,
})

const HISTOGRAM_NOW = new Date('2026-12-09T08:30:00Z')
const SAMPLE_HISTOGRAM = logsHistogramFromCounts(
  [{ hourStart: '2026-12-09T08:00:00.000Z', errors: 4, warnings: 2 }],
  HISTOGRAM_NOW,
)

beforeEach(() => {
  vi.resetAllMocks()
  state.account = { status: 'ready', value: ACCOUNT }
  state.histogram = { status: 'ready', value: SAMPLE_HISTOGRAM }
  rpc.readClientLogAccountsPage.mockResolvedValue({ rows: [ACCOUNT], total: 1 })
  rpc.readClientLogsPage.mockResolvedValue({ rows: [line('l1'), line('l2', { level: 'warn', message: 'Slow query', details: null, context: { online: false } })], total: 2 })
})

describe('LogsScreen (SCR-A-LOGS)', () => {
  it('lists the accounts that sent lines and shows the 24h histogram on landing (ST-A-LOGS-LOADED, ST-A-LOGS-HISTOGRAM, ACT-A-LOGS-ACCOUNT)', async () => {
    const { container } = await renderWithRouter(<LogsScreen />, '/admin/logs')
    const table = await screen.findByRole('table', { name: 'Người dùng có nhật ký' })
    assertScreenContracts(container)
    expect(within(table).getByRole('link', { name: 'lan@example.com' })).toHaveAttribute('href', '/admin/logs?owner=u1')
    expect(within(table).getByText('Android · App, Windows · Edge')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Biến động lỗi 24 giờ' })).toBeInTheDocument()
    expect(rpc.readClientLogsPage).not.toHaveBeenCalled()
  })

  it('shows one account\'s lines with level, offline mark, device and version (ST-A-LOGS-LOADED, ST-A-LOGS-OFFLINE-ENTRY)', async () => {
    const { container } = await renderWithRouter(<LogsScreen />, '/admin/logs?owner=u1')
    expect(await screen.findByRole('heading', { level: 1, name: 'lan@example.com' })).toBeInTheDocument()
    assertScreenContracts(container)
    const table = await screen.findByRole('table', { name: 'Nhật ký thiết bị' })
    expect(within(table).getByText('Lỗi')).toBeInTheDocument()
    expect(within(table).getByText('ngoại tuyến')).toBeInTheDocument()
    expect(within(table).getAllByText('2.4.1')).toHaveLength(2)
    expect(rpc.readClientLogsPage).toHaveBeenCalledWith(client, expect.objectContaining({ filters: { owner: 'u1' } }), expect.any(Date))
  })

  it('views a whole line and narrows to its version (ACT-A-LOGS-VIEW, SCR-A-TABLE-ROW-VIEW)', async () => {
    const { router } = await renderWithRouter(<LogsScreen />, '/admin/logs?owner=u1')
    const table = await screen.findByRole('table', { name: 'Nhật ký thiết bị' })
    await userEvent.click(within(table).getAllByRole('button', { name: /^Xem chi tiết:/ })[0] as HTMLElement)
    const dialog = await screen.findByRole('dialog', { name: 'Lỗi' })
    expect(within(dialog).getByText(/at upload \(connector\.ts:42\)/)).toBeInTheDocument()
    expect(within(dialog).getByText('/study')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Chỉ xem bản 2.4.1' }))
    await waitFor(() => expect(router.state.location.search).toMatchObject({ owner: 'u1', version: '2.4.1' }))
    expect(await screen.findByRole('button', { name: 'Bỏ lọc bản 2.4.1' })).toBeInTheDocument()
  })

  it('says when the account sent nothing that matches, and when nothing matches (ST-A-LOGS-ACCOUNT-GONE, -EMPTY)', async () => {
    state.account = { status: 'ready', value: null }
    rpc.readClientLogsPage.mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<LogsScreen />, '/admin/logs?owner=u1')
    expect(await screen.findByText('Người dùng này không có nhật ký nào khớp bộ lọc.')).toBeInTheDocument()
    expect(await screen.findByText(/Không có nhật ký nào khớp bộ lọc\./)).toBeInTheDocument()
  })

  it('reports a failed read with a retry (ST-A-LOGS-ERROR)', async () => {
    rpc.readClientLogAccountsPage.mockReset()
    rpc.readClientLogAccountsPage.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ rows: [ACCOUNT], total: 1 })
    await renderWithRouter(<LogsScreen />, '/admin/logs')
    expect(await screen.findByText('Không tải được nhật ký.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByRole('table', { name: 'Người dùng có nhật ký' })).toBeInTheDocument()
  })

  it('renders the server-backed 24h spike histogram, updates URL hour filter, and handles clipboard copy cleanly (ST-A-LOGS-HISTOGRAM, ACT-A-LOGS-HISTOGRAM-HOUR)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const { router } = await renderWithRouter(<LogsScreen />, '/admin/logs?owner=u1&page=2')
    const histogram = await screen.findByRole('group', { name: 'Biến động lỗi 24 giờ' })
    const bars = within(histogram).getAllByRole('button')
    expect(bars).toHaveLength(24)
    await userEvent.click(bars[23] as HTMLElement)
    await waitFor(() => expect(router.state.location.search).toMatchObject({ owner: 'u1', hour: '2026-12-09T08:00:00.000Z' }))
    expect(router.state.location.search).not.toHaveProperty('page')
    expect(await screen.findByRole('button', { name: /^Bỏ lọc khung/ })).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Nhật ký thiết bị' })
    await userEvent.click(within(table).getAllByRole('button', { name: /^Xem chi tiết:/ })[0] as HTMLElement)
    const dialog = await screen.findByRole('dialog', { name: 'Lỗi' })
    expect(within(dialog).getByText('Thời gian xảy ra')).toBeInTheDocument()
    expect(within(dialog).getByText('Thời gian nhận')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sao chép JSON' }))
    expect(await within(dialog).findByRole('button', { name: 'Đã chép JSON' })).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledTimes(1)
    writeText.mockRejectedValueOnce(new Error('denied'))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đã chép JSON' }))
    expect(await within(dialog).findByRole('button', { name: 'Không sao chép được' })).toBeInTheDocument()
  })
})
