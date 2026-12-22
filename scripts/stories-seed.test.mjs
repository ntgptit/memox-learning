import assert from 'node:assert/strict'
import { test } from 'node:test'

import { storiesSeed, storyId, TRAIN_CHAPTER_3 } from './stories-seed.mjs'
import { seedStatements } from './verify-screen.mjs'

const rows = (statements, table) => statements.filter(([sql]) => sql.startsWith(`INSERT INTO ${table} `))

test('the stories seed puts six of eight stories in the library, with unique ids', () => {
  const statements = storiesSeed()
  assert.equal(rows(statements, 'stories').length, 8)
  assert.equal(rows(statements, 'user_story_library').length, 6)
  const ids = statements.flatMap(([sql, values]) => (sql.startsWith('INSERT INTO') && values.length > 0 ? [`${sql.split(' ')[2]}:${values[0]}`] : []))
  assert.equal(new Set(ids).size, ids.length)
})

test('every marked word of the seed covers its word in the paragraph', () => {
  const statements = storiesSeed()
  const bodies = new Map(rows(statements, 'story_paragraphs').map(([, values]) => [values[0], JSON.parse(values[3]).text]))
  const terms = rows(statements, 'story_glossary_terms')
  assert.ok(terms.length >= 5)
  for (const [, values] of terms) {
    assert.equal(values[2], TRAIN_CHAPTER_3)
    assert.ok(values[3] >= 0, `offset of ${values[0]}`)
    assert.ok(bodies.get(values[1]).length >= values[3] + values[4])
  }
  assert.equal(storyId(1), '00000000-0000-4000-8000-000000000501')
})

test('verify-screen --seed stories runs the stories seed', () => {
  assert.deepEqual(seedStatements({ seed: 'stories' }), storiesSeed())
})

test('the comment RPC answers count paragraph 2 and list its comments', async () => {
  const { storiesRpcAnswer } = await import('./stories-seed.mjs')
  assert.equal(storiesRpcAnswer('fc_stories_count_chapter_comments').find((row) => row.paragraph_id === `${TRAIN_CHAPTER_3}:p2`).comment_count, 7)
  assert.equal(storiesRpcAnswer('fc_stories_list_comments').items.length, 3)
  assert.deepEqual(storiesRpcAnswer('fc_stories_get_chapter', {}, 'empty'), { paragraphs: [] })
  assert.equal(storiesRpcAnswer('fc_other'), undefined)
})
