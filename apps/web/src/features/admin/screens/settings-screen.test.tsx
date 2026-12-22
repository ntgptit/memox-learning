import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AppSetting } from '../data/settings-admin'
import type { SettingsState } from '../hooks/use-settings'

import { SettingsScreen } from './settings-screen'

const state = vi.hoisted(() => ({ settings: { status: 'loading' } as SettingsState, reload: vi.fn(), online: true }))
const rpc = vi.hoisted(() => ({ setSetting: vi.fn(), setSettingDetails: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => state.online }))
vi.mock('../hooks/use-settings', () => ({ useSettings: () => ({ state: state.settings, reload: state.reload }) }))
vi.mock('../data/settings-admin', () => rpc)

const setting = (key: string, change: Partial<AppSetting>): AppSetting => ({ key, type: 'number', value: 20, defaultValue: 20, description: `Mô tả ${key}`, isPublic: true, updatedAt: '2026-12-01T00:00:00Z', ...change })
const SETTINGS = [
  setting('support.chat_enabled', { type: 'boolean', value: true, defaultValue: false }),
  setting('study.new_cards_per_day', { type: 'number', value: 20 }),
  setting('mail.sender_name', { type: 'string', value: 'MemoX', defaultValue: 'MemoX', isPublic: false }),
]

beforeEach(() => {
  vi.resetAllMocks()
  state.settings = { status: 'ready', settings: SETTINGS }
  state.online = true
  rpc.setSetting.mockResolvedValue(undefined)
  rpc.setSettingDetails.mockResolvedValue(undefined)
})

describe('SettingsScreen (SCR-A-SETTINGS)', () => {
  it('groups the settings the app reads apart from the internal ones (ST-A-SETTINGS-LOADED)', () => {
    const { container } = renderWithIntl(<SettingsScreen />)
    assertScreenContracts(container)
    const app = screen.getByRole('region', { name: 'Ứng dụng đọc được' })
    expect(within(app).getByRole('switch', { name: 'support.chat_enabled' })).toBeChecked()
    expect(within(app).getByRole('textbox', { name: 'study.new_cards_per_day' })).toHaveValue('20')
    expect(within(screen.getByRole('region', { name: 'Nội bộ' })).getByRole('textbox', { name: 'mail.sender_name' })).toHaveValue('MemoX')
  })

  it('saves a flag as soon as it moves (ACT-A-SETTINGS-EDIT, -SAVE, ST-A-SETTINGS-SUCCESS)', async () => {
    renderWithIntl(<SettingsScreen />)
    await userEvent.click(screen.getByRole('switch', { name: 'support.chat_enabled' }))
    await waitFor(() => expect(rpc.setSetting).toHaveBeenCalledWith(client, 'support.chat_enabled', false))
    expect(state.reload).toHaveBeenCalled()
  })

  it('refuses a number that is not one and saves a good one; Lưu waits until it changed (ST-A-SETTINGS-VALIDATION)', async () => {
    renderWithIntl(<SettingsScreen />)
    const field = screen.getByRole('textbox', { name: 'study.new_cards_per_day' })
    const row = field.closest('form') as HTMLElement
    expect(within(row).getByRole('button', { name: 'Lưu' })).toBeDisabled()
    await userEvent.clear(field)
    await userEvent.type(field, 'hai mươi')
    await userEvent.click(within(row).getByRole('button', { name: 'Lưu' }))
    expect(within(row).getByText('Giá trị không hợp lệ')).toBeInTheDocument()
    expect(rpc.setSetting).not.toHaveBeenCalled()
    await userEvent.clear(field)
    await userEvent.type(field, '30')
    await userEvent.click(within(row).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.setSetting).toHaveBeenCalledWith(client, 'study.new_cards_per_day', 30))
  })

  it('says a refused save and keeps what was typed (ST-A-SETTINGS-SAVE-FAILED)', async () => {
    rpc.setSetting.mockRejectedValue(new Error('denied'))
    renderWithIntl(<SettingsScreen />)
    const field = screen.getByRole('textbox', { name: 'mail.sender_name' })
    await userEvent.clear(field)
    await userEvent.type(field, 'MemoX Team')
    await userEvent.click(within(field.closest('form') as HTMLElement).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.setSetting).toHaveBeenCalled())
    expect(field).toHaveValue('MemoX Team')
    expect(state.reload).not.toHaveBeenCalled()
  })

  it('finds a setting by key or description, and says when none matches', async () => {
    renderWithIntl(<SettingsScreen />)
    await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm theo khoá hoặc mô tả' }), 'mail{Enter}')
    expect(screen.queryByRole('region', { name: 'Ứng dụng đọc được' })).toBeNull()
    expect(screen.getByRole('textbox', { name: 'mail.sender_name' })).toBeInTheDocument()
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Tìm theo khoá hoặc mô tả' }))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm theo khoá hoặc mô tả' }), 'xyz{Enter}')
    expect(screen.getByText('Không có cấu hình nào khớp.')).toBeInTheDocument()
  })

  it('reports a failed read, offline too, with a retry (ST-A-SETTINGS-ERROR, -OFFLINE, -LOADING)', async () => {
    state.settings = { status: 'error' }
    state.online = false
    const { unmount } = renderWithIntl(<SettingsScreen />)
    expect(screen.getByText('Đang ngoại tuyến. Kiểm tra kết nối rồi thử lại.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(state.reload).toHaveBeenCalled()
    unmount()
    state.settings = { status: 'loading' }
    renderWithIntl(<SettingsScreen />)
    expect(screen.getByRole('status', { name: 'Đang tải…' })).toBeInTheDocument()
  })

  it('edits the description and the default of a setting, never its value (ACT-A-SETTINGS-DETAILS-EDIT, -DETAILS-SAVE)', async () => {
    const user = userEvent.setup()
    renderWithIntl(<SettingsScreen />)
    await user.click(screen.getByRole('button', { name: 'Sửa mô tả study.new_cards_per_day' }))
    const dialog = await screen.findByRole('dialog')
    assertScreenContracts(dialog)
    await user.clear(within(dialog).getByRole('textbox', { name: 'Mô tả' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Mô tả' }), 'Thẻ mới mỗi ngày')
    await user.clear(within(dialog).getByRole('textbox', { name: 'Giá trị mặc định' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Giá trị mặc định' }), '25')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.setSettingDetails).toHaveBeenCalledWith(client, 'study.new_cards_per_day', { description: 'Thẻ mới mỗi ngày', defaultValue: 25 }))
    expect(rpc.setSetting).not.toHaveBeenCalled()
    expect(state.reload).toHaveBeenCalled()
  })

  it('refuses a default of the wrong type and sends nothing', async () => {
    const user = userEvent.setup()
    renderWithIntl(<SettingsScreen />)
    await user.click(screen.getByRole('button', { name: 'Sửa mô tả study.new_cards_per_day' }))
    const dialog = await screen.findByRole('dialog')
    await user.clear(within(dialog).getByRole('textbox', { name: 'Giá trị mặc định' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Giá trị mặc định' }), 'hai mươi')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(within(dialog).getByText('Giá trị không hợp lệ')).toBeInTheDocument()
    expect(rpc.setSettingDetails).not.toHaveBeenCalled()
  })
})
