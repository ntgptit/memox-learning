import { describe, expect, it } from 'vitest'

import { banUntil, isModerationReasonValid, reasonsByCount, withAuthorBan, withoutComment, writerName, type ReportedComment } from './story-moderation'

const item = (id: string, authorId: string | null): ReportedComment => ({
  id, body: 'x', status: 'visible', paragraphId: null, createdAt: 't', storyId: 's', storyTitle: 'S', chapterId: 'c', chapterPosition: 1,
  chapterTitle: 'C', authorId, authorName: null, authorBannedUntil: null, reportCount: 1, reasons: {}, notes: [], lastReportedAt: 't',
})

describe('comment moderation (stories.md STY-36, STY-37)', () => {
  it('needs a reason of 1 to 500 characters once trimmed', () => {
    expect(isModerationReasonValid('   ')).toBe(false)
    expect(isModerationReasonValid(' spam ')).toBe(true)
    expect(isModerationReasonValid('a'.repeat(500))).toBe(true)
    expect(isModerationReasonValid('a'.repeat(501))).toBe(false)
  })

  it('ends a ban after the chosen days, or never', () => {
    const now = new Date('2026-12-07T10:00:00.000Z')
    expect(banUntil('1d', now)).toBe('2026-12-08T10:00:00.000Z')
    expect(banUntil('30d', now)).toBe('2027-01-06T10:00:00.000Z')
    expect(banUntil('forever', now)).toBe('infinity')
  })

  it('takes a decided comment out of the queue and shows a new ban on every comment of that writer', () => {
    const queue = [item('k1', 'u1'), item('k2', 'u2'), item('k3', 'u1')]
    expect(withoutComment(queue, 'k2').map((c) => c.id)).toEqual(['k1', 'k3'])
    expect(withAuthorBan(queue, 'u1', 'forever').map((c) => c.authorBannedUntil)).toEqual(['forever', null, 'forever'])
  })

  it('lists the reasons most frequent first, ties in the form order', () => {
    expect(reasonsByCount({ other: 1, abuse: 2, spam: 1 })).toEqual([{ reason: 'abuse', count: 2 }, { reason: 'spam', count: 1 }, { reason: 'other', count: 1 }])
    expect(reasonsByCount({})).toEqual([])
  })
})

describe('writerName (stories.md STY-39)', () => {
  const words = { deleted: 'gone', unnamed: 'reader' }
  it('names a deleted account, a nameless one, or the display name', () => {
    expect(writerName({ authorId: null, authorName: 'Lan' }, words)).toBe('gone')
    expect(writerName({ authorId: 'u1', authorName: null }, words)).toBe('reader')
    expect(writerName({ authorId: 'u1', authorName: 'Lan' }, words)).toBe('Lan')
  })
})
