// Chapter verifier (Gate 5A): validates chapter document JSON, VI translations, audio manifest,
// exact page identity, slot grammar/ownership, track map parity, language purity, duplicate item indices,
// custom blocks (via shared strict validator), and grading.
// Usage: node --experimental-strip-types tools/ebook-pipeline/verify-chapter.ts --book N --unit unit-01
//   [--accent primary|secondary|tertiary|quaternary] [--start-page N] [--page-count N]
//   [--unit-dir DIR] [--manifest path.yaml] [--skip-asset-check] [--strict-warnings]
// Self-test: node tools/ebook-pipeline/fixtures/run-fixtures.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  BOOK_NUMBERS,
  ConfigMissingError,
  DIGITIZED_BOOKS,
  PendingValueError,
  bookTranslationLanguages,
  expectedTrackLabel,
  extractPrintedPageNumber,
  formatTrackRange,
  getBook,
  getDeclaredSlotPrefixes,
  loadAssetMaps,
  need,
  resolveRepo,
  unitSpec,
} from './books.mjs'
import { checkExplanations, formatCoverage, readUnitExplanationInputs } from './explanation-marks.mjs'
import { loadKitSchema, validateStrictDocument } from './strict-schema-guard.mjs'

const REPO = resolveRepo()
if (!existsSync(join(REPO, 'packages', 'ebook-templates', 'src', 'core', 'schema', 'index.ts'))) {
  console.error(`EBOOK_REPO=${REPO} has no packages/ebook-templates/src/core/schema/index.ts. Point EBOOK_REPO at a memox-learning worktree.`)
  process.exit(2)
}
const PKG = join(REPO, 'packages', 'ebook-templates')
const schema = await loadKitSchema(REPO)

const {
  checkTranslationKeyCoverage,
  extractMediaAssetIds,
  extractGradableItems,
  extractRequiredTranslationKeys,
  findDuplicateItemIndexIssues,
  findUnexpectedLocalizedText,
  gradeExerciseBlock,
  isExerciseBlock,
  parseInlineNodes,
  parseTranslationKey,
  translationKey,
} = schema
const findReplayReferenceIssues: ((d: unknown) => Array<{ path: string; blockId: string; targetBlockId: string; reason: string }>) | undefined =
  schema.findReplayReferenceIssues
const EXERCISE_TABLE_CHECKED: string = schema.EXERCISE_TABLE_CHECKED ?? 'checked'

interface UnitSpec {
  accent: 'primary' | 'secondary' | 'tertiary' | 'quaternary'
  startPage: number
  tracks: Array<{ cd?: number; from: number; to: number }>
  trackKeys: string[]
}

function pending(err: unknown): never {
  if (err instanceof PendingValueError) {
    console.error(`PENDING: ${err.message}`)
    process.exit(2)
  }
  throw err
}

function parseArgs(argv: string[]) {
  const known = new Set(['book', 'unit', 'accent', 'start-page', 'page-count', 'unit-dir', 'manifest', 'skip-asset-check', 'strict-warnings'])
  const bools = new Set(['skip-asset-check', 'strict-warnings'])
  const args: Record<string, string | string[]> = { manifest: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (!a.startsWith('--')) continue
    let key = a.slice(2)
    let val: string
    const eq = key.indexOf('=')
    if (eq !== -1) {
      val = key.slice(eq + 1)
      key = key.slice(0, eq)
    } else if (bools.has(key)) {
      val = 'true'
    } else {
      const next = argv[i + 1]
      if (next === undefined || next.startsWith('--')) {
        console.error(`Flag --${key} requires a value`)
        process.exit(1)
      }
      val = next
      i++
    }
    if (!known.has(key)) {
      console.error(`Unknown flag: --${key}`)
      process.exit(1)
    }
    if (key === 'manifest') (args.manifest as string[]).push(val)
    else args[key] = val
  }
  return args
}

const args = parseArgs(process.argv.slice(2))
const unit = String(args.unit ?? '')
const strictWarnings = args['strict-warnings'] === 'true'
const bookChoices = DIGITIZED_BOOKS.length ? DIGITIZED_BOOKS.join('|') : 'N'
const USAGE = `Usage: verify-chapter.ts --book ${bookChoices} --unit unit-01..unit-NN [--accent primary|secondary|tertiary|quaternary] [--start-page N] [--page-count N] [--unit-dir DIR] [--manifest path.yaml] [--skip-asset-check] [--strict-warnings]`

let book: any
try {
  book = getBook(String(args.book ?? ''))
} catch (err) {
  if (err instanceof ConfigMissingError) {
    console.error(err.message)
    process.exit(2)
  }
  console.error(err instanceof Error ? err.message : USAGE)
  console.error(USAGE)
  process.exit(1)
}
if (!/^unit-\d{2}$/.test(unit) || Number(unit.slice(5)) < 1 || Number(unit.slice(5)) > book.chapterCount) {
  console.error(USAGE)
  process.exit(1)
}

const BOOK_NO: number = book.number
const P = book.slotPrefix as string
const escP = P.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
let spec: UnitSpec
let RESERVED_OWNERS: Record<string, string>
try {
  spec = unitSpec(book, unit) as UnitSpec
  RESERVED_OWNERS = need(book, 'reservedOwners')
} catch (err) {
  pending(err)
}
const reservedAlt = Object.keys(RESERVED_OWNERS).join('|')
const BOOK_SLOT_REGEX = book.slotGrammar
  ? new RegExp(book.slotGrammar)
  : new RegExp(`^${escP}(cover|cast|u(?:0[1-9]|[1-9][0-9])${reservedAlt ? `|${reservedAlt}` : ''})-[a-z0-9]+(?:-[a-z0-9]+)*$`)
// Chapter-ownership regex: supports both textbook uNN and exam cNN prefixes (or custom book.unitSlotRegex) (B28)
const UNIT_SLOT_REGEX = book.unitSlotRegex ? new RegExp(book.unitSlotRegex) : new RegExp(`^${escP}(?:u|c)(\\d{2})-`)
const OTHER_PREFIXES = getDeclaredSlotPrefixes(BOOK_NO)
const trackRangeText = spec.tracks.map(formatTrackRange).join(', ')

const expectedAccent = args.accent ? String(args.accent) : spec.accent
const expectedStartPage = args['start-page'] ? Number(args['start-page']) : spec.startPage
const unitRange = Array.isArray(book.chapterRanges) ? book.chapterRanges[Number(unit.slice(5)) - 1] : null
const expectedPageCount = args['page-count'] ? Number(args['page-count']) : unitRange ? unitRange[1] - unitRange[0] + 1 : book.chapterPages?.pagesPerChapter ?? 18
const allowMissingAssetSlots = args['skip-asset-check'] === 'true'
const unitNumber = unit.slice('unit-'.length)

