import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '@/features/auth'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { addStoryWords, readWordDecks, type WordDeck } from '../data/story-word-cards'
import type { StoryWord, WordPair } from '../domain/story-words'

const log = createLogger('story-word-cards')

export interface WordSource {
  title: string
  pair: WordPair | null
}

export interface AddStoryWords {
  isAvailable: boolean
  words: readonly StoryWord[] | null
  decks: WordDeck[] | null
  deckId: string
  defaultDeckName: string
  busy: boolean
  open: (words: readonly StoryWord[]) => void
  close: () => void
  setDeckId: (deckId: string) => void
  submit: () => Promise<boolean>
}

export function useAddStoryWords(source: WordSource | null): AddStoryWords {
  const t = useT()
  const toast = useToast()
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const ownerId = auth.status === 'signedIn' ? auth.session.user.id : null
  const [words, setWords] = useState<readonly StoryWord[] | null>(null)
  const [decks, setDecks] = useState<WordDeck[] | null>(null)
  const [deckId, setDeckId] = useState('')
  const [busy, setBusy] = useState(false)
  const pair = source?.pair ?? null
  const defaultDeckName = t('story.words.defaultDeck', { title: source?.title ?? '' })
  const isOpen = words !== null

  useEffect(() => {
    if (!isOpen || database === null || pair === null) return
    let cancelled = false
    readWordDecks(database, pair).then(
      (read) => {
        if (cancelled) return
        setDecks(read)
        setDeckId((current) => (read.some((deck) => deck.id === current) ? current : ''))
      },
      (error: unknown) => {
        log.warn('deck list read failed', { error: error instanceof Error ? error.message : String(error) })
        if (!cancelled) setDecks([])
      },
    )
    return () => {
      cancelled = true
    }
  }, [database, isOpen, pair])

  const submit = useCallback(async () => {
    if (words === null || database === null || pair === null || ownerId === null) return false
    setBusy(true)
    try {
      const result = await addStoryWords(database, { ownerId, words, pair, deckId: deckId === '' ? null : deckId, defaultDeckName })
      const deckName = decks?.find((deck) => deck.id === result.deckId)?.name ?? defaultDeckName
      if (result.added > 0) toast.add({ title: t('story.words.added', { count: result.added, deck: deckName }), type: 'success' })
      if (result.duplicates.length > 0) {
        toast.add({ title: t('story.words.duplicates', { count: result.duplicates.length, words: result.duplicates.join(', '), deck: deckName }), type: 'info' })
      }
      return true
    } catch (error) {
      log.error('story words not added', { error: error instanceof Error ? error.message : String(error) })
      toast.add({ title: t('story.words.failed'), type: 'error', priority: 'high' })
      return false
    } finally {
      setBusy(false)
    }
  }, [database, deckId, decks, defaultDeckName, ownerId, pair, t, toast, words])

  return {
    isAvailable: pair !== null && ownerId !== null,
    words,
    decks,
    deckId,
    defaultDeckName,
    busy,
    open: useCallback((next: readonly StoryWord[]) => setWords(next), []),
    close: useCallback(() => setWords(null), []),
    setDeckId,
    submit,
  }
}
