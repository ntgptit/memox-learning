import { useCallback, useRef, useState } from 'react'

import { useAuth } from '@/features/auth'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { addStoryWords, readSavedWordKeys, SAVED_WORD_TABLES } from '../data/story-word-cards'
import type { StoryWord } from '../domain/story-words'
import type { WordSource } from './use-add-story-words'

const log = createLogger('story-word-cards')
const NO_KEYS: ReadonlySet<string> = new Set()

export interface SavedStoryWords {
  canSave: boolean
  deckName: string
  announcement: string
  isSaved: (key: string) => boolean
  save: (word: StoryWord) => void
}

function without(keys: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const next = new Set(keys)
  next.delete(key)
  return next
}

interface PendingState {
  scope: string
  keys: ReadonlySet<string>
}

function prunePending(current: PendingState, scopeKey: string, stored: ReadonlySet<string>): PendingState {
  if (current.scope !== scopeKey) return { scope: scopeKey, keys: NO_KEYS }
  if (current.keys.size === 0) return current
  let changed = false
  const next = new Set<string>()
  for (const key of current.keys) {
    if (stored.has(key)) changed = true
    else next.add(key)
  }
  return changed ? { scope: scopeKey, keys: next } : current
}

export function useSavedStoryWords(source: WordSource | null): SavedStoryWords {
  const t = useT()
  const toast = useToast()
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const ownerId = auth.status === 'signedIn' ? auth.session.user.id : null
  const pair = source?.pair ?? null
  const deckName = t('story.words.defaultDeck', { title: source?.title ?? '' })
  const scopeKey = `${pair?.firstLanguageId ?? ''}:${pair?.secondLanguageId ?? ''}:${deckName}`
  const load = useCallback((db: LocalDatabase) => (pair === null ? Promise.resolve(NO_KEYS) : readSavedWordKeys(db, pair, deckName)), [pair, deckName])
  const read = useLiveRead(pair === null ? null : database, load, SAVED_WORD_TABLES, 50, scopeKey)
  const stored = read.status === 'ready' ? read.data : NO_KEYS
  const [pending, setPending] = useState<PendingState>({ scope: scopeKey, keys: NO_KEYS })
  const pruned = prunePending(pending, scopeKey, stored)
  if (pruned !== pending) setPending(pruned)
  const [announcement, setAnnouncement] = useState('')
  const queue = useRef<Promise<void>>(Promise.resolve())
  const isSaved = useCallback((key: string) => stored.has(key) || pruned.keys.has(key), [stored, pruned.keys])

  const save = useCallback(
    (word: StoryWord) => {
      if (database === null || pair === null || ownerId === null || isSaved(word.key)) return
      const targetScope = scopeKey
      setPending((current) => {
        const base = current.scope === targetScope ? current.keys : NO_KEYS
        return { scope: targetScope, keys: new Set(base).add(word.key) }
      })
      setAnnouncement(t('story.words.savedOne', { word: word.front, deck: deckName }))
      queue.current = queue.current
        .then(() => addStoryWords(database, { ownerId, words: [word], pair, deckId: null, defaultDeckName: deckName }))
        .then(
          () => undefined,
          (error: unknown) => {
            log.error('story word not saved', { error: error instanceof Error ? error.message : String(error) })
            setPending((current) => (current.scope === targetScope ? { scope: targetScope, keys: without(current.keys, word.key) } : current))
            setAnnouncement('')
            toast.add({ title: t('story.words.failed'), type: 'error', priority: 'high' })
          },
        )
    },
    [database, deckName, isSaved, ownerId, pair, scopeKey, t, toast],
  )

  return { canSave: database !== null && pair !== null && ownerId !== null, deckName, announcement, isSaved, save }
}