const errors: string[] = []
const warnings: string[] = []

if (expectedAccent !== spec.accent) warnings.push(`ACCENT_ARG: --accent ${expectedAccent} differs from macro-audit (${spec.accent})`)
if (expectedStartPage !== spec.startPage) warnings.push(`START_PAGE_ARG: --start-page ${expectedStartPage} differs from macro-audit (${spec.startPage})`)

const unitDir = args['unit-dir'] ? String(args['unit-dir']) : join(book.dir, unit)
const readJson = (name: string) => JSON.parse(readFileSync(join(unitDir, name), 'utf8').replace(/^\uFEFF/, ''))
const rawDoc = readJson(`${unit}.document.json`)
const configuredLangs: string[] = bookTranslationLanguages(book)
const rawTranslationsByLang = new Map<string, unknown>()
for (const lang of configuredLangs) {
  const fileName = `${unit}.${lang}.translations.json`
  const filePath = join(unitDir, fileName)
  if (!existsSync(filePath)) {
    if (lang === 'vi') errors.push(`VI_MAP: missing ${fileName}`)
    else errors.push(`TRANSLATION_FILE_MISSING(${lang}): missing ${fileName}`)
    rawTranslationsByLang.set(lang, null)
  } else {
    rawTranslationsByLang.set(lang, readJson(fileName))
  }
}
const rawVi = rawTranslationsByLang.get('vi') ?? null
const rawAudio = readJson(`${unit}.audio-tracks.json`)

const SET_SUBPART_SUFFIX = /[—–-]\s*\(\s*\d+\s*\)\s*$/
const rawViRecord: Record<string, string> = rawVi && typeof rawVi === 'object' && !Array.isArray(rawVi) ? (rawVi as Record<string, string>) : {}
const hasColon = (id: unknown): boolean => typeof id === 'string' && id.includes(':')

for (const page of rawDoc.pages ?? []) {
  for (const block of page.blocks ?? []) {
    if (block?.kind !== 'exercise-set') continue
    const setId = String(block.blockId)
    if (hasColon(setId)) errors.push(`ID_COLON(${setId}): exercise-set blockId must not contain ":" (partPrompt:/itemPrompt: keys would collide)`)
    const parts: any[] = Array.isArray(block.payload?.parts) ? block.payload.parts : []
    const partIds = new Set<string>()
    const itemIds = new Set<string>()
    for (const part of parts) {
      const partId = String(part?.partId)
      if (hasColon(partId)) errors.push(`ID_COLON(${setId}:${partId}): partId must not contain ":"`)
      if (partIds.has(partId)) errors.push(`EXERCISE_SET_DUPLICATE_ID(${setId}): partId "${partId}" repeats`)
      partIds.add(partId)
      if (part?.payload && typeof part.payload === 'object' && 'assetId' in part.payload) {
        errors.push(`EXERCISE_SET_PART_ASSET(${setId}:${partId}): parts[].payload.assetId is not allowed; the prompt image belongs on the exercise-set`)
      }
      for (const prompt of [part?.prompt, part?.payload?.prompt]) {
        if (typeof prompt === 'string' && SET_SUBPART_SUFFIX.test(prompt.trim())) errors.push(`PROMPT_SUBPART_SUFFIX(${setId}:${partId}): part prompt ends with "— (n)"`)
      }
      const viPrompt = rawViRecord[`partPrompt:${setId}:${partId}`]
      if (typeof viPrompt === 'string' && SET_SUBPART_SUFFIX.test(viPrompt.trim())) errors.push(`PROMPT_SUBPART_SUFFIX(${setId}:${partId}): vi partPrompt ends with "— (n)"`)
      const walk = (v: unknown, path: string, isRef = false): void => {
        if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, isRef))
        else if (v && typeof v === 'object') {
          const r = v as Record<string, unknown>
          if ('audioCue' in r && r.audioCue != null) errors.push(`EXERCISE_SET_PART_AUDIO(${setId}:${partId}): ${path}.audioCue; only the shared prompt of the exercise-set carries audio`)
          if (typeof r.itemId === 'string' && !isRef) {
            if (hasColon(r.itemId)) errors.push(`ID_COLON(${setId}:${r.itemId}): itemId inside an exercise-set must not contain ":"`)
            if (itemIds.has(r.itemId)) errors.push(`EXERCISE_SET_DUPLICATE_ID(${setId}): itemId "${r.itemId}" repeats across parts`)
            itemIds.add(r.itemId)
          }
          for (const [k, x] of Object.entries(r)) walk(x, `${path}.${k}`, isRef || (k === 'pairs' && part?.kind === 'exercise-match'))
        }
      }
      walk(part?.payload, `parts[${partId}].payload`)
    }
  }
}

function ungradedChoiceOption(block: any, itemId: string): string {
  let found: string | undefined
  const walk = (v: unknown): void => {
    if (found !== undefined) return
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') {
      const r = v as Record<string, any>
      if (r.itemId === itemId && Array.isArray(r.options) && r.options[0]?.optionId) found = String(r.options[0].optionId)
      else if (r.itemId === itemId && r.kind === 'check') found = EXERCISE_TABLE_CHECKED
      else Object.values(r).forEach(walk)
    }
  }
  walk(block.payload)
  return found ?? EXERCISE_TABLE_CHECKED
}

const itemsOf = (payload: any): any[] => payload?.items ?? (payload?.groups ?? []).flatMap((g: any) => g?.items ?? [])

const TRANSLATION_SOURCE_SUPPORTED = typeof parseTranslationKey === 'function' && parseTranslationKey('translationSource:a-b:c-d') !== null
for (const page of rawDoc.pages ?? []) {
  for (const block of page.blocks ?? []) {
    for (const item of itemsOf(block?.payload)) {
      if (!item?.translationSource) continue
      if (block.kind === 'exercise-write' && block.payload?.surface === 'translation' && !TRANSLATION_SOURCE_SUPPORTED) {
        errors.push(`TRANSLATION_SOURCE_UNSUPPORTED(${block.blockId}:${item.itemId}): EBOOK_REPO has no translationSource scope yet`)
      }
      if (block.kind !== 'exercise-write' || block.payload?.surface !== 'translation') {
        errors.push(`TRANSLATION_SOURCE_SURFACE(${block.blockId}:${item.itemId}): translationSource is only valid on an exercise-write with surface "translation"`)
      }
      if (hasColon(block.blockId) || hasColon(item.itemId)) {
        errors.push(`ID_COLON(${block.blockId}:${item.itemId}): blockId and itemId of an item with translationSource must not contain ":"`)
      }
    }
  }
}

const flagsPath = join(PKG, 'src', 'core', 'blocks', 'flags.tsx')
const supportedFlags = existsSync(flagsPath)
  ? new Set<string>([...readFileSync(flagsPath, 'utf8').matchAll(/'([a-z]{2})'/g)].map((m) => m[1]!))
  : null

