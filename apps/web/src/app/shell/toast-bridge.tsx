import { useEffect, useRef } from 'react'

import { toast } from '@/components/ui/toast'
import { useToast, useToasts, type QueuedToast } from '@/shared/hooks/use-toast'

export function ToastBridge() {
  const queue = useToasts()
  const appToast = useToast()
  const shown = useRef(new Map<string, QueuedToast>())

  useEffect(() => {
    const current = new Map(queue.map((item) => [item.id, item]))
    for (const [id] of shown.current) {
      if (!current.has(id)) toast.close(id)
    }
    for (const item of queue) {
      const options = {
        title: item.title,
        description: item.description,
        type: item.type,
        priority: item.priority,
        actionProps: item.actionProps,
        timeout: 0,
        onClose: () => appToast.close(item.id),
      }
      const before = shown.current.get(item.id)
      if (before === undefined) toast.add({ id: item.id, ...options })
      else if (before !== item) toast.update(item.id, options)
    }
    shown.current = current
  }, [queue, appToast])

  return null
}
