import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { contextOptions, viewportFor } from './browser-check.mjs'
import { parseArgs } from './verify-screen.mjs'
import { appearanceCacheValue, preferenceRowId, TEXT_SIZES, textSizeStatements } from './verify-screen-text-size.mjs'

// R2-0 (M24 review round 2): the fold budget is measured at 360 × 640 as well as 360 × 800, and every probe at the "Lớn" text size.

test('a phone height of 640 is an option; the reference windows stay as they were', () => {
  assert.deepEqual(viewportFor(360), { width: 360, height: 800 })
  assert.deepEqual(viewportFor(360, { phoneHeight: 640 }), { width: 360, height: 640 })
  // A desktop width keeps its height whatever the phone height asked.
  assert.deepEqual(viewportFor(1440, { phoneHeight: 640 }), { width: 1440, height: 900 })
  assert.deepEqual(contextOptions({ width: 360, phoneHeight: 640 }).viewport, { width: 360, height: 640 })
  assert.equal('phoneHeight' in contextOptions({ width: 360, phoneHeight: 640 }), false)
  assert.equal(parseArgs(['--route', '/study']).phoneHeight, 800)
  assert.equal(parseArgs(['--route', '/study', '--phone-height', '640']).phoneHeight, 640)
  assert.throws(() => parseArgs(['--route', '/study', '--phone-height', '500']), /--phone-height takes 640 or 800/)
})

test('--text-size takes every size of Settings → Appearance; none leaves the app as it is', () => {
  const app = readFileSync(new URL('../apps/web/src/shared/lib/text-size.ts', import.meta.url), 'utf8')
  const sizes = [...app.match(/TEXT_SIZES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((match) => match[1])
  assert.deepEqual(TEXT_SIZES, sizes, 'a size a learner can choose and the tool cannot measure ships unmeasured (sổ lỗi 2026-12-24-large-text-level-unmeasured-cuts-titles)')
  for (const size of sizes) assert.equal(parseArgs(['--route', '/study', '--text-size', size]).textSize, size)
  assert.equal(parseArgs(['--route', '/study']).textSize, '')
  assert.throws(() => parseArgs(['--route', '/study', '--text-size', 'huge']), /--text-size takes sm, md or lg/)
})

test('the text size goes where the app reads it: the appearance cache, and the learner\'s preference row', () => {
  // index.html reads sb.appearance before the first paint (shared/lib/appearance-cache.ts: a theme, a locale and the size).
  assert.deepEqual(JSON.parse(appearanceCacheValue('lg')), { theme: 'system', locale: 'vi', textSize: 'lg' })
  // Signed in, PreferencesBridge rewrites the size from user_preferences (the "md" default when the row is missing), so the row is written too,
  // with the id the app's preferences repository gives it: nameBasedId(`user_preferences:${owner}:${key}`), a version 5 UUID.
  const owner = '00000000-0000-4000-8000-000000000001'
  const id = preferenceRowId(owner, 'appearance.text_size')
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  // Computed with apps/web/src/shared/lib/ids.ts nameBasedId on this owner and key (vitest, 2026-12-11).
  assert.equal(id, PREFERENCE_ROW_ID)
  const [[sql, params]] = textSizeStatements(owner, 'lg', '2026-12-11T00:00:00.000Z')
  assert.match(sql, /^INSERT OR REPLACE INTO user_preferences \(id, owner_id, key, value, changed_at, created_at, updated_at\)/)
  assert.deepEqual(params, [id, owner, 'appearance.text_size', '"lg"', '2026-12-11T00:00:00.000Z', '2026-12-11T00:00:00.000Z', '2026-12-11T00:00:00.000Z'])
})

const PREFERENCE_ROW_ID = 'ea4d5865-913f-5d2a-9dee-5d7ea3a0d91a'
