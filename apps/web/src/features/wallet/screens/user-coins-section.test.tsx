import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AdminCoinTransaction, AdminWallet } from '../data/coin-admin'

import { UserCoinsSection } from './user-coins-section'

const client = vi.hoisted(() => ({}))
const rpc = vi.hoisted(() => ({ getUserWallet: vi.fn(), listCoinTransactions: vi.fn(), adjustCoins: vi.fn(), grantPremium: vi.fn(), revokePremium: vi.fn(), COIN_TRANSACTION_PAGE_SIZE: 2 }))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('../data/coin-admin', () => rpc)

const WALLET: AdminWallet = { balance: 120, premiumUntil: null, isLifetime: false, isPremium: false }
const row = (id: number, change: Partial<AdminCoinTransaction> = {}): AdminCoinTransaction => ({
  id,
  kind: 'admin_credit',
  delta: 100,
  balanceAfter: 100,
  reason: `Lý do ${id}`,
  durationDays: null,
  actorEmail: 'boss@example.com',
  createdAt: '2026-12-01T08:00:00Z',
  ...change,
})

beforeEach(() => {
  vi.resetAllMocks()
  rpc.getUserWallet.mockResolvedValue(WALLET)
  rpc.listCoinTransactions.mockResolvedValue([row(1), row(2, { kind: 'admin_debit', delta: -30, balanceAfter: 70 })])
  rpc.adjustCoins.mockResolvedValue(150)
})

