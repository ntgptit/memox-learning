// Shared configuration and helpers for tools/ebook-pipeline.
// Copyrighted book manifests (books.json), scans, audio, art, and admin credentials stay OUTSIDE git (EB8)
// in EBOOK_WORKSPACE (or at EBOOK_BOOKS_JSON / EBOOK_ADMIN_ENV).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

export const PIPELINE_DIR = path.dirname(fileURLToPath(import.meta.url))
export const COMMON_DIR = PIPELINE_DIR
export const DEFAULT_REPO = path.resolve(PIPELINE_DIR, '../..')

const DEFAULT_DEFAULTS = {
  chapterCount: 15,
  audioDurationToleranceMs: 50,
  imageWaitMs: 20000,
  cueWaitMs: 30000,
  baseUrl: 'https://memox-learning.vercel.app',
  adminEnv: 'admin-test.env',
}

export const CONFIG_PATH = process.env.EBOOK_BOOKS_JSON
  ? path.resolve(process.env.EBOOK_BOOKS_JSON)
  : process.env.EBOOK_WORKSPACE
    ? path.join(path.resolve(process.env.EBOOK_WORKSPACE), 'books.json')
    : path.join(PIPELINE_DIR, 'books.json')

export const WORKSPACE = process.env.EBOOK_WORKSPACE ? path.resolve(process.env.EBOOK_WORKSPACE) : path.dirname(CONFIG_PATH)
export const SCRATCH = WORKSPACE
export const CONFIG_LOADED = fs.existsSync(CONFIG_PATH)

const CONFIG = CONFIG_LOADED
  ? JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8').replace(/^\uFEFF/, ''))
  : { defaults: DEFAULT_DEFAULTS, books: {} }

export const DEFAULTS = { ...DEFAULT_DEFAULTS, ...(CONFIG.defaults ?? {}) }
export const BOOK_NUMBERS = Object.keys(CONFIG.books ?? {}).map(Number).sort((a, b) => a - b)
export const DIGITIZED_BOOKS = BOOK_NUMBERS.filter((n) => !CONFIG.books[n]?.legacy)

export class PendingValueError extends Error {}
export class MissingAudioFileError extends Error {}

export const pad2 = (n) => String(n).padStart(2, '0')
export const TRACK_KEY_RE = /^cd([1-9])-track-(\d{2})$/

export function resolveRepo() {
  return process.env.EBOOK_REPO ? path.resolve(process.env.EBOOK_REPO) : DEFAULT_REPO
}

function requireConfig() {
  if (!CONFIG_LOADED) {
    throw new Error(
      `Missing books.json at ${CONFIG_PATH}. Copy tools/ebook-pipeline/books.example.json to your external workspace (outside git, EB8) and set EBOOK_WORKSPACE=<dir> or EBOOK_BOOKS_JSON=<file>.`,
    )
  }
}

export function getBook(n) {
  requireConfig()
  const num = Number(n)
  const raw = CONFIG.books[num]
  if (!raw || raw.legacy) throw new Error(`--book ${n}: must be one of ${DIGITIZED_BOOKS.join('|')}`)
  const abs = (p) => (p ? path.resolve(WORKSPACE, p) : null)
  return {
    ...raw,
    number: num,
    slug: raw.slug ?? `korean-general-book-${num}`,
    templateKey: raw.templateKey ?? `korean-general/book-${num}`,
    dir: abs(raw.workDir),
    assetMapPath: abs(raw.assetMap),
    hashMapPath: abs(raw.hashMap),
    scansPath: abs(raw.scansDir),
    audioPath: abs(raw.audio?.dir),
    coverPath: abs(raw.cover?.file),
    trackMapPath: path.join(abs(raw.workDir), 'track-map.json'),
    gateDir: path.join(abs(raw.workDir), 'gate'),
    artRoot: path.join(abs(raw.workDir), 'art'),
    dbFile: path.join(abs(raw.workDir), `book-${num}-db.json`),
    checkpointDir: path.join(abs(raw.workDir), 'audio-checkpoints'),
    chapterCount: raw.chapterCount ?? DEFAULTS.chapterCount,
  }
}

