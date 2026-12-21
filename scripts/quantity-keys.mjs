#!/usr/bin/env node
// Inventory of the quantity messages (M24 P2, docs/process/m24-home-review/README.md): reads every message of apps/web/src/l10n/messages/*.ts in vi,
// en and ko, keeps the ones whose text shows a ratio ("{a} trên {b}", "{a} of {b}", "{a}/{b}", "{a} / {b}") or a percent ("{n}%", "{n} %",
// "{n, number, percent}"), and checks them against scripts/quantity-catalogue.mjs:
//   unknown   a quantity message the catalogue does not list
//   stale     a catalogue entry whose message is gone or no longer shows a quantity
//   vars      the placeholders of the message's quantities differ from the entry's `vars`, or the entry names an object, idea or quantity not defined
//   format    a percent message that writes the sign by hand instead of {n, number, ::percent scale/0.01} (one format, Intl: "8%" in vi and en)
//   primary   a key marked primary (the main number of an object's card, row or page) whose measure is not the object's PRIMARY quantity
//   labels    a message of an object whose text holds a LABELS word but sits in another group, or a message of a labelled group without the word
//   drift     a group (one object, one idea) that shows its measure by more than one base quantity, or passes one quantity under more than one name;
//             a group listed in PENDING (waiting for an owner decision) is reported but not counted as a problem, and a PENDING entry whose group no
//             longer drifts is a problem (remove it)
// It prints the distribution by object and, for each drift, the call sites (file:line) of its messages.
//   node scripts/quantity-keys.mjs           report (never fails)
//   node scripts/quantity-keys.mjs --check   exit 1 when anything above is found
//   node scripts/quantity-keys.mjs --json    the report as JSON
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import * as CATALOGUE from './quantity-catalogue.mjs'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MESSAGES_DIR = 'apps/web/src/l10n/messages'
const WEB_SRC = 'apps/web/src'
const LOCALES = ['vi', 'en', 'ko']

const lineOf = (text, index) => text.slice(0, index).split('\n').length

/** The messages of one locale block (`export const vi = {` … `}`) of an area file: [{ id, text, line }]. */
export function messageEntries(source, locale) {
  const start = source.search(new RegExp(`^export const ${locale}\\b[^=]*= \\{`, 'm'))
  if (start === -1) return []
  const end = source.indexOf('\n}', start)
  const block = source.slice(start, end === -1 ? undefined : end)
  return [...block.matchAll(/^\s+'([^']+)':\s*\n?\s*(['"`])((?:\\.|(?!\2)[^\\])*)\2/gm)].map((match) => ({
    id: match[1],
    text: match[3],
    line: lineOf(source, start + match.index + match[0].indexOf(`'${match[1]}'`)),
  }))
}

/**
 * The message with every top-level ICU argument cut down to `{name}` (plural and select bodies dropped); `{n, number, percent}` becomes `{n}%`, so
 * the ratio and percent patterns read the visible shape only.
 */
export function flatten(text) {
  let out = ''
  let depth = 0
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '{') {
      if (depth === 0) {
        const rest = text.slice(index)
        const name = /^\{\s*(\w+)/.exec(rest)?.[1] ?? '?'
        out += `{${name}}${/^\{\s*\w+\s*,\s*number\s*,\s*(?:::)?percent\b/.test(rest) ? '%' : ''}`
      }
      depth += 1
    } else if (char === '}') depth = Math.max(0, depth - 1)
    else if (depth === 0) out += char
  }
  return out
}

/** The placeholders that carry a quantity (both sides of a ratio, the number of a percent), in reading order. */
export function quantityVars(text) {
  const flat = flatten(text)
  const found = []
  for (const match of flat.matchAll(/\{(\w+)\}\s*(?:trên|of|\/)\s*\{(\w+)\}|\{(\w+)\}\s*%/g)) {
    for (const name of [match[1], match[2], match[3]]) if (name !== undefined && !found.includes(name)) found.push(name)
  }
  return found
}

