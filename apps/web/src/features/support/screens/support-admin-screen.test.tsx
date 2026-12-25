import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AgentEntry, InboxRow } from '../domain/support-admin'
import type { SupportConversation } from '../hooks/use-support-conversation'
import type { SupportInbox } from '../hooks/use-support-inbox'

import { SupportAdminScreen } from './support-admin-screen'

const state = vi.hoisted(() => ({
  online: true,
  live: 'connected' as 'connected' | 'connecting' | 'lost',
  inbox: null as unknown as SupportInbox,
  conversation: null as unknown as SupportConversation,
}))
const rpc = vi.hoisted(() => ({ blockUser: vi.fn(), hideMessage: vi.fn(), listConversations: vi.fn(), setConversationStatus: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => state.online }))
vi.mock('../hooks/use-support-live', () => ({ useSupportLive: () => ({ live: state.live, signal: null }) }))
vi.mock('../hooks/use-support-inbox', () => ({ INBOX_PAGE: 30, useSupportInbox: () => state.inbox }))
vi.mock('../hooks/use-support-conversation', () => ({ useSupportConversation: () => state.conversation }))
vi.mock('../hooks/use-support-user-context', () => ({
  useSupportUserContext: () => ({
    profile: {
      status: 'ready',
      value: {
        id: 'u1',
        email: 'lan@example.com',
        displayName: 'Lan',
        nativeLanguageId: 2,
        learningGoal: null,
        createdAt: '2026-11-01T00:00:00Z',
        lastSignInAt: '2026-12-09T08:00:00Z',
        status: 'active',
        roles: ['learner'],
        isSuperAdmin: false,
        deactivatedAt: null,
        deactivationReason: null,
        deckCount: 3,
        cardCount: 120,
        sessionCount: 14,
        lastStudyAt: '2026-12-09T07:50:00Z',
      },
    },
    logs: {
      status: 'ready',
      value: [
        {
          id: 'log-1',
          receivedAt: '2026-12-09T08:25:00Z',
          level: 'error',
          logger: 'powersync',
          message: 'upload batch timed out',
          appVersion: '2.4.1',
          device: 'iOS · App',
        },
      ],
    },
    reload: vi.fn(),
  }),
}))
vi.mock('../data/support-admin-rpc', () => rpc)

const ROW: InboxRow = { id: 'c1', userId: 'u1', status: 'open', lastMessageAt: '2026-12-09T08:30:00Z', lastMessageBy: 'user', blockedUntil: null, displayName: 'Lan', emailMasked: 'l***@example.com', unreadCount: 2, preview: 'Em không đồng bộ được bộ thẻ' }
const ENTRIES: AgentEntry[] = [
  { kind: 'user', id: 'm1', text: 'Em không đồng bộ được bộ thẻ', hidden: false, hiddenReason: null, at: '2026-12-09T08:29:00Z' },
  { kind: 'system', id: 's1', event: 'received', at: '2026-12-09T08:29:01Z' },
  { kind: 'agent', id: 'm2', text: 'Bạn thử đăng xuất rồi vào lại nhé.', senderName: 'Admin', hidden: false, hiddenReason: null, at: '2026-12-09T08:30:00Z' },
]

beforeEach(() => {
  vi.resetAllMocks()
  state.online = true
  state.live = 'connected'
  state.inbox = { status: 'ready', rows: [ROW, { ...ROW, id: 'c2', userId: 'u2', displayName: null, emailMasked: 'm***@example.com', unreadCount: 0, status: 'closed', blockedUntil: 'infinity' }], hasMore: false, loadMore: vi.fn(), reload: vi.fn() }
  state.conversation = { status: 'ready', entries: ENTRIES, reply: vi.fn().mockResolvedValue(true), replyState: 'idle', reload: vi.fn() }
  rpc.blockUser.mockResolvedValue(undefined)
  rpc.hideMessage.mockResolvedValue(undefined)
  rpc.listConversations.mockResolvedValue([])
  rpc.setConversationStatus.mockResolvedValue(undefined)
})