const strict = validateStrictDocument(rawDoc, schema)
if (!strict.data) {
  for (const issue of strict.errors) errors.push(`SCHEMA: ${issue}`)
  console.error(errors.join('\n'))
  process.exit(1)
}
const doc = strict.data
for (const e of strict.errors) errors.push(e)

if (doc.schemaVersion !== 1) errors.push(`Expected schemaVersion 1, got ${doc.schemaVersion}`)
if (doc.templateKey !== book.templateKey) errors.push(`Expected templateKey ${book.templateKey}, got ${doc.templateKey}`)
const isKgiu = doc.templateKey.startsWith('korean-grammar-in-use/')
if (doc.chapterAccent !== expectedAccent) errors.push(`Expected chapterAccent "${expectedAccent}", got "${String(doc.chapterAccent)}"`)
if (doc.pages.length !== expectedPageCount) errors.push(`Expected ${expectedPageCount} pages, got ${doc.pages.length}`)

// Exact printed page identity and required side verification (B27)
doc.pages.forEach((p: any, idx: number) => {
  const expectedOrder = idx + 1
  if (p.pageOrder !== expectedOrder) errors.push(`PAGE_ORDER: ${p.pageId} pageOrder=${p.pageOrder}, expected ${expectedOrder}`)
  const bookPage = expectedStartPage + idx
  const parsedPage = extractPrintedPageNumber(p.pageLabel)
  if (parsedPage !== bookPage) errors.push(`PAGE_LABEL: ${p.pageId} pageLabel="${p.pageLabel}" parsed as ${String(parsedPage)}, expected exact page ${bookPage}`)
  const expectedSide = bookPage % 2 === 1 ? 'right' : 'left'
  if (p.side !== expectedSide) errors.push(`PAGE_SIDE: ${p.pageId} side="${String(p.side)}", book page ${bookPage} must be "${expectedSide}"`)
  if (idx === 0 && p.pageKind !== 'chapter-opener' && p.pageKind !== 'exam-cover') {
    errors.push(`PAGE_KIND: first page must be "chapter-opener" or "exam-cover", got "${p.pageKind}"`)
  }
})

if (isKgiu) {
  for (const block of doc.pages.flatMap((p: any) => p.blocks)) {
    if (block.kind === 'speaking-drill' && block.payload.modelAssetId && !block.payload.modelAlt) {
      errors.push(`MODEL_ALT_MISSING(${block.blockId}): modelAssetId needs modelAlt (the Korean alt of the model picture)`)
    }
  }
}

const explanationInputs = readUnitExplanationInputs(unitDir, unit)
const explanations = checkExplanations(schema, doc, explanationInputs.translations, { learning: explanationInputs.learning })
errors.push(...explanations.errors)

const purityIssues = findUnexpectedLocalizedText(doc)
for (const issue of purityIssues) errors.push(`PURITY: ${issue.path}: ${issue.text}`)

const duplicateIndexIssues = findDuplicateItemIndexIssues(
  doc,
  rawVi !== null && typeof rawVi === 'object' && !Array.isArray(rawVi) ? (rawVi as Record<string, string>) : undefined,
)
for (const issue of duplicateIndexIssues) {
  errors.push(`DUPLICATE_ITEM_INDEX(${issue.blockId}:${issue.itemId}): ${issue.path} starts with "${issue.prefix}" but ${issue.blockKind} already renders the item number: "${issue.text}"`)
}

if (typeof findReplayReferenceIssues === 'function') {
  for (const issue of findReplayReferenceIssues(doc)) {
    const code = issue.reason === 'target_missing' ? 'REPLAY_TARGET_MISSING' : 'REPLAY_TARGET_NO_AUDIO'
    const why = issue.reason === 'target_missing' ? 'is not a block of this chapter' : 'has no block-level audioCue'
    errors.push(`${code}(${issue.blockId}): ${issue.path} -> "${issue.targetBlockId}" ${why} (content-schema.md §3.3 S6)`)
  }
} else if (JSON.stringify(rawDoc).includes('"replayOf"')) {
  errors.push(`REPLAY_UNSUPPORTED: EBOOK_REPO has no findReplayReferenceIssues (schema S6)`)
}

const EXTRA_VI_WORDS = /\b(Bai|Viet|Hay|Mau|Quoc gia|Nghe nghiep|Loi chao|Tu vung|Ngu phap|Van hoa|Phat am|Luyen nghe|Luyen doc|Luyen noi|Luyen viet|Lam quen|Nang cao|Tap noi|Dap an)\b/i
const ID_KEYS = new Set([
  'assetId', 'avatarAssetId', 'modelAssetId', 'blockId', 'pageId', 'itemId', 'optionId', 'lineId', 'vocabId', 'cueId',
  'rowId', 'fieldId', 'blankId', 'trackKey', 'pageKind', 'templateKey', 'customTypeId', 'speakerId', 'variant', 'flagCode',
  'romanization', 'categoryId', 'seriesId', 'chartType', 'render', 'axis', 'exclusiveGroup', 'responseLanguage', 'partId', 'groupId', 'choiceId',
  'cellId', 'frameId', 'appearance', 'surface', 'mediaSize', 'sourceLabel', 'marker', 'tone', 'size',
])
function checkExtraVi(val: unknown, p: string, keyName?: string, foreignAnswer = false): void {
  if (keyName && ID_KEYS.has(keyName)) return
  if (foreignAnswer && keyName === 'sampleAnswer') return
  if (typeof val === 'string') {
    if (EXTRA_VI_WORDS.test(val)) errors.push(`EXTRA_VI: ${p}: ${val}`)
    return
  }
  if (Array.isArray(val)) val.forEach((v, i) => checkExtraVi(v, `${p}[${i}]`, undefined, foreignAnswer))
  else if (val && typeof val === 'object') {
    const rec = val as Record<string, any>
    const foreign = foreignAnswer || (rec.kind === 'exercise-write' && typeof rec.payload?.responseLanguage === 'string')
    for (const [k, v] of Object.entries(rec)) checkExtraVi(v, `${p}.${k}`, k, foreign)
  }
}
checkExtraVi(doc.pages, 'pages')

const knownSlots = new Set<string>()
const { maps: allAssetMaps } = loadAssetMaps()
for (const n of BOOK_NUMBERS) for (const k of Object.keys(allAssetMaps[n] ?? {})) knownSlots.add(k)

const repoSharedManifest = join(REPO, 'tools', 'ebook-art-gen', 'manifests', book.artManifest ?? `${book.slug}.yaml`)
if (existsSync(repoSharedManifest)) {
  for (const match of readFileSync(repoSharedManifest, 'utf8').matchAll(/^\s*-\s*slot_key:\s*([A-Za-z0-9-]+)\s*$/gm)) knownSlots.add(match[1]!)
}

