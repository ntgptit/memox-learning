// Appendix reconciliation for textbook books (tracks, answers, non-blank culture translations, glossary vs vocab index, schema).
// Usage: node --experimental-strip-types tools/ebook-pipeline/reconcile-appendix.ts --book N [--root DIR] [--track-map FILE] [--vocab-index FILE] [unit-01 ...]
// Self-test: node tools/ebook-pipeline/reconcile-fixtures/run.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ConfigMissingError, DIGITIZED_BOOKS, extractPrintedPageNumber, getBook, resolveRepo } from './books.mjs'
import { loadKitSchema, validateStrictDocument } from './strict-schema-guard.mjs'

const REPO = resolveRepo()
if (!existsSync(join(REPO, 'packages', 'ebook-templates', 'src', 'core', 'schema', 'index.ts'))) {
  console.error(`EBOOK_REPO=${REPO} has no packages/ebook-templates/src/core/schema/index.ts. Point EBOOK_REPO at a memox-learning worktree.`)
  process.exit(2)
}
const schema = await loadKitSchema(REPO)
const { extractGradableItems, extractTranslationKeys, isExerciseBlock } = schema

const argv = process.argv.slice(2)
const bookArgAt = argv.findIndex((a) => a === '--book' || a.startsWith('--book='))
const bookArg = bookArgAt === -1 ? '' : argv[bookArgAt]!.includes('=') ? argv[bookArgAt]!.split('=')[1]! : argv[bookArgAt + 1] ?? ''
let book: any
try {
  book = getBook(bookArg)
} catch (err) {
  if (err instanceof ConfigMissingError) {
    console.error(err.message)
    process.exit(2)
  }
  console.error(`Usage: reconcile-appendix.ts --book ${DIGITIZED_BOOKS.length ? DIGITIZED_BOOKS.join('|') : 'N'} [--root DIR] [--track-map FILE] [--vocab-index FILE] [unit-01 ...]`)
  process.exit(2)
}
let root: string = book.dir
let trackMapPath: string = book.trackMapPath
let vocabIndexPath = join(book.dir, 'vocab-index.json')
const vocabPages: string = book.appendix?.vocabIndexPages ?? 'the vocabulary appendix pages (see macro-audit.md)'
const units: string[] = []
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--book') i++
  else if (argv[i]!.startsWith('--book=')) continue
  else if (argv[i] === '--root') root = argv[++i]!
  else if (argv[i] === '--track-map') trackMapPath = argv[++i]!
  else if (argv[i] === '--vocab-index') vocabIndexPath = argv[++i]!
  else units.push(argv[i]!)
}
if (!existsSync(root)) {
  console.error(`Root directory does not exist: ${root}`)
  process.exit(2)
}
if (units.length === 0) units.push(...readdirSync(root).filter((n) => /^unit-\d{2}$/.test(n)).sort())
if (units.length === 0) {
  console.error(`No unit-NN directories found in ${root}; refusing to report empty reconciliation as PASS.`)
  process.exit(1)
}

const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const trackMap = readJson(trackMapPath)
const vocabIndexFile = existsSync(vocabIndexPath) ? readJson(vocabIndexPath) : null
const vocabIndexErrors: string[] = []
const vocabIndex: number[][] | null = vocabIndexFile ? vocabIndexFile.entries.map((e: number[]) => [...e]) : null
for (const [n, c] of (vocabIndexFile?.corrections ?? []).entries()) {
  const at = vocabIndex?.[c.entry]
  if (!at || JSON.stringify(at) !== JSON.stringify(c.printed)) {
    vocabIndexErrors.push(`correction ${n} (${c.where ?? '?'}): entry ${c.entry} is ${JSON.stringify(at ?? null)}, not the printed ${JSON.stringify(c.printed)}`)
  } else if (!Array.isArray(c.corrected) || !c.evidence) {
    vocabIndexErrors.push(`correction ${n} (${c.where ?? '?'}): needs corrected and evidence`)
  } else {
    vocabIndex![c.entry] = [...c.corrected]
  }
}
const HANGUL = /[가-힣]/
const hasText = (v: unknown) => typeof v === 'string' && v.trim().length > 0

function requiredCultureKeys(block: any, keys: string[]): string[] {
  const withPrompt = new Map<string, unknown>()
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') {
      const r = v as Record<string, any>
      if (typeof r.itemId === 'string') withPrompt.set(`item ${r.itemId}`, r.prompt)
      if (typeof r.partId === 'string') withPrompt.set(`part ${r.partId}`, r.prompt ?? r.payload?.prompt)
      Object.values(r).forEach(walk)
    }
  }
  walk(block.payload)
  return keys.filter((k) => {
    const [scope, ...rest] = k.split(':')
    if (scope === 'line') return true
    if (scope === 'prompt') return hasText(block.payload?.prompt)
    if (scope === 'itemPrompt') return hasText(withPrompt.get(`item ${rest.slice(1).join(':')}`))
    if (scope === 'partPrompt') return hasText(withPrompt.get(`part ${rest.slice(1).join(':')}`))
    return false
  })
}

function writeItemIds(block: any): Set<string> {
  const ids = new Set<string>()
  const add = (items: any[] | undefined) => (items ?? []).forEach((it: any) => typeof it?.itemId === 'string' && ids.add(it.itemId))
  if (block.kind === 'exercise-write') add(block.payload?.items)
  if (block.kind === 'exercise-set') for (const part of block.payload?.parts ?? []) if (part?.kind === 'exercise-write') add(part.payload?.items)
  return ids
}

