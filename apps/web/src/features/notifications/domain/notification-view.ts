import type { MessageId } from '@/l10n/messages'

import type { InboxItem } from './inbox'

export const KIND_MESSAGES = {
  'class.invite': 'notification.class.invite',
  'class.assignment_new': 'notification.class.assignment_new',
  'class.assignment_changed': 'notification.class.assignment_changed',
  'class.assignment_due': 'notification.class.assignment_due',
  'class.attempt_pending': 'notification.class.attempt_pending',
  'class.attempt_decided': 'notification.class.attempt_decided',
  'class.removed': 'notification.class.removed',
  'class.member_joined': 'notification.class.member_joined',
  'class.invite_answered': 'notification.class.invite_answered',
  'class.attempt_submitted': 'notification.class.attempt_submitted',
  'class.result_ready': 'notification.class.result_ready',
  'class.code_rotated': 'notification.class.code_rotated',
  'org.added': 'notification.org.added',
  'org.rights_changed': 'notification.org.rights_changed',
  'org.removed': 'notification.org.removed',
  'org.copy_expiring': 'notification.org.copy_expiring',
  'org.status_changed': 'notification.org.status_changed',
  'org.teaching_suspended': 'notification.org.teaching_suspended',
  'org.owner_changed': 'notification.org.owner_changed',
  'org.teacher_left': 'notification.org.teacher_left',
  'exam.shared': 'notification.exam.shared',
  'exam.share_revoked': 'notification.exam.share_revoked',
  'exam.unpublished': 'notification.exam.unpublished',
  'wallet.adjusted': 'notification.wallet.adjusted',
  'wallet.plan_bought': 'notification.wallet.plan_bought',
  'wallet.premium_expiring': 'notification.wallet.premium_expiring',
  'account.role_changed': 'notification.account.role_changed',
  'study.streak_risk': 'notification.study.streak_risk',
  'srs.review_reminder': 'notification.srs.review_reminder',
  'admin.queue': 'notification.admin.queue',
  'support.reply': 'notification.support.reply',
  'support.new_message': 'notification.support.new_message',
  'story.comment_hidden': 'notification.story.comment_hidden',
  'story.new_chapter': 'notification.story.new_chapter',
  'story.comment_reply': 'notification.story.comment_reply',
} as const satisfies Record<string, MessageId>

export type NotificationKind = keyof typeof KIND_MESSAGES

export function isKnownKind(kind: string): kind is NotificationKind {
  return Object.hasOwn(KIND_MESSAGES, kind)
}

const TEXT_VALUES = ['class_name', 'exam_title', 'org_name', 'plan_name', 'role', 'change', 'phase', 'decision', 'status', 'lifetime', 'queue', 'story_title'] as const
const NUMBER_VALUES = ['pending', 'days', 'streak', 'classes', 'amount', 'total'] as const

export interface NotificationText {
  id: MessageId
  values: Record<string, string | number>
}

export function describeNotification(item: InboxItem): NotificationText {
  const values: Record<string, string | number> = { count: item.count }
  for (const name of TEXT_VALUES) {
    const value = item.payload[name]
    values[name] = typeof value === 'string' ? value : ''
  }
  for (const name of NUMBER_VALUES) {
    const value = item.payload[name]
    values[name] = typeof value === 'number' && Number.isFinite(value) ? value : 0
  }
  return { id: isKnownKind(item.kind) ? KIND_MESSAGES[item.kind] : 'notification.unknown', values }
}

export type NotificationTarget =
  | { kind: 'class'; classId: string }
  | { kind: 'teachClass'; classId: string }
  | { kind: 'teachAssignment'; classId: string; assignmentId: string }
  | { kind: 'teach' }
  | { kind: 'adminQueue'; queue: string }
  | { kind: 'supportChat' }
  | { kind: 'supportAdmin'; conversationId: string | null }
  | { kind: 'story'; storyId: string }
  | { kind: 'storyChapter'; storyId: string; chapterId: string }
  | { kind: 'reviewReminder'; notificationId: string }
  | { kind: 'none' }

const NONE: NotificationTarget = { kind: 'none' }

function id(item: InboxItem, name: string): string | null {
  const value = item.payload[name]
  return typeof value === 'string' && value !== '' ? value : null
}

export function notificationTarget(item: InboxItem): NotificationTarget {
  const classId = id(item, 'class_id')
  if (item.kind === 'class.attempt_pending') {
    const assignmentId = id(item, 'assignment_id')
    return classId !== null && assignmentId !== null ? { kind: 'teachAssignment', classId, assignmentId } : NONE
  }
  if (item.kind === 'class.removed' || item.kind === 'org.removed') {
    return NONE
  }
  if (item.kind === 'class.member_joined' || item.kind === 'class.invite_answered' || item.kind === 'class.attempt_submitted' || item.kind === 'class.code_rotated') {
    return classId === null ? NONE : { kind: 'teachClass', classId }
  }
  if (item.category === 'class') {
    return classId === null ? NONE : { kind: 'class', classId }
  }
  if (item.category === 'org') {
    return { kind: 'teach' }
  }
  if (item.kind === 'srs.review_reminder') {
    return { kind: 'reviewReminder', notificationId: item.id }
  }
  if (item.kind === 'support.reply') {
    return { kind: 'supportChat' }
  }
  if (item.kind === 'support.new_message') {
    return { kind: 'supportAdmin', conversationId: id(item, 'conversation_id') }
  }
  if (item.kind === 'story.new_chapter') {
    const storyId = id(item, 'story_id')
    return storyId === null ? NONE : { kind: 'story', storyId }
  }
  if (item.category === 'story') {
    const storyId = id(item, 'story_id')
    const chapterId = id(item, 'chapter_id')
    if (storyId === null) return NONE
    return chapterId !== null ? { kind: 'storyChapter', storyId, chapterId } : { kind: 'story', storyId }
  }
  if (item.kind === 'admin.queue') {
    const queue = id(item, 'queue')
    return queue === null ? NONE : { kind: 'adminQueue', queue }
  }
  return NONE
}