const artRoot = book.artRoot as string
const manifestFiles = existsSync(artRoot)
  ? readdirSync(artRoot).filter((f) => /-manifest\.ya?ml$/.test(f)).map((f) => join(artRoot, f))
  : []
const slotOwners = new Map<string, string>()
for (const mp of [...manifestFiles, ...(args.manifest as string[])]) {
  if (!existsSync(mp)) {
    errors.push(`MANIFEST_NOT_FOUND: ${mp}`)
    continue
  }
  const text = readFileSync(mp, 'utf8')
  const fileName = mp.split(/[\\/]/).pop() ?? mp
  for (const match of text.matchAll(/^\s*-\s*slot_key:\s*([A-Za-z0-9-]+)\s*$/gm)) {
    const slot = match[1]!
    knownSlots.add(slot)
    if (OTHER_PREFIXES.some((p: string) => slot.startsWith(p))) continue
    if (!BOOK_SLOT_REGEX.test(slot)) {
      if (fileName.startsWith(`${unit}-`)) errors.push(`SLOT_NAME: ${fileName} defines "${slot}", which does not match the Book ${BOOK_NO} slot grammar`)
      continue
    }
    const previous = slotOwners.get(slot)
    if (previous !== undefined && previous !== fileName) errors.push(`SLOT_COLLISION: "${slot}" defined in ${previous} and ${fileName}`)
    slotOwners.set(slot, fileName)
    const reserved = new RegExp(`^${escP}([a-z]+)-`).exec(slot)?.[1]
    const owner = reserved ? RESERVED_OWNERS[reserved] : undefined
    if (owner && !fileName.startsWith(`${owner}-`)) {
      errors.push(`RESERVED_PREFIX_OWNER: "${slot}" is reserved for ${owner} but defined in ${fileName}`)
    }
    const unitScoped = UNIT_SLOT_REGEX.exec(slot)?.[1]
    if (unitScoped && fileName.startsWith('unit-') && !fileName.startsWith(`unit-${unitScoped}-`)) {
      errors.push(`UNIT_PREFIX_OWNER: "${slot}" belongs to unit-${unitScoped} but defined in ${fileName}`)
    }
  }
}

const usedAssets: string[] = extractMediaAssetIds(doc)
for (const assetId of usedAssets) {
  if (assetId.startsWith(P) && !BOOK_SLOT_REGEX.test(assetId)) errors.push(`SLOT_NAME: assetId "${assetId}" does not match the Book ${BOOK_NO} slot grammar`)
  const unitScoped = UNIT_SLOT_REGEX.exec(assetId)?.[1]
  if (unitScoped && unitScoped !== unitNumber) errors.push(`FOREIGN_UNIT_SLOT: "${assetId}" belongs to unit-${unitScoped}`)
  if (!allowMissingAssetSlots && !knownSlots.has(assetId)) {
    errors.push(`MISSING_ASSET_SLOT: "${assetId}" not in the R2 maps of books ${BOOK_NUMBERS.join('/')}, ${book.workDir}/art manifests or the repo manifest of Book ${BOOK_NO}`)
  }
}

const usedFlags = new Set<string>()
function collectFlags(val: unknown, p: string): void {
  if (Array.isArray(val)) val.forEach((v, i) => collectFlags(v, `${p}[${i}]`))
  else if (val && typeof val === 'object') {
    const rec = val as Record<string, unknown>
    if (typeof rec.flagCode === 'string') {
      usedFlags.add(rec.flagCode)
      if (supportedFlags && !supportedFlags.has(rec.flagCode)) errors.push(`UNSUPPORTED_FLAG: ${p}.flagCode="${rec.flagCode}"`)
    }
    for (const [k, v] of Object.entries(rec)) collectFlags(v, `${p}.${k}`)
  }
}
collectFlags(doc.pages, 'pages')

interface FoundCue {
  cueId: string
  trackKey?: string
  assetId?: string | null
  hasAssetIdKey: boolean
  isCustomTranscript: boolean
  label?: string
  transcriptFallback?: string
  startMs?: number
  endMs?: number
  blockId: string
  bookPage: number
}
const foundCues: FoundCue[] = []
doc.pages.forEach((page: any, idx: number) => {
  const bookPage = expectedStartPage + idx
  for (const block of page.blocks ?? []) {
    const isCustomTranscript = block.kind === 'custom' && block.payload?.customTypeId === 'topik/topik-2-recipe:listening-transcript'
    const walk = (val: unknown): void => {
      if (Array.isArray(val)) val.forEach(walk)
      else if (val && typeof val === 'object') {
        const rec = val as Record<string, unknown>
        if (typeof rec.cueId === 'string') {
          foundCues.push({
            cueId: rec.cueId,
            trackKey: typeof rec.trackKey === 'string' ? rec.trackKey : undefined,
            assetId: rec.assetId === null ? null : typeof rec.assetId === 'string' ? rec.assetId : undefined,
            hasAssetIdKey: 'assetId' in rec && rec.assetId !== undefined,
            isCustomTranscript,
            label: typeof rec.label === 'string' ? rec.label : undefined,
            transcriptFallback: typeof rec.transcriptFallback === 'string' ? rec.transcriptFallback : undefined,
            startMs: typeof rec.startMs === 'number' ? rec.startMs : undefined,
            endMs: typeof rec.endMs === 'number' ? rec.endMs : undefined,
            blockId: block.blockId,
            bookPage,
          })
        }
        for (const [k, v] of Object.entries(rec)) if (k !== 'replayOf') walk(v)
      }
    }
    walk(block.kind === 'exercise-set' ? { audioCue: block.payload?.audioCue } : block.payload)
  }
})

const missingTracks = new Set<string>(Array.isArray(book.missingTracks) ? book.missingTracks : [])
const audioPending = book.audioPending === true
const expectedTracks = new Set<string>(spec.trackKeys.filter((tk: string) => audioPending || !missingTracks.has(tk)))

