import { describe, expect, it } from 'vitest'

import {
  badgeCount,
  BADGE_CAP,
  capBadge,
  filterByCategory,
  groupInbox,
  lastOpenedAt,
  marksFromPending,
  mergeMarks,
  NO_LOCAL_MARKS,
  toInboxItems,
  type NotificationRow,
} from './inbox'

function row(overrides: Partial<NotificationRow> = {}): NotificationRow {
  return {
    id: 'n1',
    category: 'class',
    kind: 'class.assignment_new',
    actionable: 0,
    counts_badge: 1,
    payload: '{"class_name":"Lớp 1"}',
    ref_kind: null,
    ref_id: null,
    count: 1,
    created_at: '2026-11-20T08:00:00.000Z',
    updated_at: '2026-11-20T08:00:00.000Z',
    read_at: null,
    resolved_at: null,
    expires_at: null,
    ...overrides,
  }
}

const marks = (overrides: Partial<typeof NO_LOCAL_MARKS> = {}) => ({ ...NO_LOCAL_MARKS, ...overrides })

describe('toInboxItems', () => {
  it('maps a row to a display item, parsing the payload and the 0/1 flags', () => {
    const [item] = toInboxItems([row({ actionable: 1, count: 3 })])
    expect(item).toMatchObject({ id: 'n1', category: 'class', kind: 'class.assignment_new', waiting: true, countsBadge: true, read: false, count: 3, payload: { class_name: 'Lớp 1' } })
    expect(item?.updatedAt.toISOString()).toBe('2026-11-20T08:00:00.000Z')
  })

  it('does not wait once the source resolved the row', () => {
    expect(toInboxItems([row({ actionable: 1, resolved_at: '2026-11-21T08:00:00.000Z' })])[0]?.waiting).toBe(false)
    expect(toInboxItems([row({ actionable: 0 })])[0]?.waiting).toBe(false)
  })

  it.each(['not json', '[1,2]', '"text"', 'null'])('falls back to an empty payload for %j, the row still shows', (payload) => {
    expect(toInboxItems([row({ payload })])[0]?.payload).toEqual({})
  })

  it('treats an unreadable time as the epoch instead of throwing', () => {
    expect(toInboxItems([row({ updated_at: 'oops' })])[0]?.updatedAt.getTime()).toBe(0)
  })

  it('keeps the order of the rows and any unknown category', () => {
    const items = toInboxItems([row({ id: 'a', category: 'future' }), row({ id: 'b' })])
    expect(items.map((item) => item.id)).toEqual(['a', 'b'])
    expect(items[0]?.category).toBe('future')
  })

  it('an expired invitation is not waiting', () => {
    const now = new Date('2026-11-21T08:00:00.000Z')
    const items = toInboxItems(
      [row({ id: 'expired', actionable: 1, expires_at: '2026-11-21T07:59:00.000Z' }), row({ id: 'open', actionable: 1, expires_at: '2026-11-21T08:01:00.000Z' })],
      NO_LOCAL_MARKS,
      now,
    )
    expect(items.map((item) => item.waiting)).toEqual([false, true])
    expect(groupInbox(items).unread.map((item) => item.id)).toEqual(['expired'])
  })

  describe('local marks', () => {
    const seen = (text: string) => Date.parse(text)

    it('reads a row the person opened, before the server has applied it', () => {
      const items = toInboxItems([row({ id: 'a' }), row({ id: 'b' })], marks({ readSeen: new Map([['a', seen('2026-11-20T08:00:00.000Z')]]) }))
      expect(items.map((item) => item.read)).toEqual([true, false])
    })

    it('a merged version newer than the read mark is unread again', () => {
      const merged = row({ id: 'a', count: 2, updated_at: '2026-11-20T09:00:00.000Z' })
      const items = toInboxItems([merged], marks({ readSeen: new Map([['a', seen('2026-11-20T08:00:00.000Z')]]) }))
      expect(items[0]?.read).toBe(false)
      expect(badgeCount(items, 0)).toBe(1)
    })

    it('reads everything the person saw when "read all" was pressed, except what waits and what changed later', () => {
      const items = toInboxItems(
        [
          row({ id: 'old' }),
          row({ id: 'waits', actionable: 1 }),
          row({ id: 'later', updated_at: '2026-11-20T11:00:00.000Z' }),
        ],
        marks({ readAllSeen: seen('2026-11-20T08:00:00.000Z') }),
      )
      expect(Object.fromEntries(items.map((item) => [item.id, item.read]))).toEqual({ old: true, waits: false, later: false })
    })

    it('counts a row the server marked read as read', () => {
      expect(toInboxItems([row({ read_at: '2026-11-20T09:00:00.000Z' })])[0]?.read).toBe(true)
    })
  })
})