describe('SupportAdminScreen (SCR-A-SUPPORT-INBOX, SCR-A-SUPPORT-CONVERSATION)', () => {
  it('lists the conversations with unread, closed and blocked marks, and asks to pick one (ST-A-SUPPORT-INBOX-LOADED, -NONE-SELECTED, ACT-A-SUPPORT-INBOX-OPEN)', async () => {
    const { container } = await renderWithRouter(<SupportAdminScreen conversationId={null} newUserId={null} />, '/admin/support')
    const list = await screen.findByRole('list', { name: 'Hỗ trợ' })
    assertScreenContracts(container)
    expect(within(list).getByRole('link', { name: /Lan/ })).toHaveAttribute('href', '/admin/support?c=c1')
    expect(within(list).getByText('2 tin chưa đọc')).toBeInTheDocument()
    expect(within(list).getByText('Bị chặn vĩnh viễn')).toBeInTheDocument()
    expect(screen.getByText('Chọn một cuộc trò chuyện')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Tìm theo tên hoặc e-mail' })).toHaveAttribute('placeholder', 'Tìm kiếm')
    expect(container.querySelector('[data-slot="tabs-list"]')).toHaveAttribute('data-variant', 'line')
  })

  it('reads one conversation and replies (ST-A-SUPPORT-CONVERSATION-LOADED, ACT-A-SUPPORT-CONVERSATION-REPLY)', async () => {
    const { container } = await renderWithRouter(<SupportAdminScreen conversationId="c1" newUserId={null} />, '/admin/support?c=c1')
    const pane = await screen.findByRole('region', { name: 'Lan' })
    assertScreenContracts(container)
    expect(within(pane).getByText('l***@example.com')).toBeInTheDocument()
    expect(within(pane).getByText(/Đã gửi xác nhận cho người dùng/)).toBeInTheDocument()
    await userEvent.type(within(pane).getByLabelText('Trả lời'), 'Đã sửa xong.')
    await userEvent.click(within(pane).getByRole('button', { name: 'Gửi' }))
    expect(state.conversation.reply).toHaveBeenCalledWith('Đã sửa xong.')
    await waitFor(() => expect(within(pane).getByLabelText('Trả lời')).toHaveValue(''))
  })

  it('hides a message only with a reason (ACT-A-SUPPORT-CONVERSATION-HIDE, ST-A-SUPPORT-HIDE-MESSAGE-OPEN)', async () => {
    await renderWithRouter(<SupportAdminScreen conversationId="c1" newUserId={null} />, '/admin/support?c=c1')
    await userEvent.click((await screen.findAllByRole('button', { name: /^Ẩn tin nhắn này:/ }))[0] as HTMLElement)
    const dialog = screen.getByRole('alertdialog', { name: 'Ẩn tin nhắn này?' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByRole('button', { name: 'Ẩn tin nhắn' })).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Lời lẽ xúc phạm')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ẩn tin nhắn' }))
    await waitFor(() => expect(rpc.hideMessage).toHaveBeenCalledWith(client, 'm1', 'Lời lẽ xúc phạm'))
  })

  it('blocks the person for a period with a reason, and closes the conversation (ACT-A-SUPPORT-CONVERSATION-BLOCK, -CLOSE)', async () => {
    await renderWithRouter(<SupportAdminScreen conversationId="c1" newUserId={null} />, '/admin/support?c=c1')
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác với cuộc trò chuyện' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Chặn người dùng gửi tin' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Chặn người dùng gửi tin?' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: '7 ngày' }))
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Spam')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Chặn' }))
    await waitFor(() => expect(rpc.blockUser).toHaveBeenCalledWith(client, 'u1', expect.stringMatching(/^\d{4}-/), 'Spam'))
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác với cuộc trò chuyện' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Đóng cuộc trò chuyện' }))
    await waitFor(() => expect(rpc.setConversationStatus).toHaveBeenCalledWith(client, 'c1', 'closed'))
  })

  it('keeps the list offline with a notice and locks the reply (ST-A-SUPPORT-INBOX-OFFLINE, ST-A-SUPPORT-CONVERSATION-OFFLINE)', async () => {
    state.online = false
    await renderWithRouter(<SupportAdminScreen conversationId="c1" newUserId={null} />, '/admin/support?c=c1')
    expect(await screen.findByText('Cần kết nối để trả lời.')).toBeInTheDocument()
    expect(screen.getByLabelText('Trả lời')).toBeDisabled()
  })

  it('says live updates are paused, and offers a retry when the inbox fails (ST-A-SUPPORT-INBOX-REALTIME-LOST, -ERROR, -EMPTY)', async () => {
    state.live = 'lost'
    state.inbox = { ...state.inbox, status: 'error' }
    const first = await renderWithRouter(<SupportAdminScreen conversationId={null} newUserId={null} />, '/admin/support')
    expect(await screen.findByText('Cập nhật trực tiếp đang tạm dừng. Danh sách tự tải lại mỗi 30 giây.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }))
    expect(state.inbox.reload).toHaveBeenCalled()
    first.unmount()
    state.inbox = { ...state.inbox, status: 'ready', rows: [] }
    await renderWithRouter(<SupportAdminScreen conversationId={null} newUserId={null} />, '/admin/support')
    expect(await screen.findByText('Không có tin nhắn chờ trả lời')).toBeInTheDocument()
  })

  it('starts a first message to a person (ST-A-SUPPORT-CONVERSATION-NEW)', async () => {
    await renderWithRouter(<SupportAdminScreen conversationId={null} newUserId="u9" />, '/admin/support?u=u9')
    expect(await screen.findByText('Nhắn tin cho người dùng')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Trả lời'), 'Chào bạn')
    await userEvent.click(screen.getByRole('button', { name: 'Gửi' }))
    expect(state.conversation.reply).toHaveBeenCalledWith('Chào bạn')
  })

  it('displays the 3-pane user & 24h device logs inspector without nested cards, toggles inspector, and inserts a quick reply template (ADM-103)', async () => {
    await renderWithRouter(<SupportAdminScreen conversationId="c1" newUserId={null} />, '/admin/support?c=c1')
    const aside = await screen.findByRole('complementary', { name: 'Hồ sơ & Nhật ký 24h' })
    expect(within(aside).getByText('lan@example.com')).toBeInTheDocument()
    expect(within(aside).getByText('upload batch timed out')).toBeInTheDocument()
    expect(within(aside).getByText(/powersync · 2\.4\.1/)).toBeInTheDocument()
    expect(within(aside).getByText('120')).toBeInTheDocument()
    expect(aside.querySelector('.bg-card')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Mẫu trả lời nhanh' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Đang kiểm tra' }))
    expect(screen.getByLabelText('Trả lời')).toHaveValue(
      'Cảm ơn bạn đã báo cho MemoX. Đội ngũ kỹ thuật đã ghi nhận và đang kiểm tra chi tiết cho tài khoản của bạn.',
    )
    await userEvent.click(screen.getByLabelText('Trả lời'))
    await userEvent.keyboard('{Control>}{Enter}{/Control}')
    expect(state.conversation.reply).toHaveBeenCalledWith(
      'Cảm ơn bạn đã báo cho MemoX. Đội ngũ kỹ thuật đã ghi nhận và đang kiểm tra chi tiết cho tài khoản của bạn.',
    )

    await userEvent.click(screen.getByRole('button', { name: 'Ẩn Hồ sơ & Nhật ký' }))
    expect(screen.queryByRole('complementary', { name: 'Hồ sơ & Nhật ký 24h' })).not.toBeInTheDocument()
  })

  it('keeps header, reopen action, and user context intact when viewing a closed conversation outside the current open inbox filter', async () => {
    const closedRow: InboxRow = { ...ROW, id: 'c-closed', userId: 'u-closed', displayName: 'Minh', emailMasked: 'm***@example.com', status: 'closed', unreadCount: 0 }
    state.inbox = { ...state.inbox, rows: [ROW] }
    rpc.listConversations.mockResolvedValue([ROW, closedRow])
    await renderWithRouter(<SupportAdminScreen conversationId="c-closed" newUserId={null} />, '/admin/support?c=c-closed')
    const pane = await screen.findByRole('region', { name: 'Minh' })
    expect(within(pane).getByText('m***@example.com')).toBeInTheDocument()
    expect(within(pane).getByRole('button', { name: 'Mở lại cuộc trò chuyện' })).toBeInTheDocument()
    await userEvent.click(within(pane).getByRole('button', { name: 'Mở lại cuộc trò chuyện' }))
    await waitFor(() => expect(rpc.setConversationStatus).toHaveBeenCalledWith(client, 'c-closed', 'open'))
  })

  it('shows closed-tab empty copy when the closed tab has zero conversations', async () => {
    state.inbox = { ...state.inbox, status: 'ready', rows: [] }
    await renderWithRouter(<SupportAdminScreen conversationId={null} newUserId={null} />, '/admin/support')
    await userEvent.click(await screen.findByRole('tab', { name: 'Đã đóng' }))
    expect(await screen.findByText('Chưa có cuộc trò chuyện đã đóng')).toBeInTheDocument()
  })
})