const foundTrackKeys = new Set<string>()
for (const cue of foundCues) {
  if (!cue.trackKey) errors.push(`AUDIO_CUE_NO_TRACK: ${cue.cueId}`)
  else {
    foundTrackKeys.add(cue.trackKey)
    if (missingTracks.has(cue.trackKey) && audioPending) {
      warnings.push(`AUDIO_TRACK_PENDING: ${cue.cueId} uses ${cue.trackKey}; the file comes later (audioPending)`)
    } else if (missingTracks.has(cue.trackKey)) {
      errors.push(`AUDIO_TRACK_NO_SOURCE: ${cue.cueId} uses ${cue.trackKey}, listed in books.json missingTracks (no source audio): show its transcript as text, no audioCue`)
    } else if (!expectedTracks.has(cue.trackKey)) {
      errors.push(`AUDIO_TRACK_OUT_OF_UNIT: ${cue.cueId} uses ${cue.trackKey}; ${unit} owns ${trackRangeText}`)
    }
    const expectedLabel = expectedTrackLabel(cue.trackKey)
    if (!expectedLabel) errors.push(`AUDIO_CUE_INVALID_TRACK: ${cue.cueId} trackKey="${cue.trackKey}"`)
    else if (cue.label !== expectedLabel) errors.push(`AUDIO_CUE_LABEL: ${cue.cueId} label="${String(cue.label)}", expected "${expectedLabel}"`)
  }
  // Standard blocks require assetId: null; custom listening-transcript audioCue forbids assetId (z.never().optional()) (B41).
  if (cue.isCustomTranscript) {
    if (cue.hasAssetIdKey) errors.push(`AUDIO_CUE_ASSET_NOT_NULL: ${cue.cueId} inside listening-transcript must omit assetId`)
  } else if (cue.assetId !== null) {
    errors.push(`AUDIO_CUE_ASSET_NOT_NULL: ${cue.cueId} assetId=${String(cue.assetId)}`)
  }
  if (!cue.label) errors.push(`AUDIO_CUE_NO_LABEL: ${cue.cueId}`)
  if (!cue.transcriptFallback || !/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(cue.transcriptFallback)) errors.push(`AUDIO_CUE_BAD_TRANSCRIPT: ${cue.cueId}`)
}
for (const tk of expectedTracks) if (!foundTrackKeys.has(tk)) errors.push(`AUDIO_TRACK_MISSING: ${tk} (printed in ${unit}) has no audioCue`)

// Strict audio-tracks.json validation: unique valid trackKeys, exact labels, exact set equality (B09)
const audioListRaw: unknown = Array.isArray(rawAudio) ? rawAudio : Array.isArray(rawAudio?.tracks) ? rawAudio.tracks : null
const manifestTrackKeys = new Set<string>()
if (!Array.isArray(audioListRaw)) {
  errors.push('AUDIO_MANIFEST_INVALID: audio-tracks.json must be an array or { tracks: [...] }')
} else {
  audioListRaw.forEach((entry: any, i: number) => {
    const tk = typeof (entry?.trackKey ?? entry?.track_key) === 'string' ? String(entry.trackKey ?? entry.track_key).trim() : ''
    const expectedLabel = expectedTrackLabel(tk)
    if (!expectedLabel) {
      errors.push(`AUDIO_MANIFEST_INVALID: entry[${i}] has invalid trackKey "${tk}"`)
      return
    }
    if (manifestTrackKeys.has(tk)) errors.push(`AUDIO_MANIFEST_DUPLICATE: ${tk} listed twice in audio-tracks.json`)
    manifestTrackKeys.add(tk)
    const actualLabel = typeof entry?.label === 'string' ? entry.label.trim() : ''
    if (actualLabel !== expectedLabel) errors.push(`AUDIO_MANIFEST_BAD_LABEL: ${tk} label="${actualLabel}", expected "${expectedLabel}"`)
  })
}
for (const tk of foundTrackKeys) if (!manifestTrackKeys.has(tk)) errors.push(`AUDIO_MANIFEST_MISSING_USED_TRACK: ${tk}`)
for (const tk of manifestTrackKeys) if (!foundTrackKeys.has(tk)) errors.push(`AUDIO_MANIFEST_UNUSED_TRACK: ${tk} declared in audio-tracks.json but unused in document`)

const rawBlocks = new Map<string, any>()
for (const page of rawDoc.pages ?? []) for (const block of page.blocks ?? []) if (typeof block?.blockId === 'string') rawBlocks.set(block.blockId, block)

// Start from the kit's baseline required translation keys (line:*, vocab:* and every printed question), NEVER drop them! (B26)
const requiredKeys = new Set<string>(typeof extractRequiredTranslationKeys === 'function' ? extractRequiredTranslationKeys(doc) : [])
let totalBlocks = 0
let totalExercises = 0
let totalVocabEntries = 0
let totalGlossaryEntries = 0
let gradableItemsChecked = 0
let contextRows = 0
const artifactVariants = new Map<string, number>()
let charts = 0

