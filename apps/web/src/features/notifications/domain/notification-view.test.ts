import { createIntl } from 'react-intl'
import { describe, expect, it, vi } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import { toInboxItems, type InboxItem, type NotificationRow } from './inbox'
import { describeNotification, isKnownKind, KIND_MESSAGES, notificationTarget } from './notification-view'

function item(kind: string, payload: Record<string, unknown> = {}, extra: Partial<NotificationRow> = {}): InboxItem {
  const row: NotificationRow = {
    id: 'n1',
    category: kind.split('.')[0] === 'account' ? 'wallet' : (kind.split('.')[0] ?? ''),
    kind,
    actionable: 0,
    counts_badge: 1,
    payload: JSON.stringify(payload),
    ref_kind: null,
    ref_id: null,
    count: 1,
    created_at: '2026-11-01T08:00:00.000Z',
    updated_at: '2026-11-01T08:00:00.000Z',
    read_at: null,
    resolved_at: null,
    expires_at: null,
    ...extra,
  }
  return toInboxItems([row])[0] as InboxItem
}

const PAYLOAD = { class_id: 'c1', class_name: 'Lớp sáng', assignment_id: 'a1', exam_title: 'Đề 1', org_name: 'Trung tâm X', plan_name: 'Premium tháng', role: 'teacher', pending: 3, days: 7, streak: 12 }

describe('describeNotification', () => {
  it('has a message for every kind, in both locales', () => {
    for (const [kind, id] of Object.entries(KIND_MESSAGES)) {
      expect(MESSAGES.vi[id], kind).toBeTruthy()
      expect(MESSAGES.en[id], kind).toBeTruthy()
    }
  })

  it.each(['vi', 'en'] as const)('formats every kind with a realistic payload without a formatting error (%s)', (locale) => {
    const errors = vi.fn()
    const intl = createIntl({ locale, messages: MESSAGES[locale], onError: errors })
    for (const kind of Object.keys(KIND_MESSAGES)) {
      for (const count of [1, 5]) {
        const text = describeNotification(item(kind, { ...PAYLOAD, change: 'revoked', phase: 'overdue', decision: 'counted', status: 'suspended' }, { count }))
        const line = intl.formatMessage({ id: text.id }, text.values)
        expect(line.trim(), kind).not.toBe('')
        expect(line, kind).not.toMatch(/[{}]/)
      }
    }
    expect(errors).not.toHaveBeenCalled()
  })

  it.each(['vi', 'en'] as const)('formats every kind when the payload lacks the names (%s)', (locale) => {
    const errors = vi.fn()
    const intl = createIntl({ locale, messages: MESSAGES[locale], onError: errors })
    for (const kind of Object.keys(KIND_MESSAGES)) {
      const text = describeNotification(item(kind))
      expect(intl.formatMessage({ id: text.id }, text.values).trim(), kind).not.toBe('')
    }
    expect(errors).not.toHaveBeenCalled()
  })

  it('picks the wording by the payload: revoked or removed, counted or not, overdue or soon', () => {
    const intl = createIntl({ locale: 'vi', messages: MESSAGES.vi })
    const line = (kind: string, payload: Record<string, unknown>) => {
      const text = describeNotification(item(kind, { class_name: 'Lớp sáng', exam_title: 'Đề 1', ...payload }))
      return intl.formatMessage({ id: text.id }, text.values)
    }
    expect(line('class.assignment_changed', { change: 'revoked' })).toContain('bị thu hồi')
    expect(line('class.assignment_changed', { change: 'removed' })).toContain('không còn thuộc đối tượng')
    expect(line('class.attempt_decided', { decision: 'counted' })).toContain('đã được tính')
    expect(line('class.attempt_decided', { decision: 'personal' })).toContain('không được tính')
    expect(line('class.assignment_due', { phase: 'overdue' })).toContain('quá hạn')
    expect(line('class.assignment_due', {})).toContain('sắp hết hạn')
    expect(line('admin.queue', { queue: 'questions_in_review', pending: 3 })).toBe('3 câu hỏi đang chờ duyệt')
    expect(line('admin.queue', {})).toContain('hàng chờ quản trị')
  })

  it('says how many cards wait for a review reminder', () => {
    const intl = createIntl({ locale: 'vi', messages: MESSAGES.vi })
    const text = describeNotification(item('srs.review_reminder', { total: 12, deck_count: 2 }, { category: 'study' }))
    expect(intl.formatMessage({ id: text.id }, text.values)).toBe('Đã đến giờ ôn 12 thẻ')
  })

  it('shows how many events merged, and the number that still waits', () => {
    const intl = createIntl({ locale: 'en', messages: MESSAGES.en })
    const merged = describeNotification(item('class.assignment_new', { class_name: 'A1' }, { count: 3 }))
    expect(intl.formatMessage({ id: merged.id }, merged.values)).toBe('3 new assignments in A1')
    const one = describeNotification(item('class.assignment_new', { class_name: 'A1' }, { count: 1 }))
    expect(intl.formatMessage({ id: one.id }, one.values)).toBe('A new assignment in A1')
    const pending = describeNotification(item('class.attempt_pending', { class_name: 'A1', pending: 2 }))
    expect(intl.formatMessage({ id: pending.id }, pending.values)).toBe('2 attempts are waiting for your decision in A1')
  })

  it('reads a kind this app does not know as a generic line, and ignores values of the wrong type', () => {
    expect(describeNotification(item('future.kind', { class_name: 5 })).id).toBe('notification.unknown')
    expect(isKnownKind('future.kind')).toBe(false)
    expect(isKnownKind('toString')).toBe(false)
    expect(describeNotification(item('class.invite', { class_name: 5 })).values.class_name).toBe('')
    expect(describeNotification(item('class.attempt_pending', { pending: '3' })).values.pending).toBe(0)
  })
})

