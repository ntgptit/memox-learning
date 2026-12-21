import { act, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../../tests/render'

import { StoryComments } from './story-comments'
import { forgetCommentThreads } from '../hooks/use-comment-thread'
import { type StoryComment } from '../domain/story-comments'
import { ReportCommentDialog, DeleteCommentDialog } from '../ui/comment-dialogs'
import { CommentsPanel } from '../ui/comments-panel'

vi.mock('../ui/comments-panel', () => ({ CommentsPanel: vi.fn(() => null) }))
vi.mock('@/features/auth', () => ({ useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'u' } } } }) }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => online }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => ({ add: toast }) }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
const { list, add, edit, remove, flag } = vi.hoisted(() => ({ list: vi.fn(), add: vi.fn(), edit: vi.fn(), remove: vi.fn(), flag: vi.fn() }))
vi.mock('../data/story-comment-rpc', () => ({ listComments: list, addComment: add, editComment: edit, deleteComment: remove, reportComment: flag, toggleCommentLike: vi.fn() }))
vi.mock('../ui/comment-dialogs', () => ({ ReportCommentDialog: vi.fn(() => null), DeleteCommentDialog: vi.fn(() => null) }))

const panel = () => vi.mocked(CommentsPanel).mock.calls.at(-1)![0]

const report = () => vi.mocked(ReportCommentDialog).mock.calls.at(-1)![0]
const deletion = () => vi.mocked(DeleteCommentDialog).mock.calls.at(-1)![0]
const toast = vi.fn()
const changed = vi.fn()
let online = true
let client: object | null = {}
const root: StoryComment = {
  id: 'root', body: 'Hello', createdAt: '2026-01-01T00:00:00Z', authorName: 'An', parentId: null, paragraphId: null, status: 'visible',
  isEdited: false, hasReported: false, isAuthorDeleted: false, isOwn: false, authorAvatarAssetId: null, hiddenReason: null, likeCount: 0, isLiked: false, replies: [],
}
const show = () => <StoryComments storyId="s" chapterId="c" paragraphId={null} quote={null} composerFirst lang="ko" onChanged={changed} />
const run = async (action: () => void) => act(async () => { action() })

it('recovers from offline and failed reads, pages older roots, and retains cached comments when refresh fails', async () => {
  forgetCommentThreads()
  online = false
  const { rerender, unmount } = renderWithIntl(show())
  expect(panel().status).toBe('offline')
  panel().onMore()
  expect(list).not.toHaveBeenCalled()
  online = true
  client = null
  rerender(show())
  await waitFor(() => expect(panel().status).toBe('error'))
  client = {}
  list.mockResolvedValueOnce({ items: [root], hasMore: true, totalCount: 2 }).mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ items: [{ ...root, id: 'old', createdAt: '2025-01-01T00:00:00Z' }], hasMore: false, totalCount: 2 })
  await run(panel().onRetry)
  expect(panel().timeOf(root)).toBeTruthy()
  await run(panel().onMore)
  expect(panel().loadingMore).toBe(false)
  await run(panel().onMore)
  expect(panel().comments).toHaveLength(2)
  expect(list).toHaveBeenLastCalledWith(client, expect.anything(), { before: root.createdAt, beforeLikes: 0, beforeId: root.id }, 'newest')
  unmount()
  list.mockRejectedValueOnce('unavailable')
  await act(async () => { renderWithIntl(show()) })
  expect(panel().status).toBe('ready')
  expect(panel().comments).toHaveLength(2)
})

it('retains a failed reply draft, edits it after posting and confirms reports and deletions', async () => {
  forgetCommentThreads()
  online = true
  list.mockResolvedValue({ items: [root], hasMore: false, totalCount: 1 })
  renderWithIntl(show())
  await waitFor(() => expect(panel().status).toBe('ready'))
  await run(panel().onSend)
  expect(add).not.toHaveBeenCalled()
  for (const comment of [{ ...root, isAuthorDeleted: true }, { ...root, authorName: null }, root]) {
    act(() => panel().onReply(comment))
    expect(panel().replyToName).toBeTruthy()
    act(panel().onCancelCompose)
  }
  const reply = { ...root, id: 'reply', parentId: root.id, body: 'Hi', isOwn: true }
  act(() => panel().onReply(root))
  act(() => panel().onTextChange(' Hi '))
  add.mockRejectedValueOnce(new Error()).mockResolvedValueOnce(reply)
  await run(panel().onSend)
  expect(panel().text).toBe(' Hi ')
  await run(panel().onSend)
  expect(add).toHaveBeenLastCalledWith(client, expect.objectContaining({ body: 'Hi', parentId: 'root' }))
  expect(panel().text).toBe('')
  act(() => panel().onEdit(reply))
  expect(panel().editing).toBe(true)
  act(() => panel().onTextChange('Revised'))
  edit.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ ...reply, body: 'Revised' })
  await run(panel().onSend)
  expect(panel().editing).toBe(true)
  await run(panel().onSend)
  expect(panel().comments[0]?.replies[0]?.body).toBe('Revised')
  report().onSend('spam', null)
  deletion().onConfirm()
  expect(flag).not.toHaveBeenCalled()
  flag.mockRejectedValueOnce({ code: 'SC003' }).mockResolvedValueOnce(undefined)
  act(() => panel().onReport(root))
  await run(() => report().onSend('spam', null))
  expect(panel().comments[0]?.hasReported).toBe(true)
  expect(report().open).toBe(false)
  act(() => panel().onReport({ ...root, id: 'other' }))
  await run(() => report().onSend('other', 'note'))
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'success' }))
  remove.mockRejectedValueOnce(new Error()).mockResolvedValueOnce(undefined)
  act(() => panel().onDelete(reply))
  await run(deletion().onConfirm)
  expect(deletion().open).toBe(true)
  await run(deletion().onConfirm)
  expect(deletion().open).toBe(false)
  expect(changed).toHaveBeenCalledTimes(2)
})
