import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

import { readSupportConversation } from '../data/support-repository'
import { hasUnreadAnswer } from '../domain/support-chat'

export function useSupportUnread(): boolean {
  const database = useLocalDatabase()
  const read = useLiveRead(database, readSupportConversation, ['support_conversations'])
  return read.status === 'ready' && hasUnreadAnswer(read.data)
}
