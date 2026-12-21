import { useCallback, useState } from 'react'

import { useAuth } from '@/features/auth'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'

import {
  EXAM_VOCAB_TABLES,
  lookupExamTerm,
  readExamVocabDecks,
  readExamVocabulary,
  saveExamTermToDeck,
  type ExamTermLookup,
  type ExamVocabDeck,
  type ExamVocabPair,
  type ExamWord,
  type SaveExamTermResult,
} from '../data/exam-vocab-bridge'

export interface SaveToSrsInput {
  term: string
  meaning: string
  contextSentence?: string | null
  deckId?: string | null
}

export interface VocabBridge {
  status: 'loading' | 'error' | 'ready'
  words: readonly ExamWord[]
  pair: ExamVocabPair | null
  decks: readonly ExamVocabDeck[]
  saving: boolean
  lookup: (word: string) => ExamTermLookup
  saveToSrs: (input: SaveToSrsInput) => Promise<SaveExamTermResult | null>
}

interface VocabState {
  words: ExamWord[]
  pair: ExamVocabPair | null
  decks: ExamVocabDeck[]
}

const EMPTY: VocabState = { words: [], pair: null, decks: [] }

export function useVocabBridge(versionId: string | null): VocabBridge {
  const t = useT()
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null
  const [saving, setSaving] = useState(false)

  const load = useCallback(
    async (db: LocalDatabase): Promise<VocabState> => {
      if (versionId === null) return EMPTY
      const list = await readExamVocabulary(db, versionId)
      return { ...list, decks: list.pair === null ? [] : await readExamVocabDecks(db, list.pair) }
    },
    [versionId],
  )
  const read = useLiveRead(versionId === null ? null : database, load, EXAM_VOCAB_TABLES, 100, versionId)
  const data = read.status === 'ready' ? read.data : EMPTY

  const lookup = useCallback((word: string) => lookupExamTerm(word, data.words), [data.words])

  const saveToSrs = useCallback(
    async (input: SaveToSrsInput) => {
      if (database === null || userId === null || data.pair === null) return null
      setSaving(true)
      try {
        return await saveExamTermToDeck(database, userId, { ...input, pair: data.pair, deckName: t('exam.vocab.defaultDeck') })
      } finally {
        setSaving(false)
      }
    },
    [database, userId, data.pair, t],
  )

  return { status: versionId === null ? 'ready' : read.status, words: data.words, pair: data.pair, decks: data.decks, saving, lookup, saveToSrs }
}