const reports = units.map((unit) => {
  const dir = join(root, unit)
  const no = Number(unit.slice(-2))
  const gaps = { schema: [] as string[], tracks: [] as string[], answers: [] as string[], culture: [] as string[], vocab: [] as string[] }
  const raw = readJson(join(dir, `${unit}.document.json`))
  const vi: Record<string, string> = readJson(join(dir, `${unit}.vi.translations.json`))
  const noAnswerPath = join(dir, 'no-answer.txt')
  const noAnswer = new Set(existsSync(noAnswerPath) ? readFileSync(noAnswerPath, 'utf8').split(/\s+/).filter(Boolean) : [])
  const strict = validateStrictDocument(raw, schema)
  if (!strict.ok || !strict.data) {
    gaps.schema.push(...strict.errors)
    return { unit, ...summarize(gaps), glossaryEntries: null }
  }
  const doc = strict.data

  const cues = new Map<string, any>()
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') {
      const r = v as Record<string, any>
      if (typeof r.cueId === 'string' && typeof r.trackKey === 'string' && !cues.has(r.trackKey)) cues.set(r.trackKey, r)
      Object.values(r).forEach(walk)
    }
  }
  walk(doc.pages)
  const missingTracks = new Set<string>(Array.isArray(book.missingTracks) ? book.missingTracks : [])
  for (const t of trackMap.tracks.filter((t: any) => t.chapter === no && !missingTracks.has(t.trackKey))) {
    const cue = cues.get(t.trackKey)
    if (!cue || !HANGUL.test(cue.transcriptFallback ?? '')) gaps.tracks.push(t.trackKey)
  }

  let glossaryEntries = 0
  let ungradedItems = 0
  const glossaryTerms: string[] = []
  for (const page of doc.pages) {
    for (const block of page.blocks) {
      if (block.kind === 'glossary-box') {
        glossaryEntries += block.payload.entries.length
        glossaryTerms.push(...block.payload.entries.map((e: any) => e.term))
      }
      if (isExerciseBlock(block) && !noAnswer.has(block.blockId)) {
        const writeIds = writeItemIds(block)
        for (const item of extractGradableItems(block)) {
          if (item.autoGraded === false && !writeIds.has(item.itemId)) {
            ungradedItems += 1
            continue
          }
          const exempt = noAnswer.has(`${block.blockId}:${item.itemId}`) || (item.partId && noAnswer.has(`${block.blockId}:${item.partId}`))
          if (item.referenceAnswer === null && !exempt) gaps.answers.push(`${block.blockId}:${item.itemId}`)
        }
      }
      if (page.pageKind === 'culture') {
        const keys: string[] = extractTranslationKeys({ ...doc, pages: [{ ...page, blocks: [block] }] })
        const required = requiredCultureKeys(block, keys)
        for (const k of required) if (!hasText(vi[k])) gaps.culture.push(`${block.blockId} missing or blank ${k}`)
        if (required.length === 0 && keys.length > 0 && !keys.some((k) => hasText(vi[k]))) gaps.culture.push(`${block.blockId} (none of ${keys.join(', ')})`)
      }
    }
  }
  let indexOmissions = 0
  const glossaryPage = extractPrintedPageNumber(doc.pages.find((p: any) => p.pageKind === 'glossary')?.pageLabel)
  gaps.vocab.push(...vocabIndexErrors)
  if (!vocabIndex) gaps.vocab.push(`${vocabIndexPath} not found (transcribe the page numbers of the vocabulary appendix ${vocabPages})`)
  else if (glossaryPage === null) gaps.vocab.push('chapter has no pageKind "glossary" page with a numeric pageLabel')
  else {
    const listed = vocabIndex.filter((pages) => pages.includes(glossaryPage)).length
    const omissionsPath = join(dir, 'index-omissions.json')
    let omitted: string[] = []
    if (existsSync(omissionsPath)) {
      const o = readJson(omissionsPath)
      if (!Array.isArray(o?.terms) || o.terms.some((t: unknown) => typeof t !== 'string' || !t) || typeof o?.evidence !== 'string' || !o.evidence) {
        gaps.vocab.push('index-omissions.json needs "terms" (non-empty strings) and "evidence"')
      } else {
        omitted = o.terms
        const seen = new Set<string>()
        for (const t of omitted) {
          if (seen.has(t)) gaps.vocab.push(`index-omissions.json lists ${t} twice`)
          seen.add(t)
          if (!glossaryTerms.includes(t)) gaps.vocab.push(`index-omissions.json term ${t} is not an entry of the glossary-box`)
        }
      }
    }
    const expected = listed + omitted.length
    if (expected !== glossaryEntries) {
      gaps.vocab.push(
        `glossary-box (새 단어, tr.${glossaryPage}) has ${glossaryEntries} entries; the vocabulary appendix lists ${listed} entries with page ${glossaryPage}${omitted.length ? ` plus ${omitted.length} index omissions` : ''}`,
      )
    }
    indexOmissions = omitted.length
  }
  return { unit, ...summarize(gaps), glossaryEntries, indexOmissions, ...(ungradedItems > 0 ? { ungradedItems } : {}) }
})

function summarize(gaps: Record<string, string[]>) {
  return { gapCount: Object.values(gaps).reduce((n, g) => n + g.length, 0), ...Object.fromEntries(Object.entries(gaps).map(([k, v]) => [`${k}Gaps`, v])) }
}

console.log(JSON.stringify(reports, null, 1))
process.exit(reports.some((r) => r.gapCount > 0) ? 1 : 0)