for (const page of doc.pages) {
  for (const block of page.blocks) {
    totalBlocks += 1
    if (isExerciseBlock(block)) totalExercises += 1

    switch (block.kind) {
      case 'section-heading':
        requiredKeys.add(translationKey.block(block.blockId))
        break
      case 'page-note':
        if (!block.payload.body) requiredKeys.add(translationKey.note(block.blockId))
        break
      case 'vocab-grid':
      case 'vocab-strip':
        for (const e of block.payload.entries) {
          totalVocabEntries += 1
          requiredKeys.add(translationKey.vocab(e.vocabId))
        }
        break
      case 'glossary-box':
        for (const e of block.payload.entries) {
          totalGlossaryEntries += 1
          requiredKeys.add(translationKey.vocab(e.vocabId))
        }
        break
      case 'grammar-box':
        if (!block.payload.explanation) requiredKeys.add(translationKey.explain(block.blockId))
        for (const ex of block.payload.examples) requiredKeys.add(translationKey.line(ex.lineId))
        break
      case 'speaking-drill':
        break
      case 'artifact-card': {
        const rawVariant = rawBlocks.get(block.blockId)?.payload?.variant
        if (typeof rawVariant !== 'string') errors.push(`ARTIFACT_VARIANT_MISSING(${block.blockId}): write variant explicitly (older apps require it)`)
        artifactVariants.set(block.payload.variant, (artifactVariants.get(block.payload.variant) ?? 0) + 1)
        if (!schema.ARTIFACT_CARD_VARIANTS.includes(block.payload.variant)) warnings.push(`ARTIFACT_VARIANT_UNKNOWN(${block.blockId}): "${block.payload.variant}" renders with the generic card`)
        break
      }
      case 'exercise-fill': {
        if (!block.payload.prompt && !isKgiu) requiredKeys.add(translationKey.prompt(block.blockId))
        const fillItems = itemsOf(block.payload)
        const ctxItems = fillItems.filter((it: any) => it.isContext === true)
        contextRows += ctxItems.length
        if (ctxItems.length > 0) {
          if (!block.fallbackText) errors.push(`CONTEXT_BLOCK_NO_FALLBACK(${block.blockId}): exercise-fill with isContext rows needs block fallbackText (Korean) for older app versions`)
          if (ctxItems.length === fillItems.length) errors.push(`CONTEXT_ONLY_BLOCK(${block.blockId}): every item is isContext; use dialogue/example-box instead`)
          for (const it of ctxItems) {
            const hasKoreanPrompt = typeof it.prompt === 'string' && it.prompt.trim().length > 0
            if (!hasKoreanPrompt) continue
            const key = translationKey.itemPrompt(block.blockId, it.itemId)
            if (!rawVi || typeof rawVi !== 'object' || typeof rawVi[key] !== 'string' || rawVi[key].trim().length === 0) {
              warnings.push(`CONTEXT_NO_TRANSLATION: ${key} (context row prompt) has no Vietnamese`)
            }
          }
        }
        break
      }
      case 'exercise-match':
      case 'exercise-table':
      case 'exercise-choice':
      case 'exercise-order':
      case 'exercise-write': {
        const items = itemsOf(block.payload)
        const itemsCarryPrompt =
          items.length > 0 && items.every((it: any) => (typeof it.prompt === 'string' && it.prompt.trim().length > 0) || typeof it.continuedFrom === 'string')
        if (!block.payload.prompt && !itemsCarryPrompt && !isKgiu) requiredKeys.add(translationKey.prompt(block.blockId))
        if (!block.payload.prompt && itemsCarryPrompt) {
          for (const it of items) {
            if (typeof it.prompt !== 'string' || it.prompt.trim().length === 0) continue
            if (block.kind === 'exercise-write') requiredKeys.add(translationKey.itemPrompt(block.blockId, it.itemId))
            else if (typeof rawViRecord[translationKey.itemPrompt(block.blockId, it.itemId)] !== 'string') {
              warnings.push(`ITEM_PROMPT_NO_TRANSLATION: ${translationKey.itemPrompt(block.blockId, it.itemId)}`)
            }
          }
        }
        break
      }
      case 'chart': {
        charts += 1
        if (block.payload.title) requiredKeys.add(translationKey.block(block.blockId))
        if (block.payload.sourceNote) requiredKeys.add(translationKey.caption(block.blockId))
        if (block.payload.captionBadge) requiredKeys.add(translationKey.chartCaptionBadge(block.blockId))
        if (block.payload.series.length >= 2) for (const s of block.payload.series) requiredKeys.add(translationKey.chartSeries(block.blockId, s.seriesId))
        break
      }
      case 'custom': {
        const data = block.payload.data as Record<string, unknown>
        if (typeof data?.title === 'string' && data.title.trim().length > 0) {
          requiredKeys.add(translationKey.customField(block.blockId, 'title'))
        }
        break
      }
      default:
        break
    }

    if (isExerciseBlock(block)) {
      const gradable = extractGradableItems(block)
      const contextIds = new Set<string>(
        block.kind === 'exercise-fill' ? itemsOf(block.payload).filter((it: any) => it.isContext === true).map((it: any) => it.itemId) : [],
      )
      const freeTextIds = new Set<string>(
        block.kind === 'exercise-set'
          ? block.payload.parts.filter((p: any) => p.kind === 'exercise-write').flatMap((p: any) => p.payload.items.map((it: any) => it.itemId))
          : [],
      )
      const perfect: Record<string, unknown> = {}
      for (const item of gradable) {
        if (contextIds.has(item.itemId)) errors.push(`CONTEXT_GRADED(${block.blockId}:${item.itemId}): isContext row reached the answer key`)
        if (item.autoGraded === false) {
          if (item.answerKind === 'choice') perfect[item.itemId] = { kind: 'choice', optionIds: [ungradedChoiceOption(block, item.itemId)] }
          else perfect[item.itemId] = item.referenceAnswer ?? { kind: 'text', value: '한국' }
          continue
        }
        if (item.referenceAnswer !== null) perfect[item.itemId] = item.referenceAnswer
        else if (block.kind === 'exercise-write' || block.kind === 'exercise-table' || freeTextIds.has(item.itemId)) perfect[item.itemId] = { kind: 'text', value: '한국' }
        else errors.push(`NO_ANSWER_KEY(${block.blockId}:${item.itemId}): gradable item without reference answer`)
      }
      const res = gradeExerciseBlock(block, perfect)
      if (res.correctCount !== res.gradableCount) errors.push(`GRADE_MISMATCH(${block.blockId}): ${res.correctCount}/${res.gradableCount}`)
      if (res.items.length !== gradable.length) errors.push(`GRADE_ITEM_COUNT(${block.blockId}): graded ${res.items.length} vs extracted ${gradable.length}`)
      for (const it of res.items) {
        if (contextIds.has(it.itemId)) errors.push(`CONTEXT_GRADED(${block.blockId}:${it.itemId}): isContext row was graded`)
        if (it.status !== 'correct' && it.status !== 'draft') errors.push(`GRADE_ITEM_STATUS(${block.blockId}:${it.itemId}): ${it.status}`)
      }
      gradableItemsChecked += res.gradableCount
    }
  }
}

const SUBPART_SUFFIX = /[—–-]\s*\(\s*\d+\s*\)\s*$/
const viRecord: Record<string, string> = rawVi && typeof rawVi === 'object' && !Array.isArray(rawVi) ? (rawVi as Record<string, string>) : {}
for (const page of rawDoc.pages ?? []) {
  for (const block of page.blocks ?? []) {
    const texts: Array<[string, unknown]> = [
      [`${block.blockId}.payload.prompt`, block?.payload?.prompt],
      [`${block.blockId}.payload.title`, block?.payload?.title],
      [`${block.blockId}.fallbackText`, block?.fallbackText],
      [`vi prompt:${block.blockId}`, viRecord[`prompt:${block.blockId}`]],
      [`vi block:${block.blockId}`, viRecord[`block:${block.blockId}`]],
    ]
    for (const [where, text] of texts) {
      if (typeof text === 'string' && SUBPART_SUFFIX.test(text.trim())) {
        errors.push(`PROMPT_SUBPART_SUFFIX(${block.blockId}): ${where} ends with "— (n)"; use one block with groups (content-schema.md §3.2)`)
      }
    }
  }
}

// Multi-block track check: reject multiple full-track or overlapping cues on the same trackKey across blocks,
// while permitting distinct non-overlapping [startMs, endMs] clip segments of the same track (B31).
const cuesByTrack = new Map<string, FoundCue[]>()
for (const c of foundCues) {
  if (!c.trackKey) continue
  const list = cuesByTrack.get(c.trackKey) ?? []
  list.push(c)
  cuesByTrack.set(c.trackKey, list)
}
for (const [tk, list] of cuesByTrack) {
  const blocks = [...new Set(list.map((c) => c.blockId))]
  if (blocks.length <= 1) continue
  const anyWhole = list.some((c) => c.startMs === undefined || c.endMs === undefined)
  if (anyWhole) {
    errors.push(`AUDIO_TRACK_MULTI_BLOCK(${tk}): full-track audioCue appears on ${blocks.length} blocks (${blocks.join(', ')}); use groups, exercise-set, replayOf, or non-overlapping [startMs, endMs] clips`)
    continue
  }
  const sorted = [...list].sort((a, b) => (a.startMs ?? 0) - (b.startMs ?? 0))
  for (let i = 1; i < sorted.length; i++) {
    if ((sorted[i]!.startMs ?? 0) < (sorted[i - 1]!.endMs ?? 0)) {
      errors.push(`AUDIO_TRACK_MULTI_BLOCK(${tk}): overlapping clip bounds [${sorted[i - 1]!.startMs},${sorted[i - 1]!.endMs}] and [${sorted[i]!.startMs},${sorted[i]!.endMs}] across blocks`)
      break
    }
  }
}