describe('groupInbox', () => {
  it('splits into waiting, unread and earlier, each in the order it came in', () => {
    const items = toInboxItems([
      row({ id: 'u1' }),
      row({ id: 'w1', actionable: 1 }),
      row({ id: 'r1', read_at: '2026-11-20T09:00:00.000Z' }),
      row({ id: 'u2' }),
      row({ id: 'w2', actionable: 1, read_at: '2026-11-20T09:00:00.000Z' }),
    ])
    const groups = groupInbox(items)
    expect(groups.waiting.map((item) => item.id)).toEqual(['w1', 'w2'])
    expect(groups.unread.map((item) => item.id)).toEqual(['u1', 'u2'])
    expect(groups.earlier.map((item) => item.id)).toEqual(['r1'])
  })

  it('returns three empty sections for an empty inbox', () => {
    expect(groupInbox([])).toEqual({ waiting: [], unread: [], earlier: [] })
  })
})

describe('filterByCategory', () => {
  const items = toInboxItems([row({ id: 'a', category: 'class' }), row({ id: 'b', category: 'org' })])

  it('keeps one group, or everything when none is chosen', () => {
    expect(filterByCategory(items, 'org').map((item) => item.id)).toEqual(['b'])
    expect(filterByCategory(items, null)).toHaveLength(2)
    expect(filterByCategory(items, 'exam')).toEqual([])
  })
})

describe('badge', () => {
  const opened = Date.parse('2026-11-20T09:00:00.000Z')

  it('counts unread rows of badge kinds that changed since the inbox was opened', () => {
    const items = toInboxItems([
      row({ id: 'new', updated_at: '2026-11-20T10:00:00.000Z' }),
      row({ id: 'seen', updated_at: '2026-11-20T08:00:00.000Z' }),
      row({ id: 'quiet', updated_at: '2026-11-20T10:00:00.000Z', counts_badge: 0 }),
      row({ id: 'read', updated_at: '2026-11-20T10:00:00.000Z', read_at: '2026-11-20T10:30:00.000Z' }),
    ])
    expect(badgeCount(items, opened)).toBe(1)
  })

  it('counts a merged row again when it changes after the opening', () => {
    expect(badgeCount(toInboxItems([row({ updated_at: '2026-11-20T09:30:00.000Z', count: 4 })]), opened)).toBe(1)
  })

  it('is 0 for an empty inbox', () => {
    expect(badgeCount([], 0)).toBe(0)
  })

  it('caps the display at 9+ and shows nothing for 0', () => {
    expect(capBadge(0)).toEqual({ value: 0, overflow: false })
    expect(capBadge(BADGE_CAP)).toEqual({ value: 9, overflow: false })
    expect(capBadge(BADGE_CAP + 1)).toEqual({ value: 9, overflow: true })
  })
})

describe('lastOpenedAt', () => {
  it('takes the later of the synced time and this device', () => {
    const synced = '2026-11-20T09:00:00.000Z'
    expect(lastOpenedAt(synced)).toBe(Date.parse(synced))
    expect(lastOpenedAt(synced, marks({ openedSeen: Date.parse(synced) + 1000 }))).toBe(Date.parse(synced) + 1000)
    expect(lastOpenedAt(synced, marks({ openedSeen: 5 }))).toBe(Date.parse(synced))
  })

  it('is 0 before the first opening, and for an unreadable time', () => {
    expect(lastOpenedAt(null)).toBe(0)
    expect(lastOpenedAt('oops')).toBe(0)
  })
})

describe('marksFromPending', () => {
  it('rebuilds the marks still waiting to upload, keeping the latest version seen per key', () => {
    const pending = marksFromPending([
      { op: 'read', notification_id: 'a', seen: '2026-11-20T08:00:00.000Z' },
      { op: 'read', notification_id: 'a', seen: '2026-11-20T09:00:00.000Z' },
      { op: 'read_all', notification_id: null, seen: '2026-11-20T07:00:00.000Z' },
      { op: 'opened', notification_id: null, seen: '2026-11-20T06:00:00.000Z' },
    ])
    expect(pending.readSeen.get('a')).toBe(Date.parse('2026-11-20T09:00:00.000Z'))
    expect(pending.readAllSeen).toBe(Date.parse('2026-11-20T07:00:00.000Z'))
    expect(pending.openedSeen).toBe(Date.parse('2026-11-20T06:00:00.000Z'))
  })

  it('ignores marks queued without a version, or with one it cannot read', () => {
    expect(marksFromPending([{ op: 'read', notification_id: 'a', seen: null }, { op: 'read_all', notification_id: null, seen: 'oops' }])).toEqual(NO_LOCAL_MARKS)
  })
})

describe('mergeMarks', () => {
  it('keeps the later version per key from either side', () => {
    const merged = mergeMarks(
      marks({ readSeen: new Map([['a', 1], ['b', 5]]), readAllSeen: 3, openedSeen: null }),
      marks({ readSeen: new Map([['a', 2]]), readAllSeen: 1, openedSeen: 4 }),
    )
    expect([...merged.readSeen]).toEqual([['a', 2], ['b', 5]])
    expect(merged.readAllSeen).toBe(3)
    expect(merged.openedSeen).toBe(4)
  })
})
