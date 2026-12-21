import { describe, expect, it } from 'vitest'

import {
  canReport,
  commentFailureOf,
  nextCursorOf,
  oldestRootTime,
  replyRootOf,
  threadKey,
  withChanged,
  withDeleted,
  withLikeToggled,
  withOlder,
  withPosted,
  withReported,
  type StoryComment,
} from './story-comments'

const comment = (id: string, extra: Partial<StoryComment> = {}): StoryComment => ({
  id, parentId: null, paragraphId: 'p1', status: 'visible', body: id, hiddenReason: null, isOwn: false, isEdited: false, isAuthorDeleted: false,
  authorName: 'Lan', authorAvatarAssetId: null, hasReported: false, likeCount: 0, isLiked: false, createdAt: `2026-12-07T00:00:0${id.length}Z`, replies: [], ...extra,
})

describe('story comments (stories.md §4.4)', () => {
  it('names the reason the server refused (SC001 banned, SC002 rate, SC003 reported) and offline before anything', () => {
    expect(commentFailureOf('SC001', true)).toBe('banned')
    expect(commentFailureOf('SC002', true)).toBe('rateLimited')
    expect(commentFailureOf('SC003', true)).toBe('alreadyReported')
    expect(commentFailureOf('22023', true)).toBe('gone')
    expect(commentFailureOf('XX000', true)).toBe('generic')
    expect(commentFailureOf(null, false)).toBe('offline')
  })

  it('keys a thread by story, chapter, or paragraph', () => {
    expect(threadKey({ storyId: 's1', chapterId: null, paragraphId: null })).toBe('story:s1')
    expect(threadKey({ storyId: 's1', chapterId: 'c1', paragraphId: 'p1' })).toBe('c1:p1')
    expect(threadKey({ storyId: 's1', chapterId: 'c1', paragraphId: null })).toBe('c1:chapter')
  })

  it('answers a reply under its root (STY-32)', () => {
    const roots = [comment('a', { replies: [comment('r', { parentId: 'a' })] }), comment('b')]
    expect(replyRootOf(roots, 'r')?.id).toBe('a')
    expect(replyRootOf(roots, 'b')?.id).toBe('b')
    expect(replyRootOf(roots, 'x')).toBeNull()
  })

  it('puts a new root first and a new reply last under its root', () => {
    const roots = [comment('a', { replies: [comment('r1', { parentId: 'a' })] })]
    expect(withPosted(roots, comment('b')).map((item) => item.id)).toEqual(['b', 'a'])
    expect(withPosted(roots, comment('r2', { parentId: 'a' }))[0]?.replies.map((item) => item.id)).toEqual(['r1', 'r2'])
  })

  it('replaces an edited comment wherever it is', () => {
    const roots = [comment('a', { replies: [comment('r', { parentId: 'a' })] })]
    const { replies: _replies, ...edited } = comment('r', { parentId: 'a', body: 'new', isEdited: true })
    expect(withChanged(roots, edited)[0]?.replies[0]).toMatchObject({ body: 'new', isEdited: true })
  })

  it('leaves a placeholder for a deleted root with replies, and drops the rest (STY-33)', () => {
    const roots = [comment('a', { likeCount: 3, isLiked: true, replies: [comment('r', { parentId: 'a' })] }), comment('b')]
    const afterRoot = withDeleted(roots, 'a')
    expect(afterRoot[0]).toMatchObject({ id: 'a', status: 'deleted', body: null, authorName: null, likeCount: 0, isLiked: false })
    expect(withDeleted(roots, 'b').map((item) => item.id)).toEqual(['a'])
    expect(withDeleted(roots, 'r')[0]?.replies).toEqual([])
  })

  it('toggles likes optimistically and applies server counts on roots and replies', () => {
    const roots = [comment('a', { likeCount: 2, isLiked: false, replies: [comment('r', { parentId: 'a', likeCount: 1, isLiked: true })] })]
    const likedRoot = withLikeToggled(roots, 'a')
    expect(likedRoot[0]).toMatchObject({ likeCount: 3, isLiked: true })
    const unlikedReply = withLikeToggled(likedRoot, 'r')
    expect(unlikedReply[0]?.replies[0]).toMatchObject({ likeCount: 0, isLiked: false })
    expect(withLikeToggled(roots, 'a', { likeCount: 9, isLiked: true })[0]).toMatchObject({ likeCount: 9, isLiked: true })
  })

  it('offers a report only on someone else’s visible comment not yet reported (STY-35)', () => {
    expect(canReport(comment('a'))).toBe(true)
    expect(canReport(comment('a', { isOwn: true }))).toBe(false)
    expect(canReport(comment('a', { status: 'auto_hidden' }))).toBe(false)
    expect(canReport(withReported([comment('a')], 'a')[0] as StoryComment)).toBe(false)
  })

  it('appends an older page without repeating a root and builds the next cursor from the last root', () => {
    const shown = [comment('a', { likeCount: 5 }), comment('bb', { likeCount: 2 })]
    expect(withOlder(shown, [comment('bb'), comment('ccc')]).map((item) => item.id)).toEqual(['a', 'bb', 'ccc'])
    expect(oldestRootTime(shown)).toBe('2026-12-07T00:00:02Z')
    expect(oldestRootTime([])).toBeNull()
    expect(nextCursorOf(shown)).toEqual({ before: '2026-12-07T00:00:02Z', beforeLikes: 2, beforeId: 'bb' })
    expect(nextCursorOf([])).toBeNull()
  })
})
