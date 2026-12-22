import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AdminCoinPlan } from '../domain/coin-plan'

import { CoinPlansScreen } from './coin-plans-screen'

type Read = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: readonly AdminCoinPlan[] }
const state = vi.hoisted(() => ({ read: { status: 'loading' } as Read, reload: vi.fn(), online: true }))
const rpc = vi.hoisted(() => ({ saveCoinPlan: vi.fn(), deleteCoinPlan: vi.fn() }))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => state.online }))
vi.mock('../hooks/use-coin-plans', () => ({ useCoinPlans: () => ({ state: state.read, reload: state.reload }) }))
vi.mock('../data/coin-admin', () => rpc)

const plan = (id: string, change: Partial<AdminCoinPlan>): AdminCoinPlan => ({ id, code: `p_${id}`, name: `Gói ${id}`, priceCoins: 300, durationDays: 30, isActive: true, sortOrder: 0, purchaseCount: 12, updatedAt: '2026-12-01T00:00:00Z', ...change })
const PLANS = [plan('m', {}), plan('x', { name: 'Tạo nhầm', durationDays: 7, purchaseCount: 0 }), plan('y', { priceCoins: 2400, durationDays: 365, purchaseCount: 4 }), plan('l', { priceCoins: 5000, durationDays: null, isActive: false, purchaseCount: 1 })]

beforeEach(() => {
  vi.resetAllMocks()
  state.read = { status: 'ready', value: PLANS }
  state.online = true
  rpc.saveCoinPlan.mockResolvedValue('id')
  rpc.deleteCoinPlan.mockResolvedValue(undefined)
})

describe('CoinPlansScreen (SCR-A-COIN-PLANS)', () => {
  it('shows a card per plan with duration, price, purchases and sale state, and the totals (ST-A-COIN-PLANS-LOADED)', () => {
    const { container } = renderWithIntl(<CoinPlansScreen />)
    assertScreenContracts(container)
    const list = screen.getByRole('list', { name: 'Gói Premium' })
    expect(within(list).getByText('Gói m')).not.toHaveClass('break-all')
    expect(within(list).getByText('p_m')).toBeInTheDocument()
    expect(within(list).getByRole('heading', { name: '30 ngày' })).toBeInTheDocument()
    expect(within(list).getByRole('heading', { name: 'Trọn đời' })).toBeInTheDocument()
    expect(within(list).getByText('≈ 10 coin mỗi ngày')).toBeInTheDocument()
    expect(within(list).getByText('Ngừng bán')).toBeInTheDocument()
    expect(screen.getByText('17')).toBeInTheDocument()
    expect(screen.getByText('18.200')).toBeInTheDocument()
  })

  it('adds a plan: names each wrong field and sends nothing, then saves and reads again (ACT-A-COIN-PLANS-ADD, -SAVE, ST-A-COIN-PLANS-VALIDATION, -SAVED)', async () => {
    renderWithIntl(<CoinPlansScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Thêm gói' }))
    const dialog = screen.getByRole('dialog', { name: 'Thêm gói Premium' })
    assertScreenContracts(dialog)
    await userEvent.type(within(dialog).getByLabelText('Mã gói'), 'Gói Tết')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm gói' }))
    expect(within(dialog).getByText('Mã chỉ gồm chữ thường, số và dấu gạch dưới (tối đa 40 ký tự).')).toBeInTheDocument()
    expect(within(dialog).getByText('Giá là số nguyên từ 1 đến 1.000.000.')).toBeInTheDocument()
    expect(rpc.saveCoinPlan).not.toHaveBeenCalled()
    await userEvent.clear(within(dialog).getByLabelText('Mã gói'))
    await userEvent.type(within(dialog).getByLabelText('Mã gói'), 'tet_2027')
    await userEvent.type(within(dialog).getByLabelText('Nhãn nội bộ'), 'Tết 2027')
    await userEvent.type(within(dialog).getByLabelText('Giá (coin)'), '150')
    await userEvent.type(within(dialog).getByLabelText('Thời hạn (ngày)'), '14')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm gói' }))
    await waitFor(() => expect(rpc.saveCoinPlan).toHaveBeenCalledWith(client, { id: null, code: 'tet_2027', name: 'Tết 2027', priceCoins: 150, durationDays: 14, isActive: true, sortOrder: 0 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(state.reload).toHaveBeenCalled()
  })

  it('edits a plan with its code fixed, and keeps the dialog when the server refuses (ACT-A-COIN-PLANS-EDIT, ST-A-COIN-PLANS-SAVE-FAILED)', async () => {
    rpc.saveCoinPlan.mockRejectedValue({ code: '23505' })
    renderWithIntl(<CoinPlansScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Sửa gói Gói y' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa gói Premium' })
    expect(within(dialog).getByLabelText('Mã gói')).toBeDisabled()
    expect(within(dialog).getByLabelText('Giá (coin)')).toHaveValue('2400')
    await userEvent.click(within(dialog).getByRole('switch', { name: 'Đang bán' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveCoinPlan).toHaveBeenCalledWith(client, expect.objectContaining({ id: 'y', isActive: false })))
    expect(screen.getByRole('dialog', { name: 'Sửa gói Premium' })).toBeInTheDocument()
  })

  it('offers Xoá only on a plan nobody bought, asks first, then deletes and reads again (ACT-A-COIN-PLANS-DELETE, ST-A-COIN-PLANS-DELETE-HIDDEN, ST-A-COIN-PLAN-DELETE-OPEN)', async () => {
    renderWithIntl(<CoinPlansScreen />)
    expect(screen.getAllByRole('button', { name: /^Xoá gói/ })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Xoá gói Gói m' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Xoá gói Tạo nhầm' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Xoá gói Premium này?' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByText(/Gói “Tạo nhầm” chưa có lượt mua/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Huỷ' }))
    expect(rpc.deleteCoinPlan).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Xoá gói Tạo nhầm' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Xoá gói' }))
    await waitFor(() => expect(rpc.deleteCoinPlan).toHaveBeenCalledWith(client, 'x'))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã xoá gói.', type: 'success' })))
    expect(state.reload).toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('says a purchase came in when the server refuses the delete (ST-A-COIN-PLAN-DELETE-REFUSED)', async () => {
    rpc.deleteCoinPlan.mockRejectedValue({ code: '23503' })
    renderWithIntl(<CoinPlansScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Xoá gói Tạo nhầm' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Xoá gói' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Gói đã có lượt mua nên không xoá được; hãy ngừng bán.', type: 'error' })))
    expect(state.reload).toHaveBeenCalled()
  })

  it('says when there is no plan, and when the read fails (ST-A-COIN-PLANS-EMPTY, -ERROR, -LOADING)', async () => {
    state.read = { status: 'ready', value: [] }
    const first = renderWithIntl(<CoinPlansScreen />)
    expect(screen.getByText('Chưa có gói nào.')).toBeInTheDocument()
    first.unmount()
    state.read = { status: 'error' }
    const second = renderWithIntl(<CoinPlansScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(state.reload).toHaveBeenCalled()
    second.unmount()
    state.read = { status: 'loading' }
    renderWithIntl(<CoinPlansScreen />)
    expect(screen.getByRole('status', { name: 'Đang tải…' })).toBeInTheDocument()
  })
})