describe('notificationTarget', () => {
  it('opens the study home for a review reminder, carrying the reminder id for the Opened receipt', () => {
    expect(notificationTarget(item('srs.review_reminder', { total: 12 }, { id: 'r1', category: 'study' }))).toEqual({ kind: 'reviewReminder', notificationId: 'r1' })
  })

  it('sends a learner to the class, and a teacher to the pending assignment or the class', () => {
    expect(notificationTarget(item('class.assignment_new', PAYLOAD))).toEqual({ kind: 'class', classId: 'c1' })
    expect(notificationTarget(item('class.attempt_decided', PAYLOAD))).toEqual({ kind: 'class', classId: 'c1' })
    expect(notificationTarget(item('class.attempt_pending', PAYLOAD))).toEqual({ kind: 'teachAssignment', classId: 'c1', assignmentId: 'a1' })
    expect(notificationTarget(item('class.attempt_submitted', PAYLOAD))).toEqual({ kind: 'teachClass', classId: 'c1' })
    expect(notificationTarget(item('class.member_joined', PAYLOAD))).toEqual({ kind: 'teachClass', classId: 'c1' })
  })

  it('opens nothing for a place the person is no longer in', () => {
    expect(notificationTarget(item('class.removed', PAYLOAD))).toEqual({ kind: 'none' })
    expect(notificationTarget(item('org.removed', PAYLOAD))).toEqual({ kind: 'none' })
  })

  it('sends organisation news to the teaching area', () => {
    for (const kind of ['org.added', 'org.rights_changed', 'org.status_changed']) expect(notificationTarget(item(kind, PAYLOAD))).toEqual({ kind: 'teach' })
  })

  it('sends the admin queue to the queue it names', () => {
    expect(notificationTarget(item('admin.queue', { queue: 'questions_in_review', pending: 4 }))).toEqual({ kind: 'adminQueue', queue: 'questions_in_review' })
    expect(notificationTarget(item('admin.queue', {}))).toEqual({ kind: 'none' })
  })

  it('sends a new support message to that conversation of the admin support inbox (support-chat.md SUP-22)', () => {
    expect(notificationTarget(item('support.new_message', { conversation_id: 'c1' }))).toEqual({ kind: 'supportAdmin', conversationId: 'c1' })
    expect(notificationTarget(item('support.new_message', {}))).toEqual({ kind: 'supportAdmin', conversationId: null })
    expect(describeNotification(item('support.new_message', { conversation_id: 'c1' }))).toMatchObject({ id: 'notification.support.new_message' })
  })

  it('sends an answer of the support team to the support chat, which needs no id', () => {
    expect(notificationTarget(item('support.reply', { conversation_id: 'c1' }))).toEqual({ kind: 'supportChat' })
    expect(notificationTarget(item('support.reply', {}))).toEqual({ kind: 'supportChat' })
  })

  it('opens the chapter or story page of a hidden story comment, and names the story (stories.md STY-38)', () => {
    const hidden = item('story.comment_hidden', { story_id: 's1', chapter_id: 'ch1', story_title: 'Talk' })
    expect(notificationTarget(hidden)).toEqual({ kind: 'storyChapter', storyId: 's1', chapterId: 'ch1' })
    expect(describeNotification(hidden)).toMatchObject({ id: 'notification.story.comment_hidden', values: { story_title: 'Talk' } })
    expect(notificationTarget(item('story.comment_hidden', { story_id: 's1' }))).toEqual({ kind: 'story', storyId: 's1' })
    expect(notificationTarget(item('story.comment_hidden', {}))).toEqual({ kind: 'none' })
  })

  it('opens the story page for new chapters (several may merge) and the chapter or story for a reply (stories.md STY-45, STY-46)', () => {
    expect(notificationTarget(item('story.new_chapter', { story_id: 's1', chapter_id: 'ch4' }))).toEqual({ kind: 'story', storyId: 's1' })
    expect(notificationTarget(item('story.new_chapter', {}))).toEqual({ kind: 'none' })
    expect(notificationTarget(item('story.comment_reply', { story_id: 's1', chapter_id: 'ch1', comment_id: 'k1' }))).toEqual({ kind: 'storyChapter', storyId: 's1', chapterId: 'ch1' })
    expect(notificationTarget(item('story.comment_reply', { story_id: 's1', chapter_id: null, comment_id: 'k1' }))).toEqual({ kind: 'story', storyId: 's1' })
    const intl = createIntl({ locale: 'vi', messages: MESSAGES.vi })
    const merged = describeNotification(item('story.new_chapter', { story_id: 's1', story_title: 'Talk' }, { count: 3 }))
    expect(intl.formatMessage({ id: merged.id }, merged.values)).toBe('Truyện "Talk" có 3 chương mới')
  })

  it('opens nothing when the payload has no id, or for kinds with no screen yet', () => {
    expect(notificationTarget(item('class.assignment_new', {}))).toEqual({ kind: 'none' })
    expect(notificationTarget(item('class.attempt_pending', { class_id: 'c1' }))).toEqual({ kind: 'none' })
    expect(notificationTarget(item('wallet.adjusted', PAYLOAD))).toEqual({ kind: 'none' })
    expect(notificationTarget(item('future.kind', PAYLOAD))).toEqual({ kind: 'none' })
  })
})
