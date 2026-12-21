import { useCallback, useState } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { useStoryLibrary } from './use-story-library'

export interface LibraryToggle {
  busy: boolean
  toggle: (storyId: string, inLibrary: boolean) => Promise<void>
}

export function useLibraryToggle(): LibraryToggle {
  const t = useT()
  const toast = useToast()
  const library = useStoryLibrary()
  const [busy, setBusy] = useState(false)

  const toggle = useCallback(
    async (storyId: string, inLibrary: boolean) => {
      setBusy(true)
      try {
        if (inLibrary) await library.remove(storyId)
        else await library.add(storyId)
        toast.add({ title: t(inLibrary ? 'story.library.removed' : 'story.library.added'), type: 'success' })
      } catch {
        toast.add({ title: t('story.library.failed'), type: 'error', priority: 'high' })
      } finally {
        setBusy(false)
      }
    },
    [library, t, toast],
  )
  return { busy, toggle }
}
