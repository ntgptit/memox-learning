import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Facts README.md, AGENTS.md and CLAUDE.md state about the repo that a reader cannot tell are stale: the pnpm major and the paths they name.
// Run by `pnpm test:scripts` (scripts/doc-facts.test.mjs); defect 2026-12-12-source-of-truth-docs-drift.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DOCS = ['README.md', 'AGENTS.md', 'CLAUDE.md']
const ROOTS = '(?:apps|docs|supabase|scripts|tools|powersync)/'
/** Paths named on purpose although absent: a git-ignored local override and a folder agents must not create. */
const ABSENT_ON_PURPOSE = new Set(['apps/web/.env.development.local', 'docs/superpowers/'])

export function docFactProblems({ docs, packageManager, exists, absentOnPurpose = ABSENT_ON_PURPOSE }) {
  const problems = []
  const pinned = /^pnpm@(\d+)/.exec(packageManager)?.[1]
  for (const [name, text] of Object.entries(docs)) {
    for (const [, major] of text.matchAll(/\bpnpm (\d+)\b/g)) {
      if (major !== pinned) problems.push(`${name}: pnpm ${major} but packageManager is pnpm@${pinned}`)
    }
    const links = [...text.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)].map((match) => match[1]).filter((target) => !/^[a-z]+:/.test(target))
    const named = [...text.matchAll(new RegExp('`(' + ROOTS + '[^`*<>{}| ]*)`', 'g'))].map((match) => match[1])
    for (const path of new Set([...links, ...named])) {
      if (!absentOnPurpose.has(path) && !exists(path)) problems.push(`${name}: ${path} does not exist`)
    }
  }
  return problems
}

export function repoDocProblems(root = ROOT, absentOnPurpose = ABSENT_ON_PURPOSE) {
  const docs = Object.fromEntries(DOCS.map((name) => [name, readFileSync(resolve(root, name), 'utf8')]))
  const { packageManager } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
  return docFactProblems({ docs, packageManager, exists: (path) => existsSync(resolve(root, path)), absentOnPurpose })
}
