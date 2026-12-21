import { defineStatement } from '@/infrastructure/powersync/sql-statement'

import type { SupportConversationRow, SupportMessageRow } from '../domain/support-chat'
import countSupportMessagesSql from './sql/count-support-messages.sql?raw'
import insertSupportMarkSql from './sql/insert-support-mark.sql?raw'
import selectSupportConversationSql from './sql/select-support-conversation.sql?raw'
import selectSupportMessagesSql from './sql/select-support-messages.sql?raw'

export const selectSupportConversation = defineStatement<[], SupportConversationRow>(selectSupportConversationSql)

export const selectSupportMessages = defineStatement<[number], SupportMessageRow>(selectSupportMessagesSql)

export const countSupportMessages = defineStatement<[], { total: number }>(countSupportMessagesSql)

export const insertSupportMark = defineStatement<[string, string, string], never>(insertSupportMarkSql)
