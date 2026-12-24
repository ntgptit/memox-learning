// The interface text size of a verify-screen run (`--text-size sm|md|lg`, R2-0 of the M24 home review round 2): the run puts the size where the app
// reads it, so the page is the one a learner who chose that size in Settings → Appearance sees.
//   - index.html applies `sb.appearance` (apps/web/src/shared/lib/appearance-cache.ts) before the first paint: an init script writes it.
//   - Signed in, PreferencesBridge (apps/web/src/app/providers/preferences-bridge.tsx) rewrites the size from user_preferences, and a missing row
//     reads as the "md" default; so the row is written too, with the id the app's preferences repository gives it.
import { createHash } from 'node:crypto'

/** TEXT_SIZES of apps/web/src/shared/lib/text-size.ts; verify-screen-text-size.test.mjs keeps the two equal. */
export const TEXT_SIZES = ['sm', 'md', 'lg']
const TEXT_SIZE_KEY = 'appearance.text_size'
/** apps/web/src/shared/lib/ids.ts STUDYBLOOM_ID_NAMESPACE. */
const ID_NAMESPACE = '6f1d2c4e-8b3a-4e57-9c1f-2a7b5d9e0c13'

/** nameBasedId of apps/web/src/shared/lib/ids.ts: a version 5 UUID (SHA-1 of the namespace bytes then the name). */
export function nameBasedId(name, namespace = ID_NAMESPACE) {
  const bytes = createHash('sha1').update(Buffer.from(namespace.replace(/-/g, ''), 'hex')).update(Buffer.from(name, 'utf8')).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** The id of a learner's preference row (features/preferences/data/preferences-repository.ts): one row per owner and key on every device. */
export function preferenceRowId(ownerId, key) {
  return nameBasedId(`user_preferences:${ownerId}:${key}`)
}

/** The `sb.appearance` value for a size: theme "system" (the run sets the colour scheme) and Vietnamese, as a first start has them. */
export function appearanceCacheValue(size) {
  return JSON.stringify({ theme: 'system', locale: 'vi', textSize: size })
}

/** The statement that saves the size as the learner's preference (value is JSON text, as the repository stores it). */
export function textSizeStatements(ownerId, size, now = new Date().toISOString()) {
  return [[
    'INSERT OR REPLACE INTO user_preferences (id, owner_id, key, value, changed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [preferenceRowId(ownerId, TEXT_SIZE_KEY), ownerId, TEXT_SIZE_KEY, JSON.stringify(size), now, now, now],
  ]]
}

/** Init script (runs in the page before the app): writes the appearance cache, keeping a theme already cached. */
export function installTextSize(value) {
  try {
    const next = JSON.parse(value)
    const cached = JSON.parse(localStorage.getItem('sb.appearance') || 'null')
    if (cached && typeof cached === 'object') Object.assign(next, { theme: cached.theme ?? next.theme, locale: cached.locale ?? next.locale })
    localStorage.setItem('sb.appearance', JSON.stringify(next))
  } catch {
    // No storage: the page keeps the default size.
  }
}
