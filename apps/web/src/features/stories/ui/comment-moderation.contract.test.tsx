import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { renderWithRouter } from '../../../../tests/router'

import type { ReportedComment } from '../domain/story-moderation'
import { CommentModerationView, type CommentModerationViewProps } from './comment-moderation-view'
import { BanCommenterDialog, HideCommentDialog } from './moderation-dialogs'

const reported = (id: string, extra: Partial<ReportedComment> = {}): ReportedComment => ({
  id, body: `Bình luận ${id}`, status: 'visible', paragraphId: 'p1', createdAt: '2026-12-07T08:00:00Z', storyId: 's1', storyTitle: 'Đêm hội',
  chapterId: 'c1', chapterPosition: 2, chapterTitle: 'Đèn lồng', authorId: 'u1', authorName: 'Lan', authorBannedUntil: null, reportCount: 1,
  reasons: { spam: 1 }, notes: [], lastReportedAt: '2026-12-07T09:00:00Z', ...extra,
})

async function view(extra: Partial<CommentModerationViewProps> = {}) {
  const props: CommentModerationViewProps = {
    status: 'ready', items: [], busy: false, onReload: vi.fn(),
    onKeep: vi.fn(), onHide: vi.fn(), onDelete: vi.fn(), onBan: vi.fn(), onUnban: vi.fn(), ...extra,
  }
  await renderWithRouter(<CommentModerationView {...props} />)
  return props
}

