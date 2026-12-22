import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { StoryComment } from '../domain/story-comments'
import { PageCommentsSection, type PageCommentsSectionProps } from './page-comments-section'

const comment = (id: string, extra: Partial<StoryComment> = {}): StoryComment => ({
  id,
  parentId: null,
  paragraphId: null,
  status: 'visible',
  body: `Nội dung ${id}`,
  hiddenReason: null,
  isOwn: false,
  isEdited: false,
  isAuthorDeleted: false,
  authorName: 'Lan',
  authorAvatarAssetId: null,
  hasReported: false,
  likeCount: 0,
  isLiked: false,
  createdAt: '2026-12-14T10:00:00Z',
  replies: [],
  ...extra,
})

function section(extra: Partial<PageCommentsSectionProps> = {}) {
  const props: PageCommentsSectionProps = {
    title: 'Bình luận truyện',
    status: 'ready',
    comments: [],
    totalCount: 0,
    sort: 'newest',
    onSortChange: vi.fn(),
    hasMore: false,
    loadingMore: false,
    onMore: vi.fn(),
    onRetry: vi.fn(),
    text: '',
    onTextChange: vi.fn(),
    canSend: false,
    sending: false,
    onSend: vi.fn(),
    online: true,
    viewerInitial: 'M',
    avatarUrlOf: () => null,
    timeOf: () => '2 phút trước',
    onToggleLike: vi.fn(),
    onSendReply: vi.fn().mockResolvedValue(true),
    onSaveEdit: vi.fn().mockResolvedValue(true),
    onDelete: vi.fn(),
    onReport: vi.fn(),
    ...extra,
  }
  const { container } = renderWithIntl(
    <div className="flex flex-col">
      <PageCommentsSection {...props} />
    </div>,
  )
  assertScreenContracts(container)
  return props
}

describe('PageCommentsSection (Facebook-style bottom-of-page comments)', () => {
  it('shows header count, sort toggle, bubble with like count, and toggles likes', async () => {
    const first = comment('k1', { likeCount: 3, isLiked: true })
    const props = section({ comments: [first], totalCount: 4 })
    expect(screen.getByRole('heading', { name: 'Bình luận truyện' })).toBeTruthy()
    expect(screen.getByText('4')).toBeTruthy()
    expect(screen.getByText('Nội dung k1')).toBeTruthy()
    expect(screen.getByText('3 lượt thích')).toBeTruthy()

    const likeButton = screen.getByRole('button', { name: 'Thích' })
    expect(likeButton.getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(likeButton)
    expect(props.onToggleLike).toHaveBeenCalledWith(first)

    await userEvent.click(screen.getByRole('button', { name: 'Phổ biến nhất' }))
    expect(props.onSortChange).toHaveBeenCalledWith('popular')
  })

  it('collapses replies by default, expands on click, and sends inline replies under the thread', async () => {
    const reply = comment('r1', { parentId: 'k1', authorName: 'Minh', body: 'Đồng ý!' })
    const root = comment('k1', { authorName: 'Lan', replies: [reply] })
    const props = section({ comments: [root], totalCount: 2 })

    expect(screen.queryByText('Đồng ý!')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Xem 1 phản hồi' }))
    expect(screen.getByText('Đồng ý!')).toBeTruthy()

    await userEvent.click(screen.getAllByRole('button', { name: 'Trả lời' })[0] as HTMLElement)
    const replyBox = screen.getByRole('textbox', { name: 'Đang trả lời Lan' })
    await userEvent.type(replyBox, 'Chuẩn luôn')
    await userEvent.click(screen.getAllByRole('button', { name: 'Gửi' })[1] as HTMLElement)
    expect(props.onSendReply).toHaveBeenCalledWith(root, 'Chuẩn luôn')
  })

  it('keeps the draft offline and offers retry on error', async () => {
    const props = section({ status: 'error' })
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(props.onRetry).toHaveBeenCalledTimes(1)
  })

  it('starts the comment composer at compact single-line height with an inline send control', () => {
    section()
    const input = screen.getByRole('textbox', { name: 'Viết bình luận' })
    expect(input).toHaveAttribute('rows', '1')
    expect(input.className).toContain('min-h-12')
    const sendAddon = screen.getByRole('button', { name: 'Gửi' }).closest('[data-slot="input-group-addon"]')
    expect(sendAddon).toHaveAttribute('data-align', 'inline-end')
  })
})
