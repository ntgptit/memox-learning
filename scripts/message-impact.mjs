/**
 * Message ids as the unit of change of the message catalogue (used by scripts/unit-affected.mjs).
 *
 * Every component test renders through tests/render.tsx, which hands the whole catalogue (MESSAGES) to t(). Followed by export name, one changed
 * entry of an area file (apps/web/src/l10n/messages/<area>.ts) therefore ran nearly every component test (shell.ts alone reached 170 tests in the
 * 24.N5 merge). An entry only changes what the files that name its id show, so for an area file whose diff only adds, removes or rewrites entries:
 *   1. the ids of those entries (changedMessageIds);
 *   2. the files that name one of them (messageUsers) are followed by name like any changed file, through every importer, the providers included
 *      (a toast mounted by the render helper reaches every test behind it);
 *   3. the area file itself is followed by name too, but not through CATALOGUE_PROVIDERS: what reads the catalogue in any other way (the parity
 *      test of messages.test.ts, nav-map, help topics) still runs.
 * Any other changed line (the opening line of a locale block, the second line of an entry written over two) falls back to the export walk,
 * through the providers, as before. Known limit, shared with scripts/unused-messages.mjs: an id built by a suffix concatenation
 * (`base + '.title'`) is not seen as used; the full suite (`pnpm gate --all`) still runs its tests.
 */
import { referencesOf } from './unused-messages.mjs'

export const MESSAGE_AREA = /^apps\/web\/src\/l10n\/messages\/[\w-]+\.ts$/

/** The files that hand the whole catalogue to t(): the provider of the app and the render helper of the tests. */
export const CATALOGUE_PROVIDERS = ['apps/web/src/app/providers/app-providers.tsx', 'apps/web/tests/render.tsx']

const ENTRY = /^\s+'([^']+)':/

/** The ids of the entries a zero-context diff of an area file adds, removes or rewrites, in order; null when it changes any other line. */
export function changedMessageIds(diff) {
  const ids = new Set()
  let inHunk = false
  for (const line of diff.split('\n')) {
    if (line.startsWith('@@')) inHunk = true
    if (!inHunk || !/^[+-]/.test(line)) continue
    const text = line.slice(1)
    if (text.trim() === '' || /^\s*\/\//.test(text)) continue
    const id = ENTRY.exec(text)?.[1]
    if (id === undefined) return null
    ids.add(id)
  }
  return [...ids]
}

const fileOf = (where) => where.slice(0, where.lastIndexOf(':'))

/**
 * The files of `sources` (Map path → text) that name one of `ids`, in the order of `sources`: written as a string, built by a template or a
 * concatenation whose fixed text can make it, or, for a template with no fixed text inside t(), any id. Area files are left out.
 */
export function messageUsers(ids, sources) {
  const files = [...sources].filter(([path]) => !MESSAGE_AREA.test(path)).map(([path, text]) => ({ path, text }))
  const { literals, patterns, opaque } = referencesOf(files)
  const users = new Set(opaque.map(({ where }) => fileOf(where)))
  for (const id of ids) {
    for (const path of literals.get(id) ?? []) users.add(path)
    for (const pattern of patterns) if (pattern.regex.test(id)) users.add(fileOf(pattern.where))
  }
  return files.map(({ path }) => path).filter((path) => users.has(path))
}