/** Quantity messages of the area files: Map id → { vars: string[] (union of the locales), where: ['path:line'] }. `files`: [{ path, text }]. */
export function scanMessages(files) {
  const found = new Map()
  for (const { path, text } of files) {
    for (const locale of LOCALES) {
      for (const entry of messageEntries(text, locale)) {
        const vars = quantityVars(entry.text)
        if (vars.length === 0) continue
        const item = found.get(entry.id) ?? { vars: [], where: [], texts: {} }
        for (const name of vars) if (!item.vars.includes(name)) item.vars.push(name)
        item.where.push(`${path}:${entry.line}`)
        item.texts[locale] = entry.text
        found.set(entry.id, item)
      }
    }
  }
  return found
}

const baseOf = (quantity, quantities) => quantities[quantity]?.base ?? quantity

/** Groups of one object and one idea that show their measure by more than one base quantity, or one quantity under more than one name. */
export function driftGroups(keys, quantities) {
  const groups = new Map()
  for (const [id, entry] of Object.entries(keys)) {
    if (entry.ignore !== undefined || entry.object === 'format') continue
    const name = `${entry.object} · ${entry.idea}`
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push({ id, entry })
  }
  const out = []
  for (const [group, members] of groups) {
    const measures = new Map() // base → ids
    const names = new Map() // quantity → Map name → ids
    for (const { id, entry } of members) {
      const [first] = Object.values(entry.vars)
      const base = baseOf(first, quantities)
      if (!measures.has(base)) measures.set(base, [])
      measures.get(base).push(id)
      for (const [name, quantity] of Object.entries(entry.vars)) {
        if (!names.has(quantity)) names.set(quantity, new Map())
        const byName = names.get(quantity)
        if (!byName.has(name)) byName.set(name, [])
        byName.get(name).push(id)
      }
    }
    const problems = []
    if (measures.size > 1) problems.push({ kind: 'measure', detail: Object.fromEntries(measures) })
    for (const [quantity, byName] of names) if (byName.size > 1) problems.push({ kind: 'name', quantity, detail: Object.fromEntries(byName) })
    if (problems.length > 0) out.push({ group, ids: members.map((member) => member.id), problems })
  }
  return out
}

/** Every problem of the catalogue against the messages found. */
export function audit(found, catalogue = CATALOGUE) {
  const { KEYS, OBJECTS, IDEAS, QUANTITIES } = catalogue
  const unknown = [...found.keys()].filter((id) => KEYS[id] === undefined).sort()
  const stale = Object.keys(KEYS).filter((id) => !found.has(id)).sort()
  const vars = []
  for (const [id, entry] of Object.entries(KEYS)) {
    if (entry.ignore !== undefined) continue
    if (OBJECTS[entry.object] === undefined) vars.push({ id, message: `object "${entry.object}" is not in OBJECTS` })
    if (IDEAS[entry.idea] === undefined) vars.push({ id, message: `idea "${entry.idea}" is not in IDEAS` })
    for (const quantity of Object.values(entry.vars)) if (QUANTITIES[quantity] === undefined) vars.push({ id, message: `quantity "${quantity}" is not in QUANTITIES` })
    const seen = found.get(id)
    if (seen === undefined) continue
    const listed = Object.keys(entry.vars)
    if ([...seen.vars].sort().join() !== [...listed].sort().join()) vars.push({ id, message: `the message shows {${seen.vars.join('}, {')}}, the catalogue lists {${listed.join('}, {')}}` })
  }
  const pending = catalogue.PENDING ?? {}
  const drift = driftGroups(KEYS, QUANTITIES).map((group) => (pending[group.group] === undefined ? group : { ...group, pending: pending[group.group] }))
  const settled = Object.keys(pending).filter((group) => !drift.some((found) => found.group === group))
  for (const group of settled) vars.push({ id: group, message: 'listed in PENDING but no longer drifts: remove the entry' })
  return { unknown, stale, vars, labels: labelProblems(found, KEYS, catalogue.LABELS ?? {}), drift, primary: primaryProblems(KEYS, catalogue.PRIMARY ?? {}, QUANTITIES), format: percentFormatProblems(found) }
}