export function need(book, key) {
  const v = key.split('.').reduce((o, k) => (o == null ? o : o[k]), book)
  if (v === null || v === undefined) {
    const src = book[`${key}Source`] ?? `macro-audit.md / track-map.json / master-slot-registry.md of ${book.workDir}`
    throw new PendingValueError(`books.json: Book ${book.number} is missing "${key}" (source: ${src}). Fill it into books.json after Macro Audit and re-run.`)
  }
  return v
}

export function unitTag(chapter) {
  return `unit-${pad2(chapter)}`
}

export function chapterPageRange(book, chapter) {
  if (Array.isArray(book.chapterRanges)) {
    const r = book.chapterRanges[chapter - 1]
    if (!r) throw new Error(`books.json: Book ${book.number} chapterRanges has no chapter ${chapter}`)
    return { from: r[0], to: r[1], label: `${r[0]}–${r[1]}` }
  }
  const { firstPage, pagesPerChapter } = need(book, 'chapterPages')
  const from = firstPage + (chapter - 1) * pagesPerChapter
  return { from, to: from + pagesPerChapter - 1, label: `${from}–${from + pagesPerChapter - 1}` }
}

export function scanFile(book, printedPage) {
  const offset = need(book, 'pageFileOffset')
  return path.join(book.scansPath, `p${String(printedPage + offset).padStart(3, '0')}.jpg`)
}

export function unitSpec(book, unit) {
  const units = need(book, 'units')
  const spec = units[unit]
  if (!spec) throw new Error(`books.json: Book ${book.number} has no ${unit} in "units"`)
  const trackKeys = []
  for (const r of spec.tracks) for (let t = r.from; t <= r.to; t++) trackKeys.push(`cd${r.cd}-track-${pad2(t)}`)
  return { ...spec, startPage: chapterPageRange(book, Number(unit.slice(5))).from, trackKeys }
}

export function trackFileName(book, track) {
  if (track.file === null) throw new MissingAudioFileError(`${track.trackKey}: track-map.json has "file": null (no usable source audio); the track cannot be uploaded`)
  if (book.audio.fileNaming === 'track-map') {
    if (typeof track.file !== 'string' || !track.file) throw new Error(`${track.trackKey}: track-map.json is missing "file"`)
    return track.file
  }
  const m = TRACK_KEY_RE.exec(track.trackKey ?? '')
  if (!m) throw new Error(`trackKey "${track.trackKey}" must match cdX-track-NN`)
  const derived = `cd${m[1]}-${m[2]}.mp3`
  if (track.file !== undefined && track.file !== derived) throw new Error(`${track.trackKey}: track-map.json lists "${track.file}", expected "${derived}"`)
  return derived
}

export function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
}

export function readJsonIfExists(p, fallback) {
  return p && fs.existsSync(p) ? readJson(p) : fallback
}

export function readTrackMap(book) {
  if (!fs.existsSync(book.trackMapPath)) throw new PendingValueError(`Missing ${book.trackMapPath} (created during Macro Audit).`)
  return readJson(book.trackMapPath)
}

export function loadAssetMaps() {
  const maps = {}
  const hashes = {}
  for (const n of BOOK_NUMBERS) {
    const raw = CONFIG.books[n]
    maps[n] = readJsonIfExists(raw.assetMap && path.resolve(WORKSPACE, raw.assetMap), {})
    hashes[n] = readJsonIfExists(raw.hashMap && path.resolve(WORKSPACE, raw.hashMap), {})
  }
  return { maps, hashes }
}

export function buildHashIndex({ maps, hashes }, preferBook) {
  const index = new Map()
  const order = [preferBook, ...BOOK_NUMBERS.filter((n) => n !== preferBook)]
  for (const n of order.reverse()) {
    for (const [slot, sha] of Object.entries(hashes[n] ?? {})) {
      const id = maps[n]?.[slot]
      if (typeof sha === 'string' && typeof id === 'string' && !slot.endsWith('-ebook')) index.set(sha, { id: id.toLowerCase(), slot, book: n })
    }
  }
  return index
}

export function slotOwnerBook(slot) {
  for (const n of BOOK_NUMBERS) if (CONFIG.books[n]?.slotPrefix && slot.startsWith(CONFIG.books[n].slotPrefix)) return n
  return null
}

