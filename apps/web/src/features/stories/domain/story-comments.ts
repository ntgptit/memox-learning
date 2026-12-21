export const COMMENT_MAX_LENGTH = 1000
export const REPORT_NOTE_MAX_LENGTH = 500

export type CommentStatus = 'visible' | 'auto_hidden' | 'hidden' | 'deleted'
export type CommentSort = 'newest' | 'popular'
export type ReportReason = 'spam' | 'abuse' | 'spoiler' | 'other'
export const REPORT_REASONS: readonly ReportReason[] = ['spam', 'abuse', 'spoiler', 'other']
export const REPORT_REASON_MESSAGES = {
  spam: 'story.comments.reason.spam',
  abuse: 'story.comments.reason.abuse',
  spoiler: 'story.comments.reason.spoiler',
  other: 'story.comments.reason.other',
} as const satisfies Record<ReportReason, string>

export interface StoryComment {
  id: string
  parentId: string | null
  paragraphId: string | null
  status: CommentStatus
  body: string | null
  hiddenReason: string | null
  isOwn: boolean
  isEdited: boolean
  isAuthorDeleted: boolean
  authorName: string | null
  authorAvatarAssetId: string | null
  hasReported: boolean
  likeCount: number
  isLiked: boolean
  createdAt: string
  replies: StoryComment[]
}

export interface CommentPage {
  items: StoryComment[]
  hasMore: boolean
  totalCount: number
}

export interface CommentCursor {
  before: string
  beforeLikes: number
  beforeId: string
}

export interface CommentTarget {
  storyId: string
  chapterId: string | null
  paragraphId: string | null
}

export type CommentFailure = 'banned' | 'rateLimited' | 'alreadyReported' | 'gone' | 'offline' | 'generic'

const FAILURES: Readonly<Record<string, CommentFailure>> = {
  SC001: 'banned',
  SC002: 'rateLimited',
  SC003: 'alreadyReported',
  '22023': 'gone',
}

export function commentFailureOf(code: string | null, online: boolean): CommentFailure {
  if (!online) return 'offline'
  if (code === null) return 'generic'
  return FAILURES[code] ?? 'generic'
}

export function threadKey(target: CommentTarget): string {
  if (target.chapterId === null) return `story:${target.storyId}`
  return `${target.chapterId}:${target.paragraphId ?? 'chapter'}`
}

export function isActionable(comment: StoryComment): boolean {
  return comment.status !== 'deleted'
}

export function canReport(comment: StoryComment): boolean {
  return !comment.isOwn && comment.status === 'visible' && !comment.hasReported
}

export function replyRootOf(comments: readonly StoryComment[], commentId: string): StoryComment | null {
  for (const root of comments) {
    if (root.id === commentId) return root
    if (root.replies.some((reply) => reply.id === commentId)) return root
  }
  return null
}

export function withPosted(comments: readonly StoryComment[], posted: StoryComment): StoryComment[] {
  if (posted.parentId === null) return [posted, ...comments.filter((item) => item.id !== posted.id)]
  return comments.map((root) =>
    root.id === posted.parentId ? { ...root, replies: [...root.replies.filter((item) => item.id !== posted.id), posted] } : root,
  )
}

export function withChanged(comments: readonly StoryComment[], changed: Omit<StoryComment, 'replies'>): StoryComment[] {
  return comments.map((root) => {
    if (root.id === changed.id) return { ...changed, replies: root.replies }
    if (!root.replies.some((reply) => reply.id === changed.id)) return root
    return { ...root, replies: root.replies.map((reply) => (reply.id === changed.id ? { ...changed, replies: [] } : reply)) }
  })
}

export function withDeleted(comments: readonly StoryComment[], commentId: string): StoryComment[] {
  const result: StoryComment[] = []
  for (const root of comments) {
    if (root.id !== commentId) {
      result.push({ ...root, replies: root.replies.filter((reply) => reply.id !== commentId) })
      continue
    }
    if (root.replies.length === 0) continue
    result.push({ ...root, status: 'deleted', body: null, authorName: null, authorAvatarAssetId: null, likeCount: 0, isLiked: false })
  }
  return result
}

export function withReported(comments: readonly StoryComment[], commentId: string): StoryComment[] {
  const mark = (comment: StoryComment): StoryComment => (comment.id === commentId ? { ...comment, hasReported: true } : comment)
  return comments.map((root) => ({ ...mark(root), replies: root.replies.map(mark) }))
}

export function withLikeToggled(
  comments: readonly StoryComment[],
  commentId: string,
  next?: { likeCount: number; isLiked: boolean },
): StoryComment[] {
  const toggle = (comment: StoryComment): StoryComment => {
    if (comment.id !== commentId) return comment
    if (next !== undefined) return { ...comment, likeCount: next.likeCount, isLiked: next.isLiked }
    const isLiked = !comment.isLiked
    const likeCount = Math.max(0, comment.likeCount + (isLiked ? 1 : -1))
    return { ...comment, likeCount, isLiked }
  }
  return comments.map((root) => ({ ...toggle(root), replies: root.replies.map(toggle) }))
}

export function withOlder(comments: readonly StoryComment[], page: readonly StoryComment[]): StoryComment[] {
  const shown = new Set(comments.map((item) => item.id))
  return [...comments, ...page.filter((item) => !shown.has(item.id))]
}

export function oldestRootTime(comments: readonly StoryComment[]): string | null {
  return comments.at(-1)?.createdAt ?? null
}

export function nextCursorOf(comments: readonly StoryComment[]): CommentCursor | null {
  const last = comments.at(-1)
  if (last === undefined) return null
  return { before: last.createdAt, beforeLikes: last.likeCount, beforeId: last.id }
}
