import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ReportedComment } from '../domain/story-moderation'

import { AdminCommentModerationScreen } from './admin-comment-moderation-screen'

const rpc = vi.hoisted(() => ({ listReportedComments: vi.fn(), moderateComment: vi.fn(), banCommenter: vi.fn() }))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
const net = vi.hoisted(() => ({ online: true }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('../data/story-moderation-rpc', () => rpc)
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => net.online }))

const reported = (id: string, extra: Partial<ReportedComment> = {}): ReportedComment => ({
  id, body: `Bình luận ${id}`, status: 'visible', paragraphId: 'p1', createdAt: '2026-12-07T08:00:00Z', storyId: 's1', storyTitle: 'Đêm hội',
  chapterId: 'c1', chapterPosition: 2, chapterTitle: 'Đèn lồng', authorId: 'u1', authorName: 'Lan', authorBannedUntil: null, reportCount: 1,
  reasons: { spam: 1 }, notes: [], lastReportedAt: '2026-12-07T09:00:00Z', ...extra,
})

beforeEach(() => {
  vi.resetAllMocks()
  net.online = true
})

describe('AdminCommentModerationScreen (SCR-A-STORY-COMMENTS)', () => {
  it('hides a comment with its reason and takes it out of the queue; a refusal keeps the dialog (ST-A-STORY-COMMENTS-DECIDED, -ACTION-FAILED)', async () => {
    rpc.listReportedComments.mockResolvedValue([reported('k1'), reported('k2', { authorName: 'Minh', authorId: 'u2' })])
    rpc.moderateComment.mockRejectedValueOnce({ code: '42501' }).mockResolvedValue(undefined)
    const { container } = await renderWithRouter(<AdminCommentModerationScreen />, '/admin/stories/comments')
    await userEvent.click(await screen.findByRole('button', { name: 'Xử lý bình luận của Lan' }))
    assertScreenContracts(container)
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Ẩn bình luận' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Ẩn bình luận' })
    assertScreenContracts(dialog)
    await userEvent.type(within(dialog).getByRole('textbox', { name: /Lý do/ }), 'Tiết lộ kết truyện')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ẩn' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Bạn không có quyền soạn truyện.', type: 'error' })))
    expect(screen.getByRole('alertdialog', { name: 'Ẩn bình luận' })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ẩn' }))
    await waitFor(() => expect(screen.queryByText('Bình luận k1')).not.toBeInTheDocument())
    expect(rpc.moderateComment).toHaveBeenLastCalledWith(client, 'k1', 'hide', 'Tiết lộ kết truyện')
    expect(screen.getByText('Bình luận k2')).toBeInTheDocument()
  })

  it('bans the writer and shows the ban on their comments (ST-A-STORY-COMMENTS-WRITER-BANNED)', async () => {
    rpc.listReportedComments.mockResolvedValue([reported('k1')])
    rpc.banCommenter.mockResolvedValue(undefined)
    await renderWithRouter(<AdminCommentModerationScreen />, '/admin/stories/comments')
    await userEvent.click(await screen.findByRole('button', { name: 'Xử lý bình luận của Lan' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Chặn người viết bình luận' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Chặn Lan bình luận' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Vĩnh viễn' }))
    await userEvent.type(within(dialog).getByRole('textbox', { name: /Lý do/ }), 'Xúc phạm nhiều lần')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Chặn' }))
    expect(await screen.findByText('Bị chặn bình luận vĩnh viễn')).toBeInTheDocument()
    expect(rpc.banCommenter).toHaveBeenCalledWith(client, 'u1', 'infinity', 'Xúc phạm nhiều lần')
  })

  it('shows a failed read as the error block when online (ST-A-STORY-COMMENTS-ERROR)', async () => {
    rpc.listReportedComments.mockRejectedValue(new Error('500'))
    await renderWithRouter(<AdminCommentModerationScreen />, '/admin/stories/comments')
    const failed = await screen.findByRole('alert')
    expect(failed).toHaveAttribute('data-variant', 'destructive')
    expect(failed).toHaveTextContent('Không tải được hàng bình luận bị báo cáo.')
    expect(failed).not.toHaveTextContent('Đang ngoại tuyến')
  })

  it('says a connection is needed, not an error, when the read fails offline; Thử lại reads again (ST-A-STORY-COMMENTS-OFFLINE)', async () => {
    net.online = false
    rpc.listReportedComments.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([reported('k1')])
    await renderWithRouter(<AdminCommentModerationScreen />, '/admin/stories/comments')
    const notice = await screen.findByRole('alert')
    expect(notice).toHaveAttribute('data-variant', 'default')
    expect(notice).toHaveTextContent('Đang ngoại tuyến. Kiểm tra kết nối rồi thử lại.')
    await userEvent.click(within(notice).getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Bình luận k1')).toBeInTheDocument()
  })
})
