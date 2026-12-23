import { useCallback } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { useStoryLibrary } from './use-story-library'

export function useChapterReset(storyId: string): (chapterId: string) => Promise<void> {
  const t = useT()
  const toast = useToast()
  const { resetChapter } = useStoryLibrary()

  return useCallback(
    async (chapterId: string) => {
      try {
        await resetChapter(storyId, chapterId)
        toast.add({ title: t('story.chapter.reset.done'), type: 'success' })
      } catch {
        toast.add({ title: t('story.chapter.reset.failed'), type: 'error', priority: 'high' })
      }
    },
    [resetChapter, storyId, t, toast],
  )
}
