import { describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { EXAM_VOCAB_DECK_NAME, lookupExamTerm, readExamVocabDecks, readExamVocabulary, saveExamTermToDeck } from './exam-vocab-bridge'

const USER = 'user-1'

const words = [
  { term: '학교', meaning: 'trường học', example: null },
  { term: '가다', meaning: 'đi', example: null },
]

function device(linked: boolean) {
  const database = new SqliteTestDatabase(localSchemaSql())
  const run = (sql: string, ...parameters: unknown[]) => database.raw.prepare(sql).run(...(parameters as never[]))
  run(`INSERT INTO languages (id, code, name) VALUES ('7', 'ko', 'Korean'), ('9', 'vi', 'Vietnamese')`)
  run(`INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, created_at) VALUES ('box-0', 0, 0, 0, '2026-01-01')`)
  run(`INSERT INTO curated_decks (id, first_language_id, second_language_id, first_name) VALUES ('curated-1', 7, 9, 'TOPIK words')`)
  run(`INSERT INTO curated_cards (id, deck_id, position, first_text, second_text, first_example) VALUES ('c1', 'curated-1', 1, '학교', 'trường học', '학교에 가요.'), ('c2', 'curated-1', 2, '가다', 'đi', NULL)`)
  run(`INSERT INTO exams (id, vocabulary_deck_id) VALUES ('exam-1', ?)`, linked ? 'curated-1' : null)
  run(`INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at) VALUES ('version-1', 'exam-1', 1, 'scale-1', 1, 1, 60, '2026-11-01')`)
  const count = (sql: string) => (database.raw.prepare(sql).get() as { n: number }).n
  return { database, count }
}

describe('exam vocabulary bridge', () => {
  it('looks a tapped word up in the exam word list, ignoring punctuation, case and a particle ending', () => {
    expect(lookupExamTerm(' 학교, ', words)).toEqual({ term: '학교', meaning: 'trường học', found: true })
    expect(lookupExamTerm('학교에', words)).toEqual({ term: '학교', meaning: 'trường học', found: true })
    expect(lookupExamTerm('바다', words)).toEqual({ term: '바다', meaning: '', found: false })
    expect(lookupExamTerm('  ', words).found).toBe(false)
  })

  it('reads the linked word list with its language pair, and falls back to Korean and Vietnamese', async () => {
    const linked = device(true)
    const list = await readExamVocabulary(linked.database, 'version-1')
    expect(list.words.map((word) => word.term)).toEqual(['학교', '가다'])
    expect(list.pair).toEqual({ firstLanguageId: 7, secondLanguageId: 9 })
    const plain = device(false)
    expect(await readExamVocabulary(plain.database, 'version-1')).toEqual({ words: [], pair: { firstLanguageId: 7, secondLanguageId: 9 } })
  })

  it('creates the default exam deck once, saves the term with its context sentence and skips a duplicate', async () => {
    const { database, count } = device(true)
    const pair = { firstLanguageId: 7, secondLanguageId: 9 }
    const first = await saveExamTermToDeck(database, USER, { term: '학교', meaning: 'trường học', contextSentence: ' 학교에 가요. ', pair })
    expect(first.status).toBe('created')
    expect(count(`SELECT count(*) AS n FROM decks WHERE first_name = '${EXAM_VOCAB_DECK_NAME}'`)).toBe(1)
    expect(count(`SELECT count(*) AS n FROM card_sides WHERE side = 'first' AND text = '학교' AND example = '학교에 가요.'`)).toBe(1)
    const again = await saveExamTermToDeck(database, USER, { term: ' 학교 ', meaning: 'trường', pair })
    expect(again).toEqual({ status: 'already_exists', deckId: first.deckId })
    const second = await saveExamTermToDeck(database, USER, { term: '가다', meaning: '', pair })
    expect(second).toEqual({ status: 'created', deckId: first.deckId })
    expect(count('SELECT count(*) AS n FROM decks')).toBe(1)
    expect(count('SELECT count(*) AS n FROM cards')).toBe(2)
    expect(await readExamVocabDecks(database, pair)).toEqual([{ id: first.deckId, name: EXAM_VOCAB_DECK_NAME }])
  })
})
