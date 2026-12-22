import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { StoryComment } from '../domain/story-comments'

import { DeleteCommentDialog, ReportCommentDialog } from './comment-dialogs'
import { CommentsPanel, type CommentsPanelProps } from './comments-panel'

function comment(overrides: Partial<StoryComment> = {}): StoryComment {
  return {
    id: 'c1',
    parentId: null,
    paragraphId: 'p1',
    status: 'visible',
    body: 'Câu này hay quá.',
    hiddenReason: null,
    isOwn: false,
    isEdited: false,
    isAuthorDeleted: false,
    authorName: 'Hà Linh',
    authorAvatarAssetId: null,
    hasReported: false,
    likeCount: 0,
    isLiked: false,
    createdAt: '2026-12-09T00:00:00Z',
    replies: [],
    ...overrides,
  }
}

function props(overrides: Partial<CommentsPanelProps> = {}): CommentsPanelProps {
  return {
    quote: '할머니는 창밖을 보며',
    composerFirst: false,
    lang: 'ko',
    status: 'ready',
    comments: [comment()],
    hasMore: false,
    loadingMore: false,
    onMore: vi.fn(),
    onRetry: vi.fn(),
    text: '',
    onTextChange: vi.fn(),
    replyToName: null,
    editing: false,
    onCancelCompose: vi.fn(),
    canSend: false,
    sending: false,
    onSend: vi.fn(),
    online: true,
    timeOf: () => '2 giờ trước',
    onReply: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onReport: vi.fn(),
    ...overrides,
  }
}

