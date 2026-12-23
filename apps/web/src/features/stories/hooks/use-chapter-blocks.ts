import { useCallback, useEffect, useMemo, useState } from 'react'

import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { createLogger } from '@/shared/logging/logger'

import { CHAPTER_TABLES, readLocalParagraphs } from '../data/story-repository'
import { fetchChapterParagraphs } from '../data/story-rpc'
import { positionedBlocksFromRows, type ParagraphRow, type StoryBlock } from '../domain/story-blocks'
import type { ReadingLanguage } from '../domain/story-languages'

const log = createLogger('story-chapter')

export type ChapterBlocks =
  | { status: 'loading' }
  | { status: 'ready'; blocks: StoryBlock[]; positions: number[]; source: 'device' | 'server' }
  | { status: 'offline' }
  | { status: 'error' }

export function useChapterBlocks(chapterId: string, language: ReadingLanguage): ChapterBlocks {
  const localDatabase = useLocalDatabase()
  const online = useOnlineStatus()
  const languageId = language.status === 'ready' ? language.id : null
  const database = language.status === 'ready' ? localDatabase : null
  const readKey = `${chapterId}:${languageId ?? ''}`
  const load = useCallback((db: Parameters<typeof readLocalParagraphs>[0]) => readLocalParagraphs(db, chapterId, languageId), [chapterId, languageId])
  const local = useLiveRead(database, load, CHAPTER_TABLES, 50, readKey, `stories:chapter:${readKey}`)
  const [remote, setRemote] = useState<{ key: string; rows: ParagraphRow[] | 'error' } | null>(null)
  const needsServer = language.status === 'ready' && local.status === 'ready' && local.data.length === 0

  useEffect(() => {
    const client = getSupabaseClient()
    if (!needsServer || !online || client === null || remote?.key === readKey) return
    let cancelled = false
    fetchChapterParagraphs(client, chapterId, languageId).then(
      (rows) => {
        if (!cancelled) setRemote({ key: readKey, rows })
      },
      (error: unknown) => {
        log.warn('chapter read failed', { error: error instanceof Error ? error.message : String(error) })
        if (!cancelled) setRemote({ key: readKey, rows: 'error' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [chapterId, languageId, readKey, needsServer, online, remote?.key])

  const onDevice = local.status === 'ready' && local.data.length > 0
  const remoteRows = remote?.key === readKey && remote.rows !== 'error' ? remote.rows : null
  const rows = onDevice ? local.data : remoteRows
  const chapter = useMemo(
    (): ChapterBlocks | null => (rows === null ? null : { status: 'ready', ...positionedBlocksFromRows(rows), source: onDevice ? 'device' : 'server' }),
    [rows, onDevice],
  )

  if (language.status === 'pending') return { status: 'loading' }
  if (local.status === 'error') return { status: 'error' }
  if (local.status === 'loading') return { status: 'loading' }
  if (chapter !== null) return chapter
  if (remote?.key === readKey) return { status: 'error' }
  if (!online) return { status: 'offline' }
  return { status: 'loading' }
}