/**
 * One object, one main number (M24 P2b): a key marked `primary` draws the number on the bar of an object's card, row or page; its measure (counted as
 * its base) must be the quantity PRIMARY gives the object, so two screens never show the same deck, attempt or story by two formulas.
 */
export function primaryProblems(keys, primary, quantities) {
  const out = []
  const marked = new Set()
  for (const [id, entry] of Object.entries(keys)) {
    if (entry.ignore !== undefined || entry.primary !== true) continue
    marked.add(entry.object)
    const want = primary[entry.object]
    if (want === undefined) {
      out.push({ id, message: `is marked primary but PRIMARY names no quantity for ${entry.object}` })
      continue
    }
    const [measure] = Object.values(entry.vars)
    const base = baseOf(measure, quantities)
    if (base !== baseOf(want, quantities)) out.push({ id, message: `draws the main number of ${entry.object} but measures ${measure} (base ${base}); PRIMARY says ${want} (every screen shows one number per object)` })
  }
  for (const object of Object.keys(primary)) if (!marked.has(object)) out.push({ id: object, message: `PRIMARY names a main number for ${object} but no key is marked primary` })
  return out
}

/** The one way a message shows a percent (M24 P2b): a whole 0..100 number printed by Intl, "8%" in vi and en. */
export const PERCENT_FORMAT = '::percent scale/0.01'

/** Percent messages that write the sign by hand ("{n} %", "{n}%", "{n, number}%") or take a fraction ("{n, number, percent}") instead of `{n, number, ::percent scale/0.01}`. */
export function percentFormatProblems(found) {
  const out = []
  for (const [id, item] of found) {
    for (const [locale, text] of Object.entries(item.texts ?? {})) {
      if (!/\}\s*%/.test(text) && !/,\s*number\s*,\s*percent\s*\}/.test(text)) continue
      out.push({ id, message: `${locale} writes the percent sign by hand ("${text}"); use {name, number, ${PERCENT_FORMAT}}` })
      break
    }
  }
  return out
}

/** One label, one group: see LABELS in the catalogue. */
export function labelProblems(found, keys, labels) {
  const out = []
  const holds = (texts, words) => Object.entries(words).some(([locale, word]) => (texts?.[locale] ?? '').toLowerCase().includes(word.toLowerCase()))
  for (const [group, words] of Object.entries(labels)) {
    const [object] = group.split(' · ')
    for (const [id, entry] of Object.entries(keys)) {
      if (entry.ignore !== undefined || entry.object !== object) continue
      const texts = found.get(id)?.texts
      if (texts === undefined) continue
      const inGroup = `${entry.object} · ${entry.idea}` === group
      if (inGroup && !holds(texts, words)) out.push({ id, message: `is in ${group} but does not say "${Object.values(words).join('" / "')}"` })
      if (!inGroup && holds(texts, words)) out.push({ id, message: `says "${Object.values(words).join('" / "')}", the label of ${group}, but measures ${entry.object} · ${entry.idea}` })
    }
  }
  return out
}

