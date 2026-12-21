import assert from 'node:assert/strict'
import { test } from 'node:test'

import { EBOOK_1_ID, EBOOK_CHAPTER_1_ID, ebooksSeed } from './ebooks-seed.mjs'
import { seedStatements } from './verify-screen.mjs'

test('ebooksSeed populates published series, books, chapters, revisions, translations, and pending audio', () => {
  const statements = ebooksSeed()
  assert.ok(statements.some(([sql]) => sql.includes('INTO ebook_series')))
  assert.ok(statements.some(([sql]) => sql.includes('INTO ebooks')))
  assert.ok(statements.some(([sql]) => sql.includes('INTO ebook_chapters')))
  assert.ok(statements.some(([sql]) => sql.includes('INTO ebook_chapter_revisions')))
  assert.ok(statements.some(([sql]) => sql.includes('INTO ebook_audio_tracks')))
  const corpus = JSON.stringify(statements)
  assert.ok(corpus.includes(EBOOK_1_ID))
  assert.ok(corpus.includes(EBOOK_CHAPTER_1_ID))
})

test('seedStatements resolves --seed ebooks', () => {
  assert.deepEqual(seedStatements({ seed: 'ebooks' }), ebooksSeed())
})
