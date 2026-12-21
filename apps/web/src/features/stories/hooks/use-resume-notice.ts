import { useEffect, useRef, useState } from 'react'

import { useToast } from '@/shared/hooks/use-toast'

import type { ReadingAnchor } from './use-reading-anchor'

export const RESUME_TINT_MS = 2000

export const RESUME_TOAST_ID = 'story-reader-resumed'

export function useResumeNotice(anchor: ReadingAnchor, title: string, fromStart: string): string | null {
  const toast = useToast()
  const [tintEndedFor, setTintEndedFor] = useState<string | null>(null)
  const latest = useRef({ startOver: anchor.startOver, title, fromStart })
  useEffect(() => {
    latest.current = { startOver: anchor.startOver, title, fromStart }
  }, [anchor.startOver, title, fromStart])
  const blockId = anchor.resumed ? anchor.resumedBlockId : null

  useEffect(() => {
    if (blockId === null) return
    const { startOver, title: toastTitle, fromStart: action } = latest.current
    toast.add({ id: RESUME_TOAST_ID, title: toastTitle, type: 'info', actionProps: { children: action, onClick: startOver } })
    const timer = setTimeout(() => setTintEndedFor(blockId), RESUME_TINT_MS)
    return () => {
      clearTimeout(timer)
      toast.close(RESUME_TOAST_ID)
    }
  }, [blockId, toast])

  return blockId === null || tintEndedFor === blockId ? null : blockId
}