/** Where code passes each id (a quoted literal), outside tests and the area files: Map id → ['path:line']. `files`: [{ path, text }]. */
export function callSites(files, ids) {
  const wanted = new Set(ids)
  const out = new Map(ids.map((id) => [id, []]))
  for (const { path, text } of files) {
    for (const match of text.matchAll(/(['"`])([A-Za-z][\w.-]*\.[\w.-]+)\1/g)) {
      if (wanted.has(match[2])) out.get(match[2]).push(`${path}:${lineOf(text, match.index)}`)
    }
  }
  return out
}

/** Per object: how many keys, how many quantities, which ideas. */
export function distribution(keys) {
  const rows = new Map()
  for (const entry of Object.values(keys)) {
    if (entry.ignore !== undefined) continue
    const row = rows.get(entry.object) ?? { keys: 0, quantities: new Set(), ideas: new Set() }
    row.keys += 1
    for (const quantity of Object.values(entry.vars)) row.quantities.add(quantity)
    row.ideas.add(entry.idea)
    rows.set(entry.object, row)
  }
  return [...rows].map(([object, row]) => ({ object, keys: row.keys, quantities: row.quantities.size, ideas: [...row.ideas].sort() })).sort((a, b) => b.keys - a.keys || a.object.localeCompare(b.object))
}

function walk(dir, keep, out = []) {
  for (const entry of readdirSync(join(REPO, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') walk(path, keep, out)
    } else if (keep(path)) out.push(path)
  }
  return out
}

const readFiles = (paths) => paths.map((path) => ({ path, text: readFileSync(join(REPO, path), 'utf8') }))

/** The messages of the repo, read from the area files. */
export function repoMessages() {
  return scanMessages(readFiles(walk(MESSAGES_DIR, (path) => path.endsWith('.ts'))))
}

/** The whole report of the repo. */
export function repoReport() {
  const result = audit(repoMessages())
  const sources = readFiles(walk(WEB_SRC, (path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path) && !path.startsWith(`${MESSAGES_DIR}/`) && !path.endsWith('.gen.ts')))
  const sites = callSites(sources, result.drift.flatMap((group) => group.ids))
  return { ...result, sites: Object.fromEntries(sites), distribution: distribution(CATALOGUE.KEYS) }
}

/** The number of problems of a report (what --check and check-ui count). */
export const problemCount = (report) => report.unknown.length + report.stale.length + report.vars.length + (report.labels ?? []).length + (report.primary ?? []).length + (report.format ?? []).length + report.drift.filter((group) => group.pending === undefined).length

function print(report) {
  console.log('Quantity messages by object (scripts/quantity-catalogue.mjs):')
  console.log('  object               keys  quantities  ideas')
  for (const row of report.distribution) console.log(`  ${row.object.padEnd(20)} ${String(row.keys).padStart(4)}  ${String(row.quantities).padStart(10)}  ${row.ideas.join(', ')}`)
  for (const id of report.unknown) console.log(`unknown  ${id}: shows a quantity but is not in the catalogue`)
  for (const id of report.stale) console.log(`stale    ${id}: in the catalogue but no message shows it as a quantity`)
  for (const { id, message } of report.vars) console.log(`vars     ${id}: ${message}`)
  for (const { id, message } of report.labels) console.log(`label    ${id}: ${message}`)
  for (const { id, message } of report.primary ?? []) console.log(`primary  ${id}: ${message}`)
  for (const { id, message } of report.format ?? []) console.log(`format   ${id}: ${message}`)
  for (const group of report.drift) {
    console.log(`drift    ${group.group}${group.pending === undefined ? '' : `  (pending: ${group.pending})`}`)
    for (const problem of group.problems) {
      const label = problem.kind === 'measure' ? '  measured by' : `  "${problem.quantity}" passed as`
      console.log(`${label} ${Object.entries(problem.detail).map(([what, ids]) => `${what} (${ids.join(', ')})`).join(' | ')}`)
    }
    for (const id of group.ids) for (const site of report.sites[id] ?? []) console.log(`    ${id}  ${site}`)
  }
  const pending = report.drift.filter((group) => group.pending !== undefined).length
  console.log(`quantity-keys: ${report.unknown.length} unknown, ${report.stale.length} stale, ${report.vars.length} vars, ${report.labels.length} label, ${(report.primary ?? []).length} primary, ${(report.format ?? []).length} format, ${report.drift.length - pending} drift group(s), ${pending} pending.`)
}

function main(argv) {
  const report = repoReport()
  if (argv.includes('--json')) console.log(JSON.stringify(report, null, 2))
  else print(report)
  return argv.includes('--check') && problemCount(report) > 0 ? 1 : 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)))