describe('the comment moderation queue (SCR-A-STORY-COMMENTS, stories.md STY-36, STY-37)', () => {
  it('shows each reported comment with where it was written, its reports by reason, the notes and the writer\'s ban', async () => {
    await view({
      items: [
        reported('k1', { status: 'auto_hidden', reportCount: 3, reasons: { abuse: 2, other: 1 }, notes: ['chửi bậy'], authorBannedUntil: 'forever' }),
        reported('k2', { authorId: null, authorName: null }),
      ],
    })
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Bình luận k1')).toBeTruthy()
    expect(screen.getByText('Đang tự ẩn')).toBeTruthy()
    expect(screen.getByText('3 báo cáo')).toBeTruthy()
    expect(screen.getByText('Lý do: Xúc phạm (2), Khác (1)')).toBeTruthy()
    expect(screen.getByText('Ghi chú: chửi bậy')).toBeTruthy()
    expect(screen.getByText('Bị chặn bình luận vĩnh viễn')).toBeTruthy()
    expect(screen.getAllByText('Truyện "Đêm hội" · Chương 2: Đèn lồng')).toHaveLength(2)
    expect(screen.getAllByRole('link', { name: 'Mở chương' })[0]?.getAttribute('href')).toBe('/stories/s1/chapters/c1')
    expect(screen.getByText('Người dùng đã xoá')).toBeTruthy()
  })

  it('labels and links a reported story-level comment to the story page', async () => {
    await view({ items: [reported('k_story', { chapterId: null, chapterPosition: null, chapterTitle: null, paragraphId: null })] })
    expect(screen.getByText('Truyện "Đêm hội" · Bình luận chung')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Mở truyện' }).getAttribute('href')).toBe('/stories/s1')
  })

  it('offers keep, hide, delete and ban; a banned writer gets "lift the ban" instead; a deleted account cannot be banned', async () => {
    const props = await view({ items: [reported('k1'), reported('k2', { authorId: 'u2', authorName: 'Minh', authorBannedUntil: '2026-12-14T08:00:00Z' }), reported('k3', { authorId: null })] })
    await userEvent.click(screen.getByRole('button', { name: 'Xử lý bình luận của Lan' }))
    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual(['Giữ lại', 'Ẩn bình luận', 'Xoá bình luận', 'Chặn người viết bình luận'])
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Giữ lại' }))
    expect(props.onKeep).toHaveBeenCalledWith(expect.objectContaining({ id: 'k1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Xử lý bình luận của Minh' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Bỏ chặn người viết' }))
    expect(props.onUnban).toHaveBeenCalledWith(expect.objectContaining({ id: 'k2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Xử lý bình luận của Người dùng đã xoá' }))
    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual(['Giữ lại', 'Ẩn bình luận', 'Xoá bình luận'])
  })

  it('says when nothing waits', async () => {
    await view()
    expect(screen.getByText('Không có bình luận nào chờ xem xét')).toBeTruthy()
  })

  it('offers a retry when the queue fails to load', async () => {
    const props = await view({ status: 'error' })
    expect(screen.getByText('Không tải được hàng bình luận bị báo cáo.')).toBeTruthy()
    await userEvent.click(screen.getAllByRole('button', { name: /thử lại/i })[0] as HTMLElement)
    expect(props.onReload).toHaveBeenCalled()
  })

  it('surfaces direct 1-click moderation actions and moves real DOM focus with J/K keys while ignoring open overlays (ADM-104)', async () => {
    const props = await view({ items: [reported('k1'), reported('k2', { authorName: 'Minh', authorId: 'u2' })] })
    const rows = screen.getAllByRole('listitem')
    fireEvent.keyDown(window, { key: 'j' })
    expect(rows[0]).toHaveAttribute('data-focused', '')
    expect(rows[0]).toHaveFocus()
    fireEvent.keyDown(window, { key: 'j' })
    expect(rows[1]).toHaveAttribute('data-focused', '')
    expect(rows[1]).toHaveFocus()
    fireEvent.keyDown(window, { key: 'k' })
    expect(rows[0]).toHaveAttribute('data-focused', '')
    expect(rows[0]).toHaveFocus()

    await userEvent.click(screen.getByRole('button', { name: 'Xử lý bình luận của Lan' }))
    await screen.findByRole('menu')
    fireEvent.keyDown(window, { key: 'j' })
    expect(rows[0]).toHaveAttribute('data-focused', '')
    expect(rows[1]).not.toHaveAttribute('data-focused', '')
    fireEvent.keyDown(window, { key: 'Escape' })

    await userEvent.click(screen.getAllByRole('button', { name: 'Giữ' })[0] as HTMLElement)
    expect(props.onKeep).toHaveBeenCalledWith(expect.objectContaining({ id: 'k1' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Ẩn' })[0] as HTMLElement)
    expect(props.onHide).toHaveBeenCalledWith(expect.objectContaining({ id: 'k1' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Xoá' })[0] as HTMLElement)
    expect(props.onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 'k1' }))
  })
})

describe('the moderation dialogs (STY-37)', () => {
  it('hides only with a reason, trimmed', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    renderWithIntl(<HideCommentDialog onSubmit={onSubmit} onClose={vi.fn()} />)
    const confirm = screen.getByRole('button', { name: 'Ẩn' })
    expect(confirm.hasAttribute('disabled') || confirm.getAttribute('aria-disabled') === 'true').toBe(true)
    await userEvent.type(screen.getByRole('textbox', { name: /Lý do/ }), '  Tiết lộ kết truyện  ')
    await userEvent.click(screen.getByRole('button', { name: 'Ẩn' }))
    expect(onSubmit).toHaveBeenCalledWith('Tiết lộ kết truyện')
  })

  it('bans for the chosen period with a reason (7 days by default)', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    renderWithIntl(<BanCommenterDialog name="Lan" onSubmit={onSubmit} onClose={vi.fn()} />)
    expect(screen.getByText('Chặn Lan bình luận')).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'Vĩnh viễn' }))
    await userEvent.type(screen.getByRole('textbox', { name: /Lý do/ }), 'Xúc phạm nhiều lần')
    await userEvent.click(screen.getByRole('button', { name: 'Chặn' }))
    expect(onSubmit).toHaveBeenCalledWith('forever', 'Xúc phạm nhiều lần')
  })
})