const trackMapPath = book.trackMapPath as string
if (!existsSync(trackMapPath)) {
  errors.push(`TRACK_MAP_MISMATCH: ${trackMapPath} not found`)
} else {
  const trackMap = JSON.parse(readFileSync(trackMapPath, 'utf8').replace(/^\uFEFF/, ''))
  const unitNo = Number(unitNumber)
  const mine = (trackMap.tracks as Array<{ trackKey: string; chapter: number; page: number; pages?: number[]; dur_ms?: number }>).filter((t) => t.chapter === unitNo)
  const mapKeys = new Set(mine.map((t) => t.trackKey))
  for (const tk of expectedTracks) if (!mapKeys.has(tk)) errors.push(`TRACK_MAP_MISMATCH: ${tk} is in the unit range but not mapped to ${unit} in track-map.json`)
  for (const t of mine) {
    if (!expectedTracks.has(t.trackKey) && !(missingTracks.has(t.trackKey) && spec.trackKeys.includes(t.trackKey))) {
      errors.push(`TRACK_MAP_MISMATCH: track-map.json maps ${t.trackKey} to ${unit}, outside the unit range`)
    }
    const placed = cuesByTrack.get(t.trackKey) ?? []
    const allowedPages = Array.isArray(t.pages) ? t.pages : [t.page]
    if (placed.length > 0 && !placed.every((c) => allowedPages.includes(c.bookPage))) {
      errors.push(`TRACK_MAP_MISMATCH: ${t.trackKey} is mapped to p.${allowedPages.join('/')} but its cue sits on p.${[...new Set(placed.map((c) => c.bookPage))].join('/')}`)
    }
  }
  for (const tk of foundTrackKeys) if (!mapKeys.has(tk)) errors.push(`TRACK_MAP_MISMATCH: cue uses ${tk}, which track-map.json does not map to ${unit}`)
  const durByKey = new Map<string, number>((trackMap.tracks as Array<{ trackKey: string; dur_ms: number }>).map((t) => [t.trackKey, t.dur_ms]))
  for (const c of foundCues) {
    if (c.trackKey && c.endMs !== undefined) {
      const dur = durByKey.get(c.trackKey)
      if (dur !== undefined && c.endMs > dur) errors.push(`CUE_END_AFTER_TRACK(${c.cueId}): endMs ${c.endMs} > ${c.trackKey} dur_ms ${dur}`)
    }
  }
}

const translationSourceRequiredByLang = new Map<string, string[]>()
for (const page of rawDoc.pages ?? []) {
  for (const block of page.blocks ?? []) {
    if (block?.kind !== 'exercise-write' || block.payload?.surface !== 'translation') continue
    for (const item of block.payload?.items ?? []) {
      if (!item?.translationSource) continue
      const key = `translationSource:${block.blockId}:${item.itemId}`
      const srcLang = String(item.translationSource.languageCode)
      const list = translationSourceRequiredByLang.get(srcLang) ?? []
      list.push(key)
      translationSourceRequiredByLang.set(srcLang, list)
      if (srcLang === 'vi' && !(key in viRecord)) errors.push(`TRANSLATION_SOURCE_MISSING: ${key} (the Vietnamese source text is the exercise itself)`)
      else if (srcLang !== 'vi') {
        const srcMap = rawTranslationsByLang.get(srcLang)
        if (!srcMap || typeof srcMap !== 'object' || Array.isArray(srcMap) || !(key in (srcMap as Record<string, unknown>))) {
          errors.push(`TRANSLATION_SOURCE_MISSING(${srcLang}): ${key}`)
        }
      }
    }
  }
}

const cellTranslatedCueRows: Array<{ blockId: string; rowLineId: string; cellKeys: string[] }> = []
for (const page of doc.pages) {
  for (const block of page.blocks) {
    if (block.kind !== 'cue-table') continue
    for (const row of block.payload.rows) {
      const cellKeys: string[] = []
      for (const cell of row.cells) {
        if (typeof cell !== 'string') {
          if (cell.cellId !== undefined) {
            cellKeys.push(translationKey.cell(block.blockId, cell.cellId))
          }
          if (cell.lines !== undefined && cell.lines.length > 0) {
            for (const line of cell.lines) {
              cellKeys.push(translationKey.line(line.lineId))
            }
          }
        }
      }
      if (cellKeys.length > 0) {
        cellTranslatedCueRows.push({ blockId: block.blockId, rowLineId: row.lineId, cellKeys })
      }
    }
  }
}

const validMapsByLang = new Map<string, Record<string, string>>()
for (const lang of configuredLangs) {
  const rawLang = rawTranslationsByLang.get(lang)
  if (rawLang === null || typeof rawLang !== 'object' || Array.isArray(rawLang)) {
    if (existsSync(join(unitDir, `${unit}.${lang}.translations.json`))) {
      if (lang === 'vi') errors.push('VI_MAP: not a JSON object')
      else errors.push(`TRANSLATION_MAP(${lang}): not a JSON object`)
    }
    continue
  }
  const langMap = rawLang as Record<string, string>
  validMapsByLang.set(lang, langMap)
  const prefix = lang === 'vi' ? 'VI' : `TRANSLATION`
  const tag = lang === 'vi' ? '' : `(${lang})`
  for (const [k, v] of Object.entries(langMap)) {
    if (typeof v !== 'string' || v.trim().length === 0) errors.push(`${prefix}_EMPTY_VALUE${tag}: ${k}`)
    if (!parseTranslationKey(k)) errors.push(`${prefix}_INVALID_KEY_SYNTAX${tag}: ${k}`)
  }
  const conflictRowKeys = new Set<string>()
  for (const row of cellTranslatedCueRows) {
    const rowKey = translationKey.line(row.rowLineId)
    if (rowKey in langMap && row.cellKeys.some((ck) => ck in langMap)) {
      conflictRowKeys.add(rowKey)
      errors.push(
        `CUE_TABLE_ROW_AND_CELL_TRANSLATION${tag}(${row.blockId}): row ${row.rowLineId} has both ${rowKey} and cell: translation keys`,
      )
    }
  }
  const langRequired = [...requiredKeys, ...(TRANSLATION_SOURCE_SUPPORTED ? (translationSourceRequiredByLang.get(lang) ?? []) : [])]
  const coverage = checkTranslationKeyCoverage(doc, langMap, langRequired)
  for (const k of coverage.malformed) errors.push(`${prefix}_MALFORMED${tag}: ${k}`)
  for (const k of coverage.unexpected) {
    if (conflictRowKeys.has(k)) continue
    errors.push(`${prefix}_UNEXPECTED_KEY${tag}: ${k}`)
  }
  for (const k of coverage.missing) errors.push(`${prefix}_MISSING_REQUIRED_KEY${tag}: ${k}`)
}

