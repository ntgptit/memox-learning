import { useCallback, useState } from 'react'

export function translationKey(storyId: string): string {
  return `studybloom.stories.translation.${storyId}`
}

function readStored(storyId: string): boolean {
  try {
    return window.localStorage.getItem(translationKey(storyId)) === '1'
  } catch {
    return false
  }
}

export function useTranslationToggle(storyId: string): { shown: boolean; setShown: (next: boolean) => void } {
  const [state, setState] = useState(() => ({ storyId, shown: readStored(storyId) }))
  const shown = state.storyId === storyId ? state.shown : readStored(storyId)
  const setShown = useCallback(
    (next: boolean) => {
      setState({ storyId, shown: next })
      try {
        window.localStorage.setItem(translationKey(storyId), next ? '1' : '0')
      } catch {
      }
    },
    [storyId],
  )
  return { shown, setShown }
}
