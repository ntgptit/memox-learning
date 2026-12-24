import { useLayoutEffect } from 'react'

export function useOpenAtTop(chapterId: string): void {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [chapterId])
}