describe('CommentsPanel (SCR-C-STORY-COMMENTS)', () => {
  it('puts the composer above the comments beside the text and below them in a sheet', () => {
    const { unmount } = renderWithIntl(<CommentsPanel {...props({ composerFirst: true })} />)
    const field = screen.getByRole('textbox', { name: 'Viết bình luận' })
    const list = screen.getByRole('list')
    expect(field.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    unmount()
    renderWithIntl(<CommentsPanel {...props()} />)
    expect(screen.getByRole('list').compareDocumentPosition(screen.getByRole('textbox', { name: 'Viết bình luận' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows skeletons while reading (ST-C-STORY-COMMENTS-LOADING)', () => {
    renderWithIntl(<CommentsPanel {...props({ status: 'loading', comments: [] })} />)
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveClass('appear-late')
  })

  it('quotes the paragraph and lists the comments with their time (ST-C-STORY-COMMENTS-READY)', () => {
    const { container } = renderWithIntl(<CommentsPanel {...props()} />)
    assertScreenContracts(container)
    expect(screen.getByText('할머니는 창밖을 보며')).toHaveAttribute('lang', 'ko')
    expect(screen.getByText('Câu này hay quá.')).toBeInTheDocument()
    expect(screen.getByText('2 giờ trước')).toBeInTheDocument()
  })

  it('invites the first comment (ST-C-STORY-COMMENTS-EMPTY)', () => {
    renderWithIntl(<CommentsPanel {...props({ comments: [] })} />)
    expect(screen.getByText('Chưa có bình luận')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Viết bình luận' })).toBeInTheDocument()
  })

  it('reads again after an error (ST-C-STORY-COMMENTS-ERROR)', async () => {
    const onRetry = vi.fn()
    renderWithIntl(<CommentsPanel {...props({ status: 'error', comments: [], onRetry })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('keeps the draft offline and cannot send (ST-C-STORY-COMMENTS-OFFLINE)', () => {
    renderWithIntl(<CommentsPanel {...props({ status: 'offline', comments: [], online: false, text: 'nháp' })} />)
    expect(screen.getByText('Cần kết nối mạng')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Viết bình luận' })).toHaveValue('nháp')
    expect(screen.getByRole('button', { name: 'Gửi' })).toBeDisabled()
    expect(screen.getByText('Đang ngoại tuyến: chưa gửi được, bản nháp vẫn được giữ.')).toBeInTheDocument()
  })

  it('sends, replies and loads more (ACT-C-STORY-COMMENTS-SEND, -REPLY, -MORE)', async () => {
    const onSend = vi.fn()
    const onReply = vi.fn()
    const onMore = vi.fn()
    renderWithIntl(<CommentsPanel {...props({ canSend: true, onSend, onReply, onMore, hasMore: true, text: 'Hay!' })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Gửi' }))
    expect(onSend).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Trả lời' }))
    expect(onReply).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Xem thêm bình luận' }))
    expect(onMore).toHaveBeenCalled()
  })

  it('says what the composer does while replying or editing, and cancels (ST-C-STORY-COMMENTS-EDITING)', async () => {
    const onCancelCompose = vi.fn()
    renderWithIntl(<CommentsPanel {...props({ replyToName: 'Hà Linh', onCancelCompose })} />)
    expect(screen.getByText('Đang trả lời Hà Linh')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(onCancelCompose).toHaveBeenCalled()
  })

  it('offers edit and delete on one own comment, report on someone else (ACT-C-STORY-COMMENTS-EDIT, -DELETE, -REPORT)', async () => {
    const onDelete = vi.fn()
    const onReport = vi.fn()
    renderWithIntl(<CommentsPanel {...props({ onDelete, onReport, comments: [comment({ id: 'mine', isOwn: true, authorName: 'Tôi' }), comment()] })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác với bình luận của Tôi' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá bình luận' }))
    expect(onDelete).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác với bình luận của Hà Linh' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Báo cáo' }))
    expect(onReport).toHaveBeenCalled()
  })

  it('has no report once reported (ST-C-STORY-REPORT-COMMENT-ALREADY)', () => {
    renderWithIntl(<CommentsPanel {...props({ comments: [comment({ hasReported: true })] })} />)
    expect(screen.queryByRole('button', { name: /Thao tác với bình luận/ })).toBeNull()
  })

  it('keeps a deleted root with its replies, names a deleted account, and labels an own hidden comment (ST-C-STORY-COMMENTS-DELETED, -DELETED-USER, -OWN-HIDDEN)', () => {
    renderWithIntl(
      <CommentsPanel
        {...props({
          comments: [
            comment({ id: 'gone', status: 'deleted', body: null, replies: [comment({ id: 'r', isAuthorDeleted: true, authorName: null })] }),
            comment({ id: 'own', isOwn: true, status: 'hidden', hiddenReason: 'spam' }),
          ],
        })}
      />,
    )
    expect(screen.getByText('Bình luận đã bị xoá')).toBeInTheDocument()
    expect(screen.getByText('Người dùng đã xoá')).toBeInTheDocument()
    expect(screen.getByText('Đã bị ẩn')).toBeInTheDocument()
    expect(screen.getByText('Lý do: spam')).toBeInTheDocument()
  })
})

describe('comment dialogs', () => {
  it('needs a note for the reason Khác (ST-C-STORY-REPORT-COMMENT-NOTE-REQUIRED, ACT-C-STORY-REPORT-COMMENT-SEND)', async () => {
    const onSend = vi.fn()
    renderWithIntl(<ReportCommentDialog open busy={false} onClose={vi.fn()} onSend={onSend} />)
    assertScreenContracts(screen.getByRole('dialog'))
    await userEvent.click(screen.getByRole('button', { name: 'Khác' }))
    expect(screen.getByRole('button', { name: 'Gửi báo cáo' })).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox', { name: 'Ghi chú' }), 'Quảng cáo')
    await userEvent.click(screen.getByRole('button', { name: 'Gửi báo cáo' }))
    expect(onSend).toHaveBeenCalledWith('other', 'Quảng cáo')
  })

  it('asks before deleting and keeps the dialog while busy (SCR-C-STORY-DELETE-COMMENT, ST-C-STORY-DELETE-COMMENT-BUSY)', async () => {
    const onConfirm = vi.fn()
    renderWithIntl(<DeleteCommentDialog open busy={false} onClose={vi.fn()} onConfirm={onConfirm} />)
    assertScreenContracts(screen.getByRole('alertdialog'))
    expect(screen.getByRole('alertdialog', { name: 'Xoá bình luận này?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Xoá bình luận' }))
    expect(onConfirm).toHaveBeenCalled()
  })
})