if (configuredLangs.length >= 2 && validMapsByLang.size >= 2) {
  const unionKeys = new Set<string>()
  for (const map of validMapsByLang.values()) {
    for (const k of Object.keys(map)) {
      if (!k.startsWith('translationSource:')) unionKeys.add(k)
    }
  }
  const sortedUnion = [...unionKeys].sort()
  for (const key of sortedUnion) {
    const presentIn: string[] = []
    const missingIn: string[] = []
    for (const [lang, map] of validMapsByLang.entries()) {
      if (key in map) presentIn.push(lang)
      else missingIn.push(lang)
    }
    if (missingIn.length > 0) {
      for (const lang of missingIn) {
        errors.push(`TRANSLATION_KEY_PARITY(${lang}): missing key "${key}" present in ${presentIn.join(',')}`)
      }
    }
  }
}

if (book.forbidEvidenceHighlight === true) {
  const hasEvidence = (text: unknown): boolean =>
    typeof text === 'string' && text.includes('==') && typeof parseInlineNodes === 'function'
      ? parseInlineNodes(text).some((n: { kind: string }) => n.kind === 'evidence')
      : false
  const checkForbidden = (blockId: string, where: string, text: unknown): void => {
    if (hasEvidence(text)) {
      errors.push(`FORBIDDEN_EVIDENCE_MARKUP(${blockId}): ${where} uses ==...== which is forbidden by D11`)
    }
  }
  const checkKeyAcrossLangs = (blockId: string, key: string): void => {
    for (const [lang, map] of validMapsByLang.entries()) {
      if (key in map) checkForbidden(blockId, `${lang}:${key}`, map[key])
    }
  }
  const checkWritePayload = (blockId: string, payload: any, prefix: string): void => {
    for (const item of payload?.items ?? []) {
      checkForbidden(blockId, `${prefix}.items[${item.itemId}].sampleAnswer`, item.sampleAnswer)
    }
  }
  for (const page of doc.pages) {
    for (const block of page.blocks) {
      if (block.kind === 'dialogue') {
        checkForbidden(block.blockId, 'dialogue.title', block.payload.title)
        checkKeyAcrossLangs(block.blockId, translationKey.block(block.blockId))
        for (const line of block.payload.lines) {
          checkForbidden(block.blockId, `dialogue.lines[${line.lineId}].text`, line.text)
          checkKeyAcrossLangs(block.blockId, translationKey.line(line.lineId))
        }
      } else if (block.kind === 'page-note') {
        checkForbidden(block.blockId, 'page-note.title', block.payload.title)
        checkForbidden(block.blockId, 'page-note.body', block.payload.body)
        checkKeyAcrossLangs(block.blockId, translationKey.block(block.blockId))
        checkKeyAcrossLangs(block.blockId, translationKey.note(block.blockId))
      } else if (block.kind === 'reading-passage') {
        checkForbidden(block.blockId, 'reading-passage.title', block.payload.title)
        checkKeyAcrossLangs(block.blockId, translationKey.block(block.blockId))
        for (const para of block.payload.paragraphs) {
          checkForbidden(block.blockId, `reading-passage.paragraphs[${para.lineId}].text`, para.text)
          checkKeyAcrossLangs(block.blockId, translationKey.line(para.lineId))
        }
      } else if (block.kind === 'exercise-write') {
        checkWritePayload(block.blockId, block.payload, 'exercise-write')
      } else if (block.kind === 'exercise-set') {
        for (const part of block.payload.parts) {
          if (part.kind === 'exercise-write') {
            checkWritePayload(block.blockId, part.payload, `exercise-set.parts[${part.partId}]`)
          }
        }
      }
    }
  }
}

const passed = errors.length === 0 && (!strictWarnings || warnings.length === 0)
const summary = {
  unit,
  templateKey: doc.templateKey,
  repo: REPO,
  passed,
  strictWarnings,
  errorCount: errors.length,
  warningCount: warnings.length,
  pages: doc.pages.length,
  pageRange: `${doc.pages[0]?.pageLabel}..${doc.pages[doc.pages.length - 1]?.pageLabel}`,
  chapterAccent: doc.chapterAccent,
  blocks: totalBlocks,
  exercises: totalExercises,
  explanationsTranslated: doc.explanation ? formatCoverage(explanations.coverage) : 'none marked',
  gradableExerciseItems: gradableItemsChecked,
  contextRows,
  artifactVariants: Object.fromEntries(artifactVariants),
  ...(charts > 0 ? { charts } : {}),
  vocabEntries: totalVocabEntries,
  glossaryEntries: totalGlossaryEntries,
  translationKeys: rawVi && typeof rawVi === 'object' ? Object.keys(rawVi).length : 0,
  audioCues: foundCues.length,
  uniqueAudioTracks: foundTrackKeys.size,
  expectedAudioTracks: expectedTracks.size,
  uniqueImageSlots: usedAssets.length,
  ...Object.fromEntries(
    BOOK_NUMBERS.filter((n: number) => n !== BOOK_NO)
      .map((n: number) => [`reusedBook${n}Slots`, usedAssets.filter((a) => a.startsWith(`b${n}-`)).length] as const)
      .filter(([k, v]) => v > 0 || Number(k.slice(10, -5)) < BOOK_NO),
  ),
  [`book${BOOK_NO}Slots`]: usedAssets.filter((a) => a.startsWith(P)).length,
  uniqueFlags: usedFlags.size,
  languagePurityIssues: purityIssues.length,
  duplicateItemIndexIssues: duplicateIndexIssues.length,
  imageSlotsUsed: usedAssets,
  audioTracksUsed: [...foundTrackKeys].sort(),
}

console.log(JSON.stringify(summary, null, 2))
if (warnings.length > 0) console.warn('\nWARNINGS:\n' + warnings.join('\n'))
if (errors.length > 0) {
  console.error('\nERRORS:\n' + errors.join('\n'))
  process.exit(1)
}
if (strictWarnings && warnings.length > 0) {
  console.error('\nSTRICT_WARNINGS: exiting 1 because --strict-warnings is enabled and warningCount > 0')
  process.exit(1)
}
