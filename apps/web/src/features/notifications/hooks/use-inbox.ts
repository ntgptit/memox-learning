import { useCallback, useEffect, useMemo, useRef } from 'react'

import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { createLogger } from '@/shared/logging/logger'

import { INBOX_TABLES, readInbox, recordMark, type NotificationMark } from '../data/inbox-repository'
import { badgeCount, capBadge, groupInbox, lastOpenedAt, latestSeen, mergeMarks, NO_LOCAL_MARKS, toInboxItems, type InboxGroups, type InboxItem, type LocalMarks } from '../domain/inbox'
import { useInboxMarksStore } from '../stores/inbox-marks-store'
import { useMinuteClock } from './use-minute-clock'

const log = createLogger('notification-inbox')

export interface Inbox {
  status: 'loading' | 'ready' | 'error'
  items: InboxItem[]
  groups: InboxGroups
  badge: { value: number; overflow: boolean }
  open: () => void
  read: (id: string) => void
  readAll: () => void
}

const NO_ITEMS: InboxItem[] = []
const NO_GROUPS: InboxGroups = { waiting: [], unread: [], earlier: [] }

export function useInbox(): Inbox {
  const database = useLocalDatabase()
  const snapshot = useLiveRead(database, readInbox, INBOX_TABLES)
  const now = useMinuteClock()
  const owner = useInboxMarksStore((state) => state.owner)
  const storedMarks = useInboxMarksStore((state) => state.marks)
  const localMarks = database !== null && owner === database ? storedMarks : NO_LOCAL_MARKS

  const view = useMemo(() => {
    if (snapshot.status !== 'ready') return { items: NO_ITEMS, groups: NO_GROUPS, badge: capBadge(0) }
    const marks = mergeMarks(snapshot.data.pending, localMarks)
    const items = toInboxItems(snapshot.data.rows, marks, now)
    return { items, groups: groupInbox(items), badge: capBadge(badgeCount(items, lastOpenedAt(snapshot.data.lastOpenedAt, marks))) }
  }, [snapshot, localMarks, now])

  const itemsRef = useRef(view.items)
  useEffect(() => {
    itemsRef.current = view.items
  }, [view.items])

  const send = useCallback(
    (mark: NotificationMark) => {
      if (database === null) return
      recordMark(database, mark).catch((error: unknown) => log.warn('queueing a notification mark failed', error))
    },
    [database],
  )
  const remember = useCallback(
    (marks: Partial<LocalMarks>) => {
      if (database !== null) useInboxMarksStore.getState().add(database, { ...NO_LOCAL_MARKS, ...marks })
    },
    [database],
  )
  const open = useCallback(() => {
    const seen = latestSeen(itemsRef.current)
    if (seen !== null) remember({ openedSeen: seen.getTime() })
    send({ op: 'opened', at: new Date(), seen })
  }, [send, remember])
  const read = useCallback(
    (id: string) => {
      const item = itemsRef.current.find((candidate) => candidate.id === id)
      const seen = item === undefined ? null : item.updatedAt
      if (seen !== null) remember({ readSeen: new Map([[id, seen.getTime()]]) })
      send({ op: 'read', notificationId: id, at: new Date(), seen })
    },
    [send, remember],
  )
  const readAll = useCallback(() => {
    const seen = latestSeen(itemsRef.current)
    if (seen !== null) remember({ readAllSeen: seen.getTime() })
    send({ op: 'read_all', at: new Date(), seen })
  }, [send, remember])

  return { status: snapshot.status, ...view, open, read, readAll }
}