describe('UserCoinsSection (SCR-A-USER, Coin và Premium)', () => {
  it('shows the balance, Premium and the ledger, and loads the next page (ACT-A-USER-COINS-HISTORY)', async () => {
    const { container } = renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    expect(await screen.findByText('120 coin')).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.getByText('Không có')).toBeInTheDocument()
    const ledger = await screen.findByRole('list', { name: 'Lịch sử' })
    expect(within(ledger).getAllByRole('listitem')).toHaveLength(2)
    expect(within(ledger).getByText('−30')).toBeInTheDocument()
    rpc.listCoinTransactions.mockResolvedValue([row(3, { kind: 'plan_purchase', delta: -300, durationDays: 30, actorEmail: null })])
    await userEvent.click(screen.getByRole('button', { name: 'Tải thêm' }))
    await waitFor(() => expect(within(ledger).getAllByRole('listitem')).toHaveLength(3))
    expect(rpc.listCoinTransactions).toHaveBeenLastCalledWith(client, 'u1', 2)
    expect(within(ledger).getByText('Mua Premium 30 ngày')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tải thêm' })).toBeNull()
  })

  it('shows only Nạp and Trừ to a viewer who adjusts coins but does not grant Premium', async () => {
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium={false} />)
    expect(await screen.findByRole('button', { name: 'Nạp' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Trừ' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cấp Premium' })).toBeNull()
  })

  it('shows only Cấp Premium to a viewer who grants Premium but does not adjust coins', async () => {
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins={false} canGrantPremium />)
    expect(await screen.findByRole('button', { name: 'Cấp Premium' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nạp' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Trừ' })).toBeNull()
  })

  it('hides Nạp and Trừ when the viewer may not adjust (ST-A-USER-COINS-READ-ONLY)', async () => {
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins={false} canGrantPremium={false} />)
    await screen.findByText('120 coin')
    expect(screen.queryByRole('button', { name: 'Nạp' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Trừ' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cấp Premium' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Thu hồi Premium' })).toBeNull()
  })

  it('says when there is no transaction, and when the read fails, with a retry (ST-A-USER-COINS-EMPTY, -ERROR)', async () => {
    rpc.listCoinTransactions.mockResolvedValue([])
    const first = renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    expect(await screen.findByText('Chưa có giao dịch nào.')).toBeInTheDocument()
    first.unmount()
    rpc.getUserWallet.mockRejectedValue(new Error('down'))
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    expect(await screen.findByText('Không đọc được ví của tài khoản này.')).toBeInTheDocument()
    rpc.getUserWallet.mockResolvedValue(WALLET)
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('120 coin')).toBeInTheDocument()
  })

  it('credits: refuses an empty form, adds quick amounts, then sends once and reads again (ACT-A-USER-COINS-ADJUST, ST-A-USER-COINS-VALIDATION)', async () => {
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    await userEvent.click(await screen.findByRole('button', { name: 'Nạp' }))
    const dialog = screen.getByRole('dialog', { name: 'Nạp coin' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Nạp coin' }))
    expect(within(dialog).getByText('Nhập số coin.')).toBeInTheDocument()
    expect(within(dialog).getByText('Nhập lý do.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Số coin')).toHaveAttribute('aria-invalid', 'true')
    expect(rpc.adjustCoins).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('button', { name: '+10' }))
    await userEvent.click(within(dialog).getByRole('button', { name: '+50' }))
    expect(within(dialog).getByLabelText('Số coin')).toHaveValue('60')
    expect(within(dialog).getByRole('status')).toHaveTextContent('180')
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Quà tặng')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Nạp coin' }))
    await waitFor(() => expect(rpc.adjustCoins).toHaveBeenCalledWith(client, { userId: 'u1', delta: 60, reason: 'Quà tặng', requestId: expect.any(String) }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã cập nhật số dư: 150.', type: 'success' }))
    expect(rpc.getUserWallet).toHaveBeenCalledTimes(2)
  })

  it('debits: an amount over the balance disables the button; a refusal keeps the dialog (ST-A-USER-COINS-ADJUST-FAILED)', async () => {
    rpc.adjustCoins.mockRejectedValue({ code: '23514' })
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    await userEvent.click(await screen.findByRole('button', { name: 'Trừ' }))
    const dialog = screen.getByRole('dialog', { name: 'Trừ coin' })
    await userEvent.type(within(dialog).getByLabelText('Số coin'), '200')
    expect(within(dialog).getByText('Vượt số dư 80')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Trừ coin' })).toBeDisabled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tất cả' }))
    expect(within(dialog).getByLabelText('Số coin')).toHaveValue('120')
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Nạp nhầm')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Trừ coin' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Số dư không đủ để trừ.', type: 'error' })))
    expect(rpc.adjustCoins).toHaveBeenCalledWith(client, expect.objectContaining({ delta: -120 }))
    expect(screen.getByRole('dialog', { name: 'Trừ coin' })).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Lý do')).toHaveValue('Nạp nhầm')
  })

  it('grants Premium by days: shows the end after the grant, refuses a bad form, then sends once and reads again (ACT-A-USER-PREMIUM-GRANT, ST-A-USER-PREMIUM-GRANT-OPEN, -VALIDATION)', async () => {
    rpc.grantPremium.mockResolvedValue({ ...WALLET, premiumUntil: '2027-01-11T10:00:00Z', isPremium: true })
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    expect(await screen.findByRole('button', { name: 'Cấp Premium' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Thu hồi Premium' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Cấp Premium' }))
    const dialog = screen.getByRole('dialog', { name: 'Cấp Premium' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByRole('radio', { name: /Số ngày/ })).toBeChecked()
    expect(within(dialog).getByLabelText('Số ngày')).toHaveValue('30')
    expect(within(dialog).getByRole('status')).toHaveTextContent('Hạn mới')
    await userEvent.clear(within(dialog).getByLabelText('Số ngày'))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cấp Premium' }))
    expect(within(dialog).getByText('Nhập số ngày.')).toBeInTheDocument()
    expect(within(dialog).getByText('Nhập lý do.')).toBeInTheDocument()
    expect(rpc.grantPremium).not.toHaveBeenCalled()
    await userEvent.type(within(dialog).getByLabelText('Số ngày'), '30')
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Bù lỗi')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cấp Premium' }))
    await waitFor(() => expect(rpc.grantPremium).toHaveBeenCalledWith(client, { userId: 'u1', days: 30, lifetime: false, reason: 'Bù lỗi', requestId: expect.any(String) }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã cấp Premium.', type: 'success' }))
    expect(rpc.getUserWallet).toHaveBeenCalledTimes(2)
  })

  it('grants lifetime, and keeps the dialog when the server refuses (ST-A-USER-PREMIUM-GRANT-REFUSED)', async () => {
    rpc.grantPremium.mockRejectedValue({ code: '23514' })
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    await userEvent.click(await screen.findByRole('button', { name: 'Cấp Premium' }))
    const dialog = screen.getByRole('dialog', { name: 'Cấp Premium' })
    await userEvent.click(within(dialog).getByRole('radio', { name: /Trọn đời/ }))
    expect(within(dialog).queryByLabelText('Số ngày')).toBeNull()
    expect(within(dialog).getByRole('status')).toHaveTextContent('Trọn đời')
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Đối tác')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cấp Premium' }))
    await waitFor(() => expect(rpc.grantPremium).toHaveBeenCalledWith(client, expect.objectContaining({ days: null, lifetime: true })))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Tài khoản này đã có Premium trọn đời.', type: 'error' })))
    expect(screen.getByRole('dialog', { name: 'Cấp Premium' })).toBeInTheDocument()
  })

  it('cannot grant more on a lifetime account; revokes an active Premium after a reason, saying no coin is refunded (ACT-A-USER-PREMIUM-REVOKE, ST-A-USER-PREMIUM-REVOKE-OPEN, -VALIDATION)', async () => {
    rpc.getUserWallet.mockResolvedValue({ ...WALLET, isLifetime: true, isPremium: true })
    rpc.revokePremium.mockResolvedValue({ ...WALLET, premiumUntil: '2026-12-12T10:00:00Z' })
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    expect(await screen.findByRole('button', { name: 'Cấp Premium' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Thu hồi Premium' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Thu hồi Premium?' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByText(/không hoàn coin/)).toBeInTheDocument()
    const confirm = within(dialog).getByRole('button', { name: 'Thu hồi' })
    expect(confirm).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Lạm dụng')
    await userEvent.click(confirm)
    await waitFor(() => expect(rpc.revokePremium).toHaveBeenCalledWith(client, { userId: 'u1', reason: 'Lạm dụng', requestId: expect.any(String) }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã thu hồi Premium.', type: 'success' })))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('keeps the revoke dialog when the server refuses (ST-A-USER-PREMIUM-REVOKE-REFUSED)', async () => {
    rpc.getUserWallet.mockResolvedValue({ ...WALLET, premiumUntil: '2027-01-01T00:00:00Z', isPremium: true })
    rpc.revokePremium.mockRejectedValue({ code: '42501' })
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thu hồi Premium' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Thu hồi Premium?' })
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Lạm dụng')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thu hồi' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chỉ super admin được cấp hoặc thu hồi Premium, và không cho chính mình.', type: 'error' })))
    expect(screen.getByRole('alertdialog', { name: 'Thu hồi Premium?' })).toBeInTheDocument()
  })

  it('sends the same request id again after a refusal, and a new one for a new dialog (COIN-62)', async () => {
    rpc.grantPremium.mockRejectedValueOnce(new Error('network down')).mockResolvedValue({ ...WALLET, premiumUntil: '2027-01-11T10:00:00Z', isPremium: true })
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    await userEvent.click(await screen.findByRole('button', { name: 'Cấp Premium' }))
    const dialog = screen.getByRole('dialog', { name: 'Cấp Premium' })
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Bù lỗi')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cấp Premium' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ type: 'error' })))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cấp Premium' }))
    await waitFor(() => expect(rpc.grantPremium).toHaveBeenCalledTimes(2))
    const [first, second] = rpc.grantPremium.mock.calls.map((call) => (call[1] as { requestId: string }).requestId)
    expect(second).toBe(first)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await userEvent.click(screen.getByRole('button', { name: 'Cấp Premium' }))
    const again = screen.getByRole('dialog', { name: 'Cấp Premium' })
    await userEvent.type(within(again).getByLabelText('Lý do'), 'Tặng')
    await userEvent.click(within(again).getByRole('button', { name: 'Cấp Premium' }))
    await waitFor(() => expect(rpc.grantPremium).toHaveBeenCalledTimes(3))
    const third = rpc.grantPremium.mock.calls.at(2)?.[1] as { requestId: string } | undefined
    expect(third?.requestId).toBeDefined()
    expect(third?.requestId).not.toBe(first)
  })

  it('says why Thu hồi stays off when the reason is over 300 characters (ST-A-USER-PREMIUM-REVOKE-VALIDATION)', async () => {
    rpc.getUserWallet.mockResolvedValue({ ...WALLET, premiumUntil: '2027-01-01T00:00:00Z', isPremium: true })
    renderWithIntl(<UserCoinsSection userId="u1" canAdjustCoins canGrantPremium />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thu hồi Premium' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Thu hồi Premium?' })
    const reason = within(dialog).getByLabelText('Lý do')
    await userEvent.click(reason)
    await userEvent.paste('x'.repeat(301))
    expect(within(dialog).getByRole('button', { name: 'Thu hồi' })).toBeDisabled()
    expect(within(dialog).getByText('Lý do dài tối đa 300 ký tự.')).toBeInTheDocument()
    expect(reason).toHaveAttribute('aria-invalid', 'true')
  })
})
