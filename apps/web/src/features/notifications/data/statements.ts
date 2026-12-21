import { defineStatement } from '@/infrastructure/powersync/sql-statement'

import type { NotificationRow, PendingMarkRow } from '../domain/inbox'
import insertNotificationMarkSql from './sql/insert-notification-mark.sql?raw'
import selectPendingNotificationMarksSql from './sql/select-pending-notification-marks.sql?raw'
import selectNotificationStateSql from './sql/select-notification-state.sql?raw'
import selectNotificationsSql from './sql/select-notifications.sql?raw'

export const selectNotifications = defineStatement<[], NotificationRow>(selectNotificationsSql)

export const selectNotificationState = defineStatement<[], { last_opened_at: string }>(selectNotificationStateSql)

export const insertNotificationMark = defineStatement<[string, string, string | null, string, string | null], never>(insertNotificationMarkSql)

export const selectPendingNotificationMarks = defineStatement<[], PendingMarkRow>(selectPendingNotificationMarksSql)
