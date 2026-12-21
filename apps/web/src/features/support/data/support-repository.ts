import { execute, queryAll, queryOptional } from '@/infrastructure/powersync/sql-statement'
import { newId } from '@/shared/lib/ids'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import type { SupportConversationRow, SupportMessageRow } from '../domain/support-chat'
import { countSupportMessages, insertSupportMark, selectSupportConversation, selectSupportMessages } from './statements'

export async function readSupportConversation(database: Pick<SqlExecutor, 'getOptional'>): Promise<SupportConversationRow | null> {
  return queryOptional(database, selectSupportConversation, [])
}

export const SUPPORT_TABLES = ['support_conversations', 'support_messages'] as const

export const PAGE_SIZE = 50

export interface SupportChatSnapshot {
  conversation: SupportConversationRow | null
  messages: SupportMessageRow[]
  hasOlder: boolean
}

export async function readSupportChat(database: Pick<SqlExecutor, 'getAll' | 'getOptional'>, limit: number = PAGE_SIZE): Promise<SupportChatSnapshot> {
  const [conversation, messages, count] = await Promise.all([
    queryOptional(database, selectSupportConversation, []),
    queryAll(database, selectSupportMessages, [limit]),
    queryOptional(database, countSupportMessages, []),
  ])
  return { conversation, messages, hasOlder: (count?.total ?? 0) > messages.length }
}

export async function recordRead(database: Pick<SqlExecutor, 'execute'>, through: string): Promise<void> {
  await execute(database, insertSupportMark, [newId(), 'read', through])
}
