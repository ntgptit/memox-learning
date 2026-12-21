import { useEffect } from 'react'

import { useInbox } from '@/features/notifications'

export function useReadSupportReplies(): void {
  const { status, items, read } = useInbox()
  useEffect(() => {
    if (status !== 'ready') return
    const mark = () => {
      if (document.visibilityState !== 'visible') return
      for (const item of items) if (item.kind === 'support.reply' && !item.read) read(item.id)
    }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [status, items, read])
}
