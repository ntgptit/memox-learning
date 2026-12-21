import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo, useState } from 'react'

import { cloneDeck, getPreview, listLibrary } from '@/features/curated'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useCanSpeak } from '@/shared/hooks/use-can-speak'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { speak } from '@/shared/lib/speech'
import { createLogger } from '@/shared/logging/logger'

import type { CuratedCopy, CuratedPreviewViewProps } from '../ui/curated-preview-view'
import { previewModel } from './curated-model'
import { useLanguageCodes } from './use-curated-library-page'

const log = createLogger('curated-preview')

export function useCuratedPreviewPage(deckId: string): CuratedPreviewViewProps {
  const read = useCallback((client: SupabaseClient) => getPreview(client, deckId), [deckId])
  const preview = useServerRead(read, 'the curated deck preview')
  const library = useServerRead(listLibrary, 'the curated library')
  const codes = useLanguageCodes()
  const online = useOnlineStatus()
  const [copy, setCopy] = useState<CuratedCopy>({ status: 'idle' })
  const [confirmOpen, setConfirmOpen] = useState(false)

  const entry = library.state.status === 'ready' ? library.state.value.find((deck) => deck.id === deckId) : undefined
  const value = preview.state.status === 'ready' ? preview.state.value : null
  const model = useMemo(() => (value === null ? null : previewModel(value, entry, codes)), [value, entry, codes])
  useFrameTitle(model?.title)
  const canSpeak = useCanSpeak(model?.wordLang || undefined)

  const runCopy = () => {
    const client = getSupabaseClient()
    setConfirmOpen(false)
    if (client === null) {
      setCopy({ status: 'failed' })
      return
    }
    setCopy({ status: 'copying' })
    cloneDeck(client, deckId).then(
      (newDeckId) => {
        setCopy({ status: 'done', deckId: newDeckId })
        library.reload()
      },
      (error: unknown) => {
        log.warn('copying the curated deck failed', error)
        setCopy({ status: 'failed' })
      },
    )
  }

  return {
    status: preview.state.status === 'ready' ? (value === null ? 'not-found' : 'ready') : preview.state.status,
    offline: !online,
    onRetry: preview.reload,
    model,
    copy,
    onAdd: () => {
      if (copy.status === 'copying') return
      if ((model?.copies ?? 0) > 0) setConfirmOpen(true)
      else runCopy()
    },
    confirmOpen,
    onConfirmOpenChange: setConfirmOpen,
    onConfirmAdd: runCopy,
    onSpeak: canSpeak && model !== null ? (word) => void speak(word, model.wordLang) : undefined,
  }
}
