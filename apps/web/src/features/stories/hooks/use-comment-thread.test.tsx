// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { StoryComment } from '../domain/story-comments'

const listComments = vi.fn()
const addComment = vi.fn()
const editComment = vi.fn()
const toggleCommentLike = vi.fn()
vi.mock('../data/story-comment-rpc', () => ({
  listComments: (...args: unknown[]) => listComments(...args),
  addComment: (...args: unknown[]) => addComment(...args),
  deleteComment: vi.fn(),
  editComment: (...args: unknown[]) => editComment(...args),
  reportComment: vi.fn(),
  toggleCommentLike: (...args: unknown[]) => toggleCommentLike(...args),
}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => ({}) }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => true }))

import { forgetCommentThreads, useCommentThread } from './use-comment-thread'

function comment(id: string, extra: Partial<StoryComment> = {}): StoryComment {
  return {
    id,
    parentId: null,
    paragraphId: 'p1',
    status: 'visible',
    body: id,
    hiddenReason: null,
    isOwn: false,
    isEdited: false,
    isAuthorDeleted: false,
    authorName: 'Minh',
    authorAvatarAssetId: null,
    hasReported: false,
    likeCount: 0,
    isLiked: false,
    createdAt: '2026-12-11T09:00:00Z',
    replies: [],
    ...extra,
  }
}

function never() {
  return new Promise(() => undefined)
}

const TARGET = { storyId: 's1', chapterId: 'c1', paragraphId: 'p1' }

beforeEach(() => {
  listComments.mockReset()
  addComment.mockReset()
  editComment.mockReset()
  toggleCommentLike.mockReset()
  forgetCommentThreads()
})

describe('useCommentThread', () => {
  it('is loading the first time a thread opens', () => {
    listComments.mockReturnValue(never())
    const { result } = renderHook(() => useCommentThread(TARGET, 'u1', () => undefined))
    expect(result.current.status).toBe('loading')
  })

  it('shows the comments it already read when the thread opens again, and reads them again quietly', async () => {
    listComments.mockResolvedValueOnce({ items: [comment('a')], hasMore: false, totalCount: 1 })
    const first = renderHook(() => useCommentThread(TARGET, 'u1', () => undefined))
    await waitFor(() => expect(first.result.current.status).toBe('ready'))
    first.unmount()

    listComments.mockReturnValue(never())
    const again = renderHook(() => useCommentThread(TARGET, 'u1', () => undefined))
    expect(again.result.current.status).toBe('ready')
    expect(again.result.current.comments.map((item) => item.id)).toEqual(['a'])
    expect(again.result.current.totalCount).toBe(1)
    await waitFor(() => expect(listComments).toHaveBeenCalledTimes(2))
  })

  it('does not show one reader the comments read for another', async () => {
    listComments.mockResolvedValueOnce({ items: [comment('a')], hasMore: false, totalCount: 1 })
    const first = renderHook(() => useCommentThread(TARGET, 'u1', () => undefined))
    await waitFor(() => expect(first.result.current.status).toBe('ready'))
    first.unmount()

    listComments.mockReturnValue(never())
    const other = renderHook(() => useCommentThread(TARGET, 'u2', () => undefined))
    expect(other.result.current.status).toBe('loading')
  })

  it('keeps the comments it already read when reading them again fails', async () => {
    listComments.mockResolvedValueOnce({ items: [comment('a')], hasMore: false, totalCount: 1 })
    const first = renderHook(() => useCommentThread(TARGET, 'u1', () => undefined))
    await waitFor(() => expect(first.result.current.status).toBe('ready'))
    first.unmount()

    listComments.mockRejectedValueOnce(new Error('network'))
    const again = renderHook(() => useCommentThread(TARGET, 'u1', () => undefined))
    await waitFor(() => expect(listComments).toHaveBeenCalledTimes(2))
    await Promise.resolve()
    expect(again.result.current.status).toBe('ready')
    expect(again.result.current.comments.map((item) => item.id)).toEqual(['a'])
  })

  it('toggles likes optimistically and rolls back when the server refuses', async () => {
    const first = comment('a', { likeCount: 2, isLiked: false })
    listComments.mockResolvedValueOnce({ items: [first], hasMore: false, totalCount: 1 })
    toggleCommentLike.mockResolvedValueOnce({ likeCount: 3, isLiked: true })
    const { result } = renderHook(() => useCommentThread(TARGET, 'u1', () => undefined))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    await act(async () => {
      expect(await result.current.toggleLike(first)).toBeNull()
    })
    expect(result.current.comments[0]).toMatchObject({ likeCount: 3, isLiked: true })

    toggleCommentLike.mockRejectedValueOnce({ code: '22023' })
    const liked = result.current.comments[0] as StoryComment
    await act(async () => {
      expect(await result.current.toggleLike(liked)).toBe('gone')
    })
    expect(result.current.comments[0]).toMatchObject({ likeCount: 3, isLiked: true })
  })

  it('switches sort mode, paginates with cursor, and posts inline replies under the root', async () => {
    const root = comment('a', { likeCount: 5, replies: [comment('r1', { parentId: 'a' })] })
    listComments.mockResolvedValueOnce({ items: [root], hasMore: true, totalCount: 2 })
    listComments.mockResolvedValueOnce({ items: [comment('b', { likeCount: 1 })], hasMore: false, totalCount: 2 })
    const onChanged = vi.fn()
    const { result } = renderHook(() => useCommentThread({ storyId: 's1', chapterId: null, paragraphId: null }, 'u1', onChanged))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => result.current.setSort('popular'))
    await waitFor(() => expect(listComments).toHaveBeenLastCalledWith(expect.anything(), { storyId: 's1', chapterId: null, paragraphId: null }, null, 'popular'))

    listComments.mockResolvedValueOnce({ items: [comment('c', { likeCount: 0 })], hasMore: false, totalCount: 3 })
    act(() => result.current.loadMore())
    await waitFor(() =>
      expect(listComments).toHaveBeenLastCalledWith(
        expect.anything(),
        { storyId: 's1', chapterId: null, paragraphId: null },
        { before: '2026-12-11T09:00:00Z', beforeLikes: 1, beforeId: 'b' },
        'popular',
      ),
    )

    addComment.mockResolvedValueOnce(comment('r2', { parentId: 'b', body: 'Nice' }))
    await act(async () => {
      expect(await result.current.sendReply(result.current.comments[0] as StoryComment, '  Nice  ')).toBeNull()
    })
    expect(result.current.comments[0]?.replies.map((reply) => reply.id)).toContain('r2')
    expect(onChanged).toHaveBeenCalledTimes(1)
  })
})
