import assert from 'node:assert/strict'
import test from 'node:test'

import { parseCliArgs, parseEnvContent, selectDeployTargets } from './deploy_covers.mjs'

test('parseEnvContent parses keys, comments, and quoted values', () => {
  const parsed = parseEnvContent(`
    # comment
    ADMIN_TEST_EMAIL=admin@example.com
    ADMIN_TEST_PASSWORD="p@ss=word"
    EXTRA='single'
  `)
  assert.deepEqual(parsed, {
    ADMIN_TEST_EMAIL: 'admin@example.com',
    ADMIN_TEST_PASSWORD: 'p@ss=word',
    EXTRA: 'single',
  })
})

test('parseCliArgs parses deploy flags and rejects invalid --kind', () => {
  const args = parseCliArgs([
    '--config',
    'covers.json',
    '--dir',
    '.verify-screen/out',
    '--kind',
    'story',
    '--only',
    'a, b',
    '--dry-run',
  ])
  assert.equal(args.config, 'covers.json')
  assert.equal(args.dir, '.verify-screen/out')
  assert.equal(args.kind, 'story')
  assert.deepEqual(args.only, ['a', 'b'])
  assert.equal(args.dryRun, true)

  assert.throws(() => parseCliArgs(['--kind', 'invalid']), /--kind/)
  assert.throws(() => parseCliArgs(['--bogus']), /Unknown flag/)
})

test('selectDeployTargets filters by kind, only, and skips unmapped seed entries', () => {
  const cfg = {
    items: [
      { slug: 'ebook-1', ebookSlug: 'korean-general-book-1', kind: 'book', title: 'Book 1' },
      { slug: 'story-seed-only', kind: 'story', title: 'Seed only (no storyId)' },
      { slug: 'story-live-1', storyId: '00000000-0000-4000-8000-000000000001', kind: 'story', title: 'Live Story 1' },
    ],
  }

  const all = selectDeployTargets(cfg)
  assert.deepEqual(
    all.map((t) => t.slug),
    ['ebook-1', 'story-live-1'],
  )

  const storiesOnly = selectDeployTargets(cfg, { kind: 'story' })
  assert.deepEqual(
    storiesOnly.map((t) => t.slug),
    ['story-live-1'],
  )

  const filtered = selectDeployTargets(cfg, { only: ['ebook-1'] })
  assert.deepEqual(
    filtered.map((t) => t.slug),
    ['ebook-1'],
  )
})
