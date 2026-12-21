import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import type { InboxItem } from '../domain/inbox'
import { notificationTarget, type NotificationTarget } from '../domain/notification-view'
import type { Inbox } from './use-inbox'

export function useOpenNotification(inbox: Pick<Inbox, 'read'>): { open: (item: InboxItem) => void; gone: boolean; closeGone: () => void } {
  const navigate = useNavigate()
  const [gone, setGone] = useState(false)
  const open = (item: InboxItem) => {
    inbox.read(item.id)
    const target = notificationTarget(item)
    if (target.kind === 'none') {
      setGone(true)
      return
    }
    void goTo(navigate, target)
  }
  return { open, gone, closeGone: () => setGone(false) }
}

type Navigate = ReturnType<typeof useNavigate>

function goTo(navigate: Navigate, target: Exclude<NotificationTarget, { kind: 'none' }>): Promise<void> {
  switch (target.kind) {
    case 'class':
      return navigate({ to: '/classes/$classId', params: { classId: target.classId } })
    case 'teachClass':
      return navigate({ to: '/teach/classes/$classId', params: { classId: target.classId } })
    case 'teachAssignment':
      return navigate({ to: '/teach/classes/$classId/assignments/$assignmentId', params: { classId: target.classId, assignmentId: target.assignmentId } })
    case 'teach':
      return navigate({ to: '/teach/classes' })
    case 'adminQueue':
      return navigate({ to: '/admin' })
    case 'reviewReminder':
      return navigate({ to: '/study', search: { reminder: target.notificationId } })
    case 'supportChat':
      return navigate({ to: '/help/chat' })
    case 'supportAdmin':
      return navigate({ to: '/admin/support', search: target.conversationId === null ? {} : { c: target.conversationId } })
    case 'story':
      return navigate({ to: '/stories/$storyId', params: { storyId: target.storyId } })
    case 'storyChapter':
      return navigate({ to: '/stories/$storyId/chapters/$chapterId', params: { storyId: target.storyId, chapterId: target.chapterId } })
  }
}
