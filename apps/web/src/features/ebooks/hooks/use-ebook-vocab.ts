import type { EbookVocabRef } from '@memox/ebook-templates/renderer'
import { useCallback, useState } from 'react'

import { useAuth } from '@/features/auth'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import {
  EBOOK_VOCAB_DECK_TABLES,
  readPersonalVocabDecks,
  saveEbookVocabToDeck,
  type EbookVocabPair,
  type PersonalVocabDeck,
} from '../data/ebook-vocab-cards'

export interface UseEbookVocabResult {
  activeVocab: EbookVocabRef | null
  savedVocabKeys: ReadonlySet<string>
  personalDecks: PersonalVocabDeck[]
  vocabSaving: boolean
  onOpenVocab: (entry: EbookVocabRef) => void
  onCloseVocab: () => void
  onSaveVocab: (deckId: string | null) => void
}

export function useEbookVocab(
  bookTitle: string | null,
  pair: EbookVocabPair | null,
): UseEbookVocabResult {
  const t = useT()
  const toast = useToast()
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null

  const [activeVocab, setActiveVocab] = useState<EbookVocabRef | null>(null)
  const [savedVocabKeys, setSavedVocabKeys] = useState<Set<string>>(() => new Set())
  const [vocabSaving, setVocabSaving] = useState(false)

  const loadDecks = useCallback(
    (db: LocalDatabase) => (pair === null ? Promise.resolve([] as PersonalVocabDeck[]) : readPersonalVocabDecks(db, pair)),
    [pair],
  )
  const decksRead = useLiveRead(
    pair === null ? null : database,
    loadDecks,
    EBOOK_VOCAB_DECK_TABLES,
    100,
    pair === null ? null : `${String(pair.firstLanguageId)}:${String(pair.secondLanguageId)}`,
  )
  const personalDecks = decksRead.status === 'ready' ? decksRead.data : []

  const onSaveVocab = useCallback(
    (deckId: string | null) => {
      if (database === null || userId === null || activeVocab === null || pair === null || bookTitle === null || vocabSaving) {
        return
      }
      setVocabSaving(true)
      const defaultDeckName = t('ebooks.vocab.defaultDeck', { title: bookTitle })
      void saveEbookVocabToDeck(database, {
        ownerId: userId,
        deckId,
        defaultDeckName,
        pair,
        term: activeVocab.term,
        romanization: activeVocab.romanization,
        meaning: activeVocab.meaning,
      })
        .then(({ duplicate }) => {
          setSavedVocabKeys((prev) => new Set(prev).add(activeVocab.vocabId))
          toast.add({
            title: t(duplicate ? 'ebooks.vocab.alreadySaved' : 'ebooks.vocab.saved', { term: activeVocab.term }),
            type: duplicate ? 'info' : 'success',
          })
          setActiveVocab(null)
        })
        .catch(() => {
          toast.add({ title: t('ebooks.vocab.saveError'), type: 'error', priority: 'high' })
        })
        .finally(() => {
          setVocabSaving(false)
        })
    },
    [activeVocab, bookTitle, database, pair, t, toast, userId, vocabSaving],
  )

  return {
    activeVocab,
    savedVocabKeys,
    personalDecks,
    vocabSaving,
    onOpenVocab: setActiveVocab,
    onCloseVocab: () => setActiveVocab(null),
    onSaveVocab,
  }
}
