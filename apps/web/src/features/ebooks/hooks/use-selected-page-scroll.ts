import { useEffect } from 'react'

export function useSelectedPageScroll(activePageId: string | null): void {
  useEffect(() => {
    if (activePageId === null) return
    window.scrollTo({ top: 0 })
  }, [activePageId])
}