export function parseEnv(filePath) {
  const out = {}
  for (const raw of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq > 0) out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim()
  }
  return out
}

export function repoRequire() {
  const repo = resolveRepo()
  const webPkg = path.join(repo, 'apps', 'web', 'package.json')
  if (!fs.existsSync(webPkg)) {
    throw new Error(`EBOOK_REPO=${repo} has no apps/web/package.json. Point EBOOK_REPO at a memox-learning worktree with node_modules installed.`)
  }
  return { repo, require: createRequire(webPkg) }
}

export async function adminClient() {
  const { repo, require } = repoRequire()
  const { createClient } = require('@supabase/supabase-js')
  const pubEnv = parseEnv(path.join(repo, 'apps', 'web', '.env.local'))
  const adminEnvPath = process.env.EBOOK_ADMIN_ENV ? path.resolve(process.env.EBOOK_ADMIN_ENV) : path.join(WORKSPACE, DEFAULTS.adminEnv)
  if (!fs.existsSync(adminEnvPath)) {
    throw new Error(`Missing admin credentials file at ${adminEnvPath}. Create it outside git (ADMIN_TEST_EMAIL=... / ADMIN_TEST_PASSWORD=...) or set EBOOK_ADMIN_ENV.`)
  }
  const admin = parseEnv(adminEnvPath)
  const sb = createClient(pubEnv.VITE_SUPABASE_URL, pubEnv.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await sb.auth.signInWithPassword({ email: admin.ADMIN_TEST_EMAIL, password: admin.ADMIN_TEST_PASSWORD })
  if (error || !data.user) throw new Error(`Auth failed: ${error?.message ?? 'no user'}`)
  return { sb, user: data.user, admin, repo, require }
}

export async function callMedia(sb, body) {
  const { data, error } = await sb.functions.invoke('media', { body })
  if (error) {
    let detail = error.message
    if (error.context instanceof Response) detail = await error.context.text().catch(() => detail)
    throw new Error(`media(${body.action}) failed: ${detail}`)
  }
  return data
}

export function parseArgs(argv, { multi = [] } = {}) {
  const args = {}
  for (const m of multi) args[m] = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) continue
    let key = a.slice(2)
    let val
    const eq = key.indexOf('=')
    if (eq !== -1) {
      val = key.slice(eq + 1)
      key = key.slice(0, eq)
    } else {
      const next = argv[i + 1]
      if (next === undefined || next.startsWith('--')) val = 'true'
      else {
        val = next
        i++
      }
    }
    if (multi.includes(key)) args[key].push(val)
    else args[key] = val
  }
  return args
}

export function bookFromArgs(args) {
  requireConfig()
  if (args.book === undefined || args.book === 'true') throw new Error(`Missing --book <${DIGITIZED_BOOKS.join('|')}>`)
  return getBook(args.book)
}

export function chaptersFromArgs(args, maxChapters = DEFAULTS.chapterCount) {
  if (args.chapters === undefined || args.chapters === 'true') return []
  const limit = Number.isInteger(maxChapters) && maxChapters > 0 ? maxChapters : DEFAULTS.chapterCount
  const list = String(args.chapters).split(/[\s,]+/).filter(Boolean).map(Number)
  for (const n of list) if (!Number.isInteger(n) || n < 1 || n > limit) throw new Error(`--chapters: "${n}" is not a valid chapter number 1..${limit}`)
  return list
}

export function baseUrlFromArgs(args, book) {
  const v = args['base-url'] ?? process.env.EBOOK_BASE_URL ?? book?.baseUrl ?? DEFAULTS.baseUrl
  return String(v).replace(/\/+$/, '')
}

export async function findBook(sb, book, columns = 'id') {
  const { data, error } = await sb.from('ebooks').select(columns).eq('slug', book.slug).is('deleted_at', null).maybeSingle()
  if (error) throw error
  if (!data) throw new Error(`${book.slug} is not on Supabase yet; run setup-book.mjs --book ${book.number} first`)
  return data
}

export function runMain(fn) {
  fn().catch((err) => {
    if (err instanceof PendingValueError) {
      console.error(`PENDING: ${err.message}`)
      process.exit(2)
    }
    console.error('FAILED:', err?.stack ?? err)
    process.exit(1)
  })
}
