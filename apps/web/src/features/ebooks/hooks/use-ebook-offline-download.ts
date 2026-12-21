import { loadVolumeDefinition } from '@memox/ebook-templates/registry'
import { useCallback, useRef, useState } from 'react'

import { useAuth } from '@/features/auth'
import type { MessageId } from '@/l10n/messages'
import { EBOOK_CONTENT_STREAM } from '@/infrastructure/powersync/sync-stream-names'
import { useSyncStreams } from '@/infrastructure/powersync/sync-streams'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { addEbookToLibrary, isEbookDownloadedOnDevice } from '../data/ebook-repository'

export const EBOOK_LIBRARY_TTL_SECONDS = 365 * 24 * 60 * 60

export type EbookDownloadPhase = 'idle' | 'downloading' | 'failed'

export type EbookDownloadFailure = 'template' | 'library' | 'sync'

export interface EbookOfflineDownload {
  phase: EbookDownloadPhase
  failure: EbookDownloadFailure | null
  start: () => void
}

const FAILURE_MESSAGE: Record<EbookDownloadFailure, MessageId> = {
  template: 'ebooks.download.templateFailed',
  library: 'ebooks.detail.libraryError',
  sync: 'ebooks.download.syncFailed',
}

export function useEbookOfflineDownload(ebookId: string, templateKey: string | null): EbookOfflineDownload {
  const t = useT()
  const toast = useToast()
  const database = useLocalDatabase()
  const streams = useSyncStreams()
  const { state: auth } = useAuth()
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null
  const [state, setState] = useState<{ phase: EbookDownloadPhase; failure: EbookDownloadFailure | null }>({
    phase: 'idle',
    failure: null,
  })
  const runningRef = useRef(false)

  const start = useCallback(() => {
    if (database === null || userId === null || runningRef.current) return
    runningRef.current = true
    setState({ phase: 'downloading', failure: null })

    const fail = (failure: EbookDownloadFailure) => {
      setState({ phase: 'failed', failure })
      toast.add({ title: t(FAILURE_MESSAGE[failure]), type: 'error', priority: 'high' })
    }

    const run = async (): Promise<EbookDownloadFailure | null> => {
      if (templateKey !== null) {
        const volume = await loadVolumeDefinition(templateKey).catch(() => null)
        if (volume === null) return 'template'
      }
      try {
        await addEbookToLibrary(database, userId, ebookId)
      } catch {
        return 'library'
      }
      if (streams === null) return 'sync'
      try {
        await streams.fetch(EBOOK_CONTENT_STREAM, { ebook_id: ebookId }, EBOOK_LIBRARY_TTL_SECONDS)
        return (await isEbookDownloadedOnDevice(database, ebookId)) ? null : 'sync'
      } catch {
        return 'sync'
      }
    }

    void run()
      .then((failure) => {
        if (failure !== null) {
          fail(failure)
          return
        }
        setState({ phase: 'idle', failure: null })
        toast.add({ title: t('ebooks.detail.addedToLibrary'), type: 'success' })
      })
      .finally(() => {
        runningRef.current = false
      })
  }, [database, ebookId, streams, t, templateKey, toast, userId])

  return { phase: state.phase, failure: state.failure, start }
}
