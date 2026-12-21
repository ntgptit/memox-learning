#!/usr/bin/env node
/**
 * Runs only the Playwright specs affected by the current git diff.
 *
 *   pnpm e2e:affected                  specs affected vs origin/main (committed + working tree + untracked)
 *   pnpm e2e:affected --list           print the plan, run nothing
 *   pnpm e2e:affected --base <ref>     compare with another base
 *   pnpm e2e:affected -- --project=mobile   everything after `--` goes to `playwright test`
 *   pnpm e2e:affected --gate           merge gate: when no spec is affected, still run `pnpm build`
 *                                      (Playwright's web server builds the app whenever specs run)
 *
 * The file -> spec mapping lives in apps/web/e2e/affected.json:
 *   features   src/features/<name> -> spec globs
 *   paths      other app files (screens in app/, routes/) -> feature names; a rule that names one file exactly
 *              (no wildcard) decides for that file alone, before runAll and before its feature directory
 *   inspect    files read at diff level (a key may be a glob): e2e helpers by changed helper, the message files
 *              of src/l10n/messages/ by changed text
 *   generated  generated files that follow their sources
 *   runAll     files that can affect every screen
 * Anything the mapping does not recognise under apps/web runs the whole suite, so a missing rule
 * costs time, never coverage.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { commandSpec } from './spawn-command.mjs'

const ROOT =resolve(dirname(fileURLToPath(import.meta.url)), '..')
const WEB = 'apps/web'
const E2E_DIR = `${WEB}/e2e`
const FEATURE_PATH = new RegExp(`^${WEB}/src/features/([^/]+)/`)
const SPEC_PATH = new RegExp(`^${E2E_DIR}/[^/]+\\.spec\\.ts$`)

const DECLARATION = /^(?:export\s+)?(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/
const IGNORABLE_LINE = /^\s*(?:$|\/\/|\/\*|\*)/
const CLOSING_LINE = /^[}\])]/
const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/
const MESSAGE_LINE = /^'[^']+':\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"),?$/
const STRING_LITERAL = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g
const REGEX_LITERAL = /(?<![\w$)\]])\/((?:[^/\\\n]|\\.)+)\/[dgimsuyv]*/g
const LOCALE_SECTION = /^(?:export )?const (\w+)\b[^=]*=\s*\{/
const LOCALE_SWITCH = /'ui\.locale'/
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g
const LINE_COMMENT = /(^|\s)\/\/.*$/gm
const TEST_TITLE = /(\b(?:test|describe|step)(?:\.\w+)*\(\s*)(['"`])(?:(?!\2)[^\\]|\\.)*\2/g
const TEXT_SEPARATOR = /[\n·:;,.!?…()"'«»“”—–/]/
const MIN_TEXT = 3
const WORD_CHAR = /[\p{L}\p{N}_]/u

/** Converts a glob (`*`, `**`, `?`) to an anchored RegExp. */
export function globToRegExp(glob) {
  let source = ''
  for (let index = 0; index < glob.length; index += 1) {
    const char = glob[index]
    if (glob.startsWith('**/', index)) {
      source += '(?:.*/)?'
      index += 2
      continue
    }
    if (char === '*' && glob[index + 1] === '*') {
      source += '.*'
      index += 1
      continue
    }
    if (char === '*') {
      source += '[^/]*'
      continue
    }
    if (char === '?') {
      source += '[^/]'
      continue
    }
    source += char.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${source}$`)
}

function matchesAny(file, globs) {
  return globs.some((glob) => globToRegExp(glob).test(file))
}

function mentionsAny(text, names) {
  for (const name of names) {
    if (new RegExp(`(?<![\\w$])${name.replace(/\$/g, '\\$')}(?![\\w$])`).test(text)) return true
  }
  return false
}

/**
 * Splits a module into its top-level regions `{ name, start, end }` (1-based, inclusive).
 * `name` is null for imports, `declare global` and other top-level statements.
 */
export function topLevelRegions(source) {
  const lines = source.split('\n')
  const regions = []
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (/^\s/.test(line) || IGNORABLE_LINE.test(line) || CLOSING_LINE.test(line)) continue
    const previous = regions.at(-1)
    if (previous !== undefined) previous.end = index
    regions.push({ name: DECLARATION.exec(line)?.[1] ?? null, start: index + 1, end: lines.length })
  }
  return regions
}

/** Line ranges `{ oldStart, oldCount, newStart, newCount }` of a zero-context unified diff. */
export function parseHunks(diff) {
  const hunks = []
  for (const line of diff.split('\n')) {
    const match = HUNK.exec(line)
    if (match === null) continue
    hunks.push({
      oldStart: Number(match[1]),
      oldCount: Number(match[2] ?? 1),
      newStart: Number(match[3]),
      newCount: Number(match[4] ?? 1),
    })
  }
  return hunks
}

/** Adds every top-level declaration of `source` that uses one of `names`, until nothing new is found. */
function addDependents(names, source) {
  const lines = source.split('\n')
  const regions = topLevelRegions(source).filter((region) => region.name !== null)
  let grew = true
  while (grew) {
    grew = false
    for (const region of regions) {
      if (names.has(region.name)) continue
      if (!mentionsAny(lines.slice(region.start - 1, region.end).join('\n'), names)) continue
      names.add(region.name)
      grew = true
    }
  }
}

/**
 * Names of the top-level declarations a diff touches in a helper module (old and new side), plus
 * the declarations that use them. Comment-only and blank lines do not count. `reason` is set when
 * the diff touches code outside a declaration (imports, globals), which may affect every caller.
 */
export function changedDeclarations({ diff, oldSource, newSource }) {
  const hunks = parseHunks(diff)
  const sides = [
    { source: oldSource, ranges: hunks.map((hunk) => [hunk.oldStart, hunk.oldCount]) },
    { source: newSource, ranges: hunks.map((hunk) => [hunk.newStart, hunk.newCount]) },
  ]
  const names = new Set()
  for (const side of sides) {
    const lines = side.source.split('\n')
    const regions = topLevelRegions(side.source)
    for (const [start, count] of side.ranges) {
      for (let number = start; number < start + count; number += 1) {
        if (IGNORABLE_LINE.test(lines[number - 1] ?? '')) continue
        const region = regions.find((candidate) => candidate.start <= number && number <= candidate.end)
        if (region === undefined || region.name === null) {
          return { names: [], reason: `line ${number} is outside a helper` }
        }
        names.add(region.name)
      }
    }
  }
  addDependents(names, newSource)
  return { names: [...names].sort(), reason: '' }
}

/** Name of the locale object (`const vi = {`) that contains line `number` (1-based) of `lines`. */
function localeAt(lines, number) {
  let locale = ''
  for (let index = 0; index < number && index < lines.length; index += 1) {
    const match = LOCALE_SECTION.exec(lines[index])
    if (match !== null) locale = match[1]
  }
  return locale
}

/**
 * Texts `{ text, locale }` of the message lines a diff adds or removes. Added texts count too: a new
 * label can make an existing selector ambiguous. `sourceLocale` is the first locale of the module.
 * `reason` is set when the diff changes anything but message lines.
 */
export function changedMessageTexts({ diff, oldSource, newSource }) {
  const oldLines = oldSource.split('\n')
  const newLines = newSource.split('\n')
  const sourceLocale = LOCALE_SECTION.exec(newLines.find((line) => LOCALE_SECTION.test(line)) ?? '')?.[1] ?? ''
  const texts = []
  let oldNumber = 0
  let newNumber = 0
  for (const line of diff.split('\n')) {
    const hunk = HUNK.exec(line)
    if (hunk !== null) {
      oldNumber = Number(hunk[1])
      newNumber = Number(hunk[3])
      continue
    }
    if (oldNumber === 0 || !/^[+-]/.test(line)) continue
    const removed = line.startsWith('-')
    const number = removed ? oldNumber : newNumber
    if (removed) oldNumber += 1
    if (!removed) newNumber += 1
    const content = line.slice(1).trim()
    if (content === '') continue
    const literal = MESSAGE_LINE.exec(content)?.[1]
    if (literal === undefined) return { texts: [], sourceLocale, reason: `not a message line: ${content.slice(0, 60)}` }
    const locale = localeAt(removed ? oldLines : newLines, number)
    texts.push({ text: literal.slice(1, -1).replace(/\\(.)/g, '$1'), locale })
  }
  return { texts, sourceLocale, reason: '' }
}

/** Literal parts of an ICU message, split at arguments and punctuation, lower-cased. */
export function messageSegments(text) {
  const literal = text
    .replace(/\{\s*\w+\s*(?:,\s*\w+\s*)?\}/g, '\n')
    .replace(/\{\s*\w+\s*,\s*(?:plural|select|selectordinal)\s*,/g, '\n')
    .replace(/[\w=]+\s*\{/g, '\n')
    .replace(/[{}#]/g, '\n')
  return splitText(literal, TEXT_SEPARATOR)
}

/** String literals, template pieces and regex literal pieces of a spec, lower-cased; comments and test titles are skipped. */
export function specFragments(source) {
  const fragments = []
  const code = source.replace(BLOCK_COMMENT, '').replace(LINE_COMMENT, '$1').replace(TEST_TITLE, '$1')
  for (const match of code.matchAll(STRING_LITERAL)) {
    const text = match[1] ?? match[2] ?? match[3] ?? ''
    fragments.push(...splitText(text.replace(/\\(.)/g, '$1'), /\$\{[^}]*\}/))
  }
  for (const match of code.matchAll(REGEX_LITERAL)) {
    const body = match[1].replace(/\\[dDsSwWbB]/g, '\n').replace(/\\(.)/g, '$1')
    fragments.push(...splitText(body, /[\n^$.*+?()[\]{}|]/))
  }
  return fragments
}

function splitText(text, separator) {
  return text
    .split(separator)
    .map((part) => part.trim().toLocaleLowerCase())
    .filter((part) => [...part].length >= MIN_TEXT)
}

/**
 * True when `phrase` equals `text` or, having several words, appears in it on word boundaries.
 * A single word only counts on equality: "thẻ", "status" or "name" sit in labels and code alike.
 */
function containsPhrase(text, phrase) {
  if (text === phrase) return true
  if (!/\s/.test(phrase)) return false
  for (let index = text.indexOf(phrase); index !== -1; index = text.indexOf(phrase, index + 1)) {
    const before = text[index - 1] ?? ' '
    const after = text[index + phrase.length] ?? ' '
    if (!WORD_CHAR.test(before) && !WORD_CHAR.test(after)) return true
  }
  return false
}

function sharesText(fragments, segments) {
  for (const fragment of fragments) {
    for (const segment of segments) {
      if (containsPhrase(fragment, segment) || containsPhrase(segment, fragment)) return true
    }
  }
  return false
}

function specsMatching(specSources, predicate) {
  const specs = []
  for (const [spec, source] of Object.entries(specSources)) {
    if (predicate(source)) specs.push(spec)
  }
  return specs
}

function selectByHelpers(change, specSources) {
  const { names, reason } = changedDeclarations(change)
  if (reason !== '') return { reason, specs: [], note: '' }
  const specs = specsMatching(specSources, (source) => mentionsAny(source, names))
  return { reason: '', specs, note: `helpers ${names.join(', ') || '(none)'}` }
}

/**
 * Declarations of a helper module whose strings share text with `segments`, plus their dependents.
 * `reason` is set when the text sits outside a declaration.
 */
function helpersSharingText(source, segments) {
  const lines = source.split('\n')
  const names = new Set()
  for (const region of topLevelRegions(source)) {
    if (!sharesText(specFragments(lines.slice(region.start - 1, region.end).join('\n')), segments)) continue
    if (region.name === null) return { names: [], reason: `text used at line ${region.start}, outside a helper` }
    names.add(region.name)
  }
  addDependents(names, source)
  return { names: [...names], reason: '' }
}

function selectByMessages(change, specSources, helperSources) {
  const { texts, sourceLocale, reason } = changedMessageTexts(change)
  if (reason !== '') return { reason, specs: [], note: '' }
  const segments = texts.filter((entry) => entry.locale === sourceLocale).flatMap((entry) => messageSegments(entry.text))
  // Specs run in the source locale; only a spec that switches locale can see the other texts.
  const otherSegments = texts.filter((entry) => entry.locale !== sourceLocale).flatMap((entry) => messageSegments(entry.text))
  const seesText = (source) => {
    const fragments = specFragments(source)
    if (sharesText(fragments, segments)) return true
    return LOCALE_SWITCH.test(source) && sharesText(fragments, otherSegments)
  }
  // Helpers select elements by text too: a spec calling such a helper is affected.
  const helperNames = []
  for (const [file, source] of Object.entries(helperSources)) {
    const helpers = helpersSharingText(source, segments)
    if (helpers.reason !== '') return { reason: `${file}: ${helpers.reason}`, specs: [], note: '' }
    helperNames.push(...helpers.names)
  }
  const specs = specsMatching(specSources, (source) => seesText(source) || mentionsAny(source, helperNames))
  return { reason: '', specs, note: `${texts.length} changed message line(s), helpers ${helperNames.sort().join(', ') || '(none)'}` }
}

const INSPECTORS = { helpers: selectByHelpers, messages: selectByMessages }

/** How a changed file is inspected: the `inspect` entry of its exact path, else of the first glob entry that matches it. */
export function inspectKindOf(file, inspect) {
  if (inspect[file] !== undefined) return inspect[file]
  const glob = Object.keys(inspect).find((key) => key.includes('*') && globToRegExp(key).test(file))
  return glob === undefined ? undefined : inspect[glob]
}

function inspectFile(kind, change, specSources, helperSources) {
  const inspector = INSPECTORS[kind]
  if (inspector === undefined) return { reason: `unknown inspector "${kind}"`, specs: [], note: '' }
  if (change === undefined) return { reason: 'diff not available', specs: [], note: '' }
  return inspector(change, specSources, helperSources)
}

function specsOfFeature(feature, specFiles, config) {
  const globs = config.features[feature]
  if (globs === undefined) return null
  return specFiles.filter((spec) => matchesAny(spec.replace(/^e2e\//, ''), globs))
}

function featuresOfPath(file, paths) {
  const features = new Set()
  for (const [glob, names] of Object.entries(paths)) {
    if (!globToRegExp(glob).test(file)) continue
    for (const name of names) features.add(name)
  }
  return [...features]
}

/**
 * Decides what to run. `changedFiles` are repo-relative paths, `specFiles` the specs under
 * apps/web/e2e (as `e2e/<name>.spec.ts`). `fileChanges` holds `{ diff, oldSource, newSource }` of
 * the changed files listed in `config.inspect`; `specSources` maps each spec to its source and
 * `helperSources` each 'helpers' module to its current source.
 * Returns { runAll, reason, specs, orphans, notes } where `reason` names the file that forced a
 * full run and `notes` explain the inspected files.
 */
export function selectSpecs({ changedFiles, specFiles, config, fileChanges = {}, specSources = {}, helperSources = {} }) {
  const featureGlobs = Object.values(config.features).flat()
  const orphans = specFiles.filter((spec) => !matchesAny(spec.replace(/^e2e\//, ''), featureGlobs))
  const inspect = config.inspect ?? {}
  const generated = config.generated ?? {}
  const paths = config.paths ?? {}
  const specs = new Set()
  const notes = []
  const runAll = (reason) => ({ runAll: true, reason, specs: [], orphans, notes })

  for (const file of changedFiles) {
    if (SPEC_PATH.test(file)) {
      const spec = file.slice(WEB.length + 1)
      if (specFiles.includes(spec)) specs.add(spec)
      continue
    }
    if (matchesAny(file, config.ignore)) continue

    const inspectKind = inspectKindOf(file, inspect)
    if (inspectKind !== undefined) {
      const result = inspectFile(inspectKind, fileChanges[file], specSources, helperSources)
      if (result.reason !== '') return runAll(`${file} (${result.reason})`)
      notes.push(`${file}: ${result.note} -> ${result.specs.length} spec(s)`)
      for (const spec of result.specs) specs.add(spec)
      continue
    }

    if (generated[file] !== undefined) {
      // A generated file is explained by its sources; alone it is an unexpected edit.
      if (changedFiles.some((other) => globToRegExp(generated[file]).test(other))) continue
      return runAll(`${file} (changed without ${generated[file]})`)
    }

    // A rule for exactly this file knows better than the rule of its directory (runAll or its feature).
    const hasOwnRule = paths[file] !== undefined
    if (!hasOwnRule && matchesAny(file, config.runAll)) return runAll(file)

    const feature = FEATURE_PATH.exec(file)?.[1]
    const features = feature === undefined || hasOwnRule ? featuresOfPath(file, paths) : [feature]
    if (features.length > 0) {
      for (const name of features) {
        // A feature without a rule is unknown territory: run everything rather than guess.
        const featureSpecs = specsOfFeature(name, specFiles, config)
        if (featureSpecs === null) return runAll(`${file} (feature "${name}" has no rule)`)
        for (const spec of featureSpecs) specs.add(spec)
      }
      continue
    }
    if (file.startsWith(`${WEB}/`)) return runAll(`${file} (not covered by affected.json)`)
  }

  if (specs.size > 0) for (const orphan of orphans) specs.add(orphan)
  return { runAll: false, reason: '', specs: [...specs].sort(), orphans, notes }
}

function gitText(args, cwd = ROOT) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

export function git(args, cwd = ROOT) {
  const output = gitText(args, cwd).trim()
  return output === '' ? [] : output.split('\n')
}

/**
 * Branches a work branch can target: the trunk, as fetched from origin first, then the local one. During M24 the integration branch
 * `rewrite/shadcn` was a candidate too; it left at 24.3, when the rewrite merged into main.
 */
export const BASE_CANDIDATES = ['origin/main', 'main']

/**
 * Picks the base to diff against. A named `requested` wins. Otherwise the candidate with the fewest commits between it and HEAD, because the branch
 * is built on that one: diffing against a far-away trunk lists thousands of files and widens the plan to the whole suite. Ties keep the order above.
 * Commits are counted from the merge base, found by deepening a shallow clone: after a `--depth=1` fetch of a branch that moved, its tip has no
 * parents in the clone and `candidate..HEAD` would count the whole history (defect 2026-12-10-gate-base-count-on-shallow-tip).
 */
export function resolveBase(requested, { cwd = ROOT, candidates = BASE_CANDIDATES } = {}) {
  if (requested !== undefined) return requested
  let best = null
  let bestAhead = Infinity
  for (const candidate of candidates) {
    try {
      git(['rev-parse', '--verify', '--quiet', candidate], cwd)
      const mergeBase = mergeBaseOf(candidate, cwd)
      if (mergeBase === null) continue
      const ahead = Number(gitText(['rev-list', '--count', `${mergeBase}..HEAD`], cwd).trim())
      if (Number.isFinite(ahead) && ahead < bestAhead) {
        best = candidate
        bestAhead = ahead
      }
    } catch {
      // Candidate missing: try the next one.
    }
  }
  return best
}

/** Branches `fetchBases` refreshes before a base is chosen: every `origin/…` candidate (see BASE_CANDIDATES). */
export const FETCHED_BRANCHES = ['main']

/** Commits fetched per attempt when HEAD and the base share no known ancestor (a shallow clone). */
const DEEPEN_STEPS = [200, 1000]

/**
 * Best-effort refresh of the base branches, before every choice of base: a stale `origin/main` (one fetched before main moved, or before it was
 * rewritten) makes the diff take in other people's commits, and the gate then runs every test. A full clone fetches normally. A shallow cloud
 * clone fetches only the tip of a branch it does not have yet (`mergeBaseOf` deepens it); a branch it has is fetched without `--depth`, which
 * brings the new commits down to the ones already there, because a `--depth=1` fetch would cut the branch's history again on every run and
 * each run would pay a deepening fetch (defect 2026-12-10-gate-base-count-on-shallow-tip). Offline or missing branch: skip it.
 */
export function fetchBases({ cwd = ROOT, branches = FETCHED_BRANCHES } = {}) {
  let shallow = false
  try {
    shallow = gitText(['rev-parse', '--is-shallow-repository'], cwd).trim() === 'true'
  } catch {
    // Not a repository the check understands: fetch as for a full clone.
  }
  for (const branch of branches) {
    const tracking = `refs/remotes/origin/${branch}`
    try {
      const depth = shallow && !hasRef(tracking, cwd) ? ['--depth=1'] : []
      execFileSync('git', ['fetch', '--quiet', ...depth, 'origin', `+refs/heads/${branch}:${tracking}`], { cwd, stdio: 'ignore', timeout: 30_000 })
    } catch {
      // The branch does not exist on the remote, there is no network, or it took too long: the local refs are used.
    }
  }
}

function hasRef(ref, cwd) {
  try {
    git(['rev-parse', '--verify', '--quiet', ref], cwd)
    return true
  } catch {
    return false
  }
}

/** The merge base of `base` and HEAD, deepening a shallow clone until the two histories meet; null when they never do. */
function mergeBaseOf(base, cwd = ROOT) {
  const attempt = () => {
    try {
      return git(['merge-base', base, 'HEAD'], cwd)[0] ?? null
    } catch {
      return null
    }
  }
  let found = attempt()
  if (found !== null) return found
  for (const depth of DEEPEN_STEPS) {
    try {
      execFileSync('git', ['fetch', '--quiet', `--deepen=${depth}`, 'origin'], { cwd, stdio: 'ignore' })
    } catch {
      return null
    }
    found = attempt()
    if (found !== null) return found
  }
  return null
}

/**
 * The base branch and its merge base with HEAD, or null when none can be found. Unless a base is named, the base branches are fetched first
 * (`fetch`, replaceable in tests) so the diff is taken against the trunk as it is now, and a shallow history is deepened until the merge base
 * exists, so a cloud clone gets a real diff instead of the whole suite. A reason goes to stderr whenever the result is null: the caller then runs everything.
 */
export function findBase(requested, { fetch = fetchBases } = {}) {
  if (requested === undefined) fetch()
  const base = resolveBase(requested)
  if (base === null) {
    console.warn(`No base branch found (${BASE_CANDIDATES.join(', ')}): the whole gate will run. Run \`git fetch origin main\` to get a real diff.`)
    return null
  }
  const mergeBase = mergeBaseOf(base)
  if (mergeBase === null) {
    console.warn(`${base} and HEAD share no known ancestor even after deepening: the whole gate will run.`)
    return null
  }
  return { base, mergeBase }
}

/** Files changed since `mergeBase`: committed, staged, unstaged and untracked. */
export function changedSince(mergeBase) {
  return [...new Set([...git(['diff', '--name-only', mergeBase]), ...git(['ls-files', '--others', '--exclude-standard'])])]
}

/** Zero-context diff and both versions of `file` between `mergeBase` and the working tree. */
function describeChange(mergeBase, file) {
  let oldSource = ''
  try {
    oldSource = gitText(['show', `${mergeBase}:${file}`])
  } catch {
    // The file is new on this branch.
  }
  const path = resolve(ROOT, file)
  return {
    diff: gitText(['diff', '-U0', mergeBase, '--', file]),
    oldSource,
    newSource: existsSync(path) ? readFileSync(path, 'utf8') : '',
  }
}

function parseArgs(argv) {
  const separator = argv.indexOf('--')
  const own = separator === -1 ? argv : argv.slice(0, separator)
  const passthrough = separator === -1 ? [] : argv.slice(separator + 1)
  const baseIndex = own.indexOf('--base')
  return { list: own.includes('--list'), gate: own.includes('--gate'), base: baseIndex === -1 ? undefined : own[baseIndex + 1], passthrough }
}

function planFor(base, config, specFiles) {
  if (base === null) return { runAll: true, reason: 'no base branch to compare with', specs: [], orphans: [], notes: [] }
  const mergeBase = git(['merge-base', base, 'HEAD'])[0]
  const changedFiles = changedSince(mergeBase)
  console.log(`Base ${base}: ${changedFiles.length} changed file(s)`)

  const fileChanges = {}
  for (const file of changedFiles) {
    if (inspectKindOf(file, config.inspect ?? {}) !== undefined) fileChanges[file] = describeChange(mergeBase, file)
  }
  const specSources = {}
  for (const spec of specFiles) specSources[spec] = readFileSync(resolve(ROOT, WEB, spec), 'utf8')
  const helperSources = {}
  for (const [file, kind] of Object.entries(config.inspect ?? {})) {
    if (kind === 'helpers' && !file.includes('*')) helperSources[file] = readFileSync(resolve(ROOT, file), 'utf8')
  }
  return selectSpecs({ changedFiles, specFiles, config, fileChanges, specSources, helperSources })
}

function main() {
  const { list, gate, base: requestedBase, passthrough } = parseArgs(process.argv.slice(2))
  const config = JSON.parse(readFileSync(resolve(ROOT, E2E_DIR, 'affected.json'), 'utf8'))
  const specFiles = readdirSync(resolve(ROOT, E2E_DIR))
    .filter((name) => name.endsWith('.spec.ts'))
    .map((name) => `e2e/${name}`)

  const plan = planFor(resolveBase(requestedBase), config, specFiles)
  for (const orphan of plan.orphans) console.warn(`warning: ${orphan} is not listed in affected.json (it always runs)`)
  for (const note of plan.notes) console.log(note)

  if (plan.runAll) console.log(`Running the whole suite: ${plan.reason}`)
  if (!plan.runAll && plan.specs.length === 0) {
    console.log('No e2e spec is affected by this diff.')
    if (list || !gate) return 0
    return run(['build'])
  }
  if (!plan.runAll) console.log(`Running ${plan.specs.length}/${specFiles.length} spec(s):\n  ${plan.specs.join('\n  ')}`)

  if (list) return 0
  return run(['--filter', '@memox/web', 'exec', 'playwright', 'test', ...plan.specs, ...passthrough])
}

function run(pnpmArgs) {
  const spec = commandSpec('pnpm', pnpmArgs)
  return spawnSync(spec.command, spec.args, { cwd: ROOT, stdio: 'inherit', shell: spec.shell }).status ?? 1
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main())
