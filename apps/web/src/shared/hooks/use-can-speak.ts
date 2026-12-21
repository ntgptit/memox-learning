import { useSyncExternalStore } from 'react'

import { canSpeakLanguage, onVoicesChanged } from '@/shared/lib/speech'

export function useCanSpeak(lang: string | undefined): boolean {
  return useSyncExternalStore(
    onVoicesChanged,
    () => lang !== undefined && canSpeakLanguage(lang),
    () => false,
  )
}
