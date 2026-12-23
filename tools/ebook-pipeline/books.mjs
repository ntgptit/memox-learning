// Shared configuration, EB8 path guards, strict CLI parsing, and Supabase/Media helpers for tools/ebook-pipeline.
// Copyrighted book manifests (books.json), scans, audio, art, outputs, and admin credentials MUST stay OUTSIDE git (EB8)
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
  allowedOrigins: ['https://memox-learning.vercel.app'],
  supabaseProjectRef: null,
}

export function resolveRepo() {
  return process.env.EBOOK_REPO ? path.resolve(process.env.EBOOK_REPO) : DEFAULT_REPO
}

function realOrResolved(targetPath) {
  const abs = path.resolve(targetPath)
  const missing = []
  let cur = abs
  while (!fs.existsSync(cur)) {
    const parent = path.dirname(cur)
    if (parent === cur) return abs
    missing.unshift(path.basename(cur))
    cur = parent
  }
  const realBase = fs.realpathSync(cur)
  return missing.length ? path.join(realBase, ...missing) : realBase
}

function isSubPath(child, parent) {
  const norm = (p) => (process.platform === 'win32' ? p.toLowerCase() : p)
  const rel = path.relative(norm(parent), norm(child))
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !rel.startsWith('../') && !path.isAbsolute(rel))
}

export function assertOutsideRepo(targetPath, label = 'path', repo = resolveRepo()) {
  if (!targetPath) throw new Error(`EB8 guard: ${label} is empty`)
  const resolvedTarget = realOrResolved(targetPath)
  const resolvedRepo = realOrResolved(repo)
  const resolvedDefault = realOrResolved(DEFAULT_REPO)
  if (isSubPath(resolvedTarget, resolvedRepo) || isSubPath(resolvedTarget, resolvedDefault)) {
    throw new Error(`EB8 violation: ${label} (${resolvedTarget}) must be OUTSIDE the git repository (${resolvedRepo})`)
  }
  return resolvedTarget
}

export const CONFIG_PATH = process.env.EBOOK_BOOKS_JSON
  ? path.resolve(process.env.EBOOK_BOOKS_JSON)
  : process.env.EBOOK_WORKSPACE
    ? path.join(path.resolve(process.env.EBOOK_WORKSPACE), 'books.json')
    : null

export const WORKSPACE = process.env.EBOOK_WORKSPACE
  ? path.resolve(process.env.EBOOK_WORKSPACE)
  : CONFIG_PATH
    ? path.dirname(CONFIG_PATH)
    : null
export const SCRATCH = WORKSPACE
export const CONFIG_LOADED = Boolean(CONFIG_PATH && fs.existsSync(CONFIG_PATH))

const CONFIG = CONFIG_LOADED
  ? JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8').replace(/^\uFEFF/, ''))
  : { defaults: DEFAULT_DEFAULTS, books: {} }

export const DEFAULTS = { ...DEFAULT_DEFAULTS, ...(CONFIG.defaults ?? {}) }
export const BOOK_NUMBERS = Object.keys(CONFIG.books ?? {}).map(Number).sort((a, b) => a - b)
export const DIGITIZED_BOOKS = BOOK_NUMBERS.filter((n) => !CONFIG.books[n]?.legacy)

export class PendingValueError extends Error {}
export class MissingAudioFileError extends Error {}
export class ConfigMissingError extends Error {}

export const pad2 = (n) => String(n).padStart(2, '0')
export const pad3 = (n) => String(n).padStart(3, '0')
export const TRACK_KEY_RE = /^(?:cd([1-9])-track-(\d{2})|track-(\d{3}))$/

export function formatTrackKey(cd, trackNo) {
  if (cd === undefined || cd === null) return `track-${pad3(trackNo)}`
  return `cd${cd}-track-${pad2(trackNo)}`
}

export function expectedTrackLabel(trackKey) {
  const m = TRACK_KEY_RE.exec(String(trackKey ?? ''))
  if (!m) return null
  if (m[1] !== undefined) return `CD${m[1]} TRACK ${m[2]}`
  const num = Number.parseInt(m[3], 10)
  if (!Number.isInteger(num) || num < 1) return null
  return `Track ${num < 100 ? pad2(num) : String(num)}`
}

export function formatTrackRange(range) {
  if (range.cd === undefined || range.cd === null) return `track-${pad3(range.from)}..${pad3(range.to)}`
  return `cd${range.cd}-track-${pad2(range.from)}..${pad2(range.to)}`
}

export function bookTranslationLanguages(book) {
  if (Array.isArray(book?.translationLanguages) && book.translationLanguages.length > 0) {
    const langs = book.translationLanguages
      .map((entry) => (typeof entry === 'string' ? entry : entry?.code))
      .filter((code) => typeof code === 'string' && code.trim().length > 0)
    if (langs.length > 0) return langs
  }
  return ['vi']
}

export function getDeclaredSlotPrefixes(excludeBookNo = null) {
  const prefixes = []
  for (const n of BOOK_NUMBERS) {
    if (excludeBookNo !== null && n === excludeBookNo) continue
    const p = CONFIG.books[n]?.slotPrefix
    if (typeof p === 'string' && p.length > 0) prefixes.push(p)
  }
  return prefixes
}

export function requireConfig({ allowInRepo = false } = {}) {
  if (!CONFIG_PATH || !CONFIG_LOADED) {
    throw new ConfigMissingError(
      `Missing books.json${CONFIG_PATH ? ` at ${CONFIG_PATH}` : ''}. Copy tools/ebook-pipeline/books.example.json to your external workspace (outside git, EB8) and set EBOOK_WORKSPACE=<dir> or EBOOK_BOOKS_JSON=<file>.`,
    )
  }
  if (!allowInRepo && process.env.EBOOK_ALLOW_IN_REPO_FIXTURES !== '1') {
    assertOutsideRepo(CONFIG_PATH, 'books.json')
    if (WORKSPACE) assertOutsideRepo(WORKSPACE, 'EBOOK_WORKSPACE')
  }
}

export function getBook(n, opts = {}) {
  requireConfig(opts)
  const num = Number(n)
  const raw = CONFIG.books[num]
  if (!raw || raw.legacy) throw new Error(`--book ${n}: must be one of ${DIGITIZED_BOOKS.join('|')}`)
  const abs = (p) => (p ? path.resolve(WORKSPACE, p) : null)
  const dir = abs(raw.workDir)
  return {
    ...raw,
    number: num,
    slug: raw.slug ?? `korean-general-book-${num}`,
    templateKey: raw.templateKey ?? `korean-general/book-${num}`,
    dir,
    assetMapPath: abs(raw.assetMap),
    hashMapPath: abs(raw.hashMap),
    assetCachePath: path.join(dir, `book-${num}-r2-cache.json`),
    scansPath: abs(raw.scansDir),
    audioPath: abs(raw.audio?.dir),
    coverPath: abs(raw.cover?.file),
    trackMapPath: path.join(dir, 'track-map.json'),
    gateDir: path.join(dir, 'gate'),
    artRoot: path.join(dir, 'art'),
    dbFile: path.join(dir, `book-${num}-db.json`),
    checkpointDir: path.join(dir, 'audio-checkpoints'),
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

export function extractPrintedPageNumber(pageLabel) {
  if (typeof pageLabel !== 'string') return null
  const m = /^\s*(?:tr\.\s*|p\.\s*)?(\d+)(?:\s*쪽)?\s*$/i.exec(pageLabel)
  if (!m) return null
  const n = Number.parseInt(m[1], 10)
  return Number.isSafeInteger(n) && n > 0 ? n : null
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
  for (const r of spec.tracks) for (let t = r.from; t <= r.to; t++) trackKeys.push(formatTrackKey(r.cd, t))
  return { ...spec, startPage: chapterPageRange(book, Number(unit.slice(5))).from, trackKeys }
}

const SAFE_AUDIO_EXT_RE = /\.(mp3|m4a|ogg|opus|wav)$/i

export function trackFileName(book, track) {
  if (track.file === null) throw new MissingAudioFileError(`${track.trackKey}: track-map.json has "file": null (no usable source audio); the track cannot be uploaded`)
  if (book.audio.fileNaming === 'track-map') {
    if (typeof track.file !== 'string' || !track.file) throw new Error(`${track.trackKey}: track-map.json is missing "file"`)
    if (path.isAbsolute(track.file) || track.file.includes('/') || track.file.includes('\\') || track.file.includes('..')) {
      throw new Error(`${track.trackKey}: unsafe audio file name "${track.file}" (must be a plain file name inside audio dir)`)
    }
    if (!SAFE_AUDIO_EXT_RE.test(track.file)) {
      throw new Error(`${track.trackKey}: unsupported audio extension "${track.file}"`)
    }
    return track.file
  }
  const m = TRACK_KEY_RE.exec(track.trackKey ?? '')
  if (!m || !expectedTrackLabel(track.trackKey)) throw new Error(`trackKey "${track.trackKey}" must match cdX-track-NN or track-NNN`)
  const derived = m[1] !== undefined ? `cd${m[1]}-${m[2]}.mp3` : `${m[3]}.mp3`
  if (track.file !== undefined && track.file !== derived) throw new Error(`${track.trackKey}: track-map.json lists "${track.file}", expected "${derived}"`)
  return derived
}

export function resolveSafeAudioPath(audioDir, fileName) {
  if (!audioDir || !fs.existsSync(audioDir)) throw new Error(`Missing audio directory: ${audioDir}`)
  if (typeof fileName !== 'string' || !fileName || path.isAbsolute(fileName) || fileName.includes('/') || fileName.includes('\\') || fileName.includes('..')) {
    throw new Error(`Unsafe audio file name: "${fileName}"`)
  }
  if (!SAFE_AUDIO_EXT_RE.test(fileName)) throw new Error(`Unsupported audio file extension: "${fileName}"`)
  const realDir = fs.realpathSync(audioDir)
  const candidate = path.join(realDir, fileName)
  if (!fs.existsSync(candidate)) throw new Error(`Missing audio file: ${candidate}`)
  const realFile = fs.realpathSync(candidate)
  if (!isSubPath(realFile, realDir) || realFile === realDir) {
    throw new Error(`Audio path escapes audio directory: "${fileName}" -> ${realFile}`)
  }
  const st = fs.statSync(realFile)
  if (!st.isFile()) throw new Error(`Audio path is not a regular file: ${realFile}`)
  return realFile
}

export function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
}

export function readJsonIfExists(p, fallback) {
  return p && fs.existsSync(p) ? readJson(p) : fallback
}

export function writeJsonAtomic(filePath, value) {
  assertOutsideRepo(filePath, path.basename(filePath))
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8')
  fs.renameSync(tmp, filePath)
}

export function withFileLock(lockPath, fn, { timeoutMs = 15000, staleMs = 120000 } = {}) {
  assertOutsideRepo(lockPath, 'lock file')
  fs.mkdirSync(path.dirname(lockPath), { recursive: true })
  const deadline = Date.now() + timeoutMs
  let fd = null
  while (fd === null) {
    try {
      fd = fs.openSync(lockPath, 'wx')
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }) + '\n')
    } catch (err) {
      if (err?.code !== 'EEXIST') throw err
      try {
        const st = fs.statSync(lockPath)
        if (Date.now() - st.mtimeMs > staleMs) {
          fs.unlinkSync(lockPath)
          continue
        }
      } catch {
        continue
      }
      if (Date.now() > deadline) throw new Error(`Timed out waiting for lock ${lockPath}`)
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
    }
  }
  try {
    return fn()
  } finally {
    try {
      fs.closeSync(fd)
    } catch {}
    try {
      fs.unlinkSync(lockPath)
    } catch {}
  }
}

export function readTrackMap(book) {
  if (!fs.existsSync(book.trackMapPath)) throw new PendingValueError(`Missing ${book.trackMapPath} (created during Macro Audit).`)
  return readJson(book.trackMapPath)
}

// Unified asset cache loader: prefers book-N-r2-cache.json records ({ assetId, sha256, projectRef, published }),
// while still reading legacy split assetMap/hashMap files for backward compatibility.
export function loadAssetMaps(projectRef = null) {
  const maps = {}
  const hashes = {}
  const records = {}
  for (const n of BOOK_NUMBERS) {
    const raw = CONFIG.books[n]
    const legacyMap = readJsonIfExists(raw.assetMap && WORKSPACE && path.resolve(WORKSPACE, raw.assetMap), {})
    const legacyHash = readJsonIfExists(raw.hashMap && WORKSPACE && path.resolve(WORKSPACE, raw.hashMap), {})
    const cachePath = raw.workDir && WORKSPACE ? path.join(path.resolve(WORKSPACE, raw.workDir), `book-${n}-r2-cache.json`) : null
    const unified = readJsonIfExists(cachePath, {})
    const mergedMap = {}
    const mergedHash = {}
    const mergedRecs = {}
    for (const [slot, id] of Object.entries(legacyMap)) {
      if (typeof id !== 'string' || slot.endsWith('-ebook')) continue
      const sha = typeof legacyHash[slot] === 'string' ? legacyHash[slot] : null
      mergedRecs[slot] = { assetId: id.toLowerCase(), sha256: sha, projectRef: null, published: null, legacy: true }
      mergedMap[slot] = id.toLowerCase()
      if (sha) mergedHash[slot] = sha
    }
    for (const [slot, rec] of Object.entries(unified)) {
      if (!rec || typeof rec !== 'object' || typeof rec.assetId !== 'string') continue
      if (projectRef && rec.projectRef && rec.projectRef !== projectRef) continue
      mergedRecs[slot] = {
        assetId: rec.assetId.toLowerCase(),
        sha256: typeof rec.sha256 === 'string' ? rec.sha256 : null,
        projectRef: rec.projectRef ?? null,
        published: rec.published === true,
        legacy: false,
      }
      mergedMap[slot] = rec.assetId.toLowerCase()
      if (typeof rec.sha256 === 'string') mergedHash[slot] = rec.sha256
    }
    maps[n] = mergedMap
    hashes[n] = mergedHash
    records[n] = mergedRecs
  }
  return { maps, hashes, records }
}

export function buildHashIndex({ maps, hashes, records = {} }, preferBook) {
  const index = new Map()
  const order = [preferBook, ...BOOK_NUMBERS.filter((n) => n !== preferBook)]
  for (const n of order.reverse()) {
    const recs = records[n]
    if (recs && Object.keys(recs).length > 0) {
      for (const [slot, rec] of Object.entries(recs)) {
        if (typeof rec.sha256 === 'string' && typeof rec.assetId === 'string' && !slot.endsWith('-ebook')) {
          index.set(rec.sha256, { id: rec.assetId.toLowerCase(), slot, book: n, published: rec.published === true })
        }
      }
      continue
    }
    for (const [slot, sha] of Object.entries(hashes[n] ?? {})) {
      const id = maps[n]?.[slot]
      if (typeof sha === 'string' && typeof id === 'string' && !slot.endsWith('-ebook')) {
        index.set(sha, { id: id.toLowerCase(), slot, book: n, published: null })
      }
    }
  }
  return index
}

export function slotOwnerBook(slot) {
  for (const n of BOOK_NUMBERS) if (CONFIG.books[n]?.slotPrefix && slot.startsWith(CONFIG.books[n].slotPrefix)) return n
  return null
}

export function assetCachePathForBook(bookNo) {
  const raw = CONFIG.books?.[bookNo]
  if (!raw?.workDir || !WORKSPACE) return null
  return path.join(path.resolve(WORKSPACE, raw.workDir), `book-${bookNo}-r2-cache.json`)
}

export function parseEnv(filePath) {
  const out = {}
  for (const raw of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq > 0) {
      let val = line.slice(eq + 1).trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      out[line.slice(0, eq).trim()] = val
    }
  }
  return out
}

// Strict bidirectional + ownership audio track parity check shared by deploy-chapter.mjs and compare-deploy-payload.mjs (B22).
// Single-chapter tracks MUST be owned by chapterId (never null); only tracks explicitly shared across multiple units allow null.
export function verifyAudioTrackParity(requestedTracks, dbTracks, chapterId, book = null) {
  const sharedTrackKeys = new Set()
  if (book?.units && typeof book.units === 'object') {
    const claimCount = new Map()
    for (const spec of Object.values(book.units)) {
      const seenInUnit = new Set()
      for (const r of spec?.tracks ?? []) {
        for (let t = r.from; t <= r.to; t++) seenInUnit.add(formatTrackKey(r.cd, t))
      }
      for (const tk of seenInUnit) claimCount.set(tk, (claimCount.get(tk) ?? 0) + 1)
    }
    for (const [tk, count] of claimCount.entries()) {
      if (count > 1) sharedTrackKeys.add(tk)
    }
  } else if (book?.trackMapPath && fs.existsSync(book.trackMapPath)) {
    const tm = readJsonIfExists(book.trackMapPath, null)
    for (const t of tm?.tracks ?? []) {
      if (t?.trackKey && (t.chapter === null || t.shared === true)) sharedTrackKeys.add(t.trackKey)
    }
  }

  const requested = Array.isArray(requestedTracks) ? requestedTracks : []
  const requestedKeySet = new Set(requested.map((t) => t.trackKey))
  const dbByKey = new Map((dbTracks ?? []).map((t) => [t.track_key, t]))
  const mismatches = []

  for (const t of requested) {
    const row = dbByKey.get(t.trackKey)
    if (!row) {
      mismatches.push(`missing:${t.trackKey}`)
      continue
    }
    if (row.label !== t.label) {
      mismatches.push(`label:${t.trackKey}(${t.label}!=${row.label})`)
    }
    const isShared = sharedTrackKeys.has(t.trackKey)
    const ownerOk = isShared ? row.chapter_id === null || row.chapter_id === chapterId : row.chapter_id === chapterId
    if (!ownerOk) {
      mismatches.push(`owner:${t.trackKey}(expected=${isShared ? `null|${chapterId}` : chapterId},actual=${row.chapter_id})`)
    }
  }

  for (const row of dbTracks ?? []) {
    if (row.chapter_id === chapterId && !requestedKeySet.has(row.track_key)) {
      mismatches.push(`extra-db-chapter-track:${row.track_key}`)
    }
  }
  return mismatches
}

export function extractSupabaseProjectRef(supabaseUrl) {
  try {
    const u = new URL(supabaseUrl)
    const m = /^([a-z0-9-]+)\.supabase\.co$/i.exec(u.hostname)
    return m ? m[1].toLowerCase() : u.host.toLowerCase()
  } catch {
    return null
  }
}

export function resolveBackendProfile(book = null) {
  const repo = resolveRepo()
  const envFile = process.env.EBOOK_SUPABASE_ENV
    ? path.resolve(process.env.EBOOK_SUPABASE_ENV)
    : book?.supabaseEnv && WORKSPACE
      ? path.resolve(WORKSPACE, book.supabaseEnv)
      : path.join(repo, 'apps', 'web', '.env.local')
  if (!fs.existsSync(envFile)) throw new Error(`Missing Supabase env file at ${envFile}`)
  const pubEnv = parseEnv(envFile)
  if (!pubEnv.VITE_SUPABASE_URL || !pubEnv.VITE_SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(`${envFile} must define VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY`)
  }
  const actualRef = extractSupabaseProjectRef(pubEnv.VITE_SUPABASE_URL)
  const expectedRef = (process.env.EBOOK_TARGET_PROJECT ?? book?.supabaseProjectRef ?? DEFAULTS.supabaseProjectRef ?? '').trim().toLowerCase() || null
  if (expectedRef && actualRef !== expectedRef) {
    throw new Error(
      `Backend project mismatch: ${envFile} targets "${actualRef}" (${pubEnv.VITE_SUPABASE_URL}), but expected "${expectedRef}" (EBOOK_TARGET_PROJECT / books.json supabaseProjectRef). Refusing to continue.`,
    )
  }
  return { repo, envFile, pubEnv, projectRef: actualRef, expectedRef }
}

export function repoRequire() {
  const repo = resolveRepo()
  const webPkg = path.join(repo, 'apps', 'web', 'package.json')
  if (!fs.existsSync(webPkg)) {
    throw new Error(`EBOOK_REPO=${repo} has no apps/web/package.json. Point EBOOK_REPO at a memox-learning worktree with node_modules installed.`)
  }
  return { repo, require: createRequire(webPkg) }
}

export async function adminClient({ book = null, requireExplicitTarget = false } = {}) {
  const { repo, require } = repoRequire()
  const profile = resolveBackendProfile(book)
  if (requireExplicitTarget && !profile.expectedRef) {
    throw new Error(
      `Write protection: set non-blank EBOOK_TARGET_PROJECT=<supabase-project-ref> (or defaults.supabaseProjectRef in books.json) matching "${profile.projectRef}" before running mutating DB/R2 commands.`,
    )
  }
  const { createClient } = require('@supabase/supabase-js')
  const adminEnvPath = process.env.EBOOK_ADMIN_ENV
    ? path.resolve(process.env.EBOOK_ADMIN_ENV)
    : WORKSPACE
      ? path.join(WORKSPACE, DEFAULTS.adminEnv)
      : null
  if (!adminEnvPath || !fs.existsSync(adminEnvPath)) {
    throw new Error(`Missing admin credentials file${adminEnvPath ? ` at ${adminEnvPath}` : ''}. Create it outside git (ADMIN_TEST_EMAIL=... / ADMIN_TEST_PASSWORD=...) or set EBOOK_ADMIN_ENV.`)
  }
  assertOutsideRepo(adminEnvPath, 'admin credentials file', repo)
  const admin = parseEnv(adminEnvPath)
  const sb = createClient(profile.pubEnv.VITE_SUPABASE_URL, profile.pubEnv.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await sb.auth.signInWithPassword({ email: admin.ADMIN_TEST_EMAIL, password: admin.ADMIN_TEST_PASSWORD })
  if (error || !data.user) throw new Error(`Auth failed: ${error?.message ?? 'no user'}`)
  return { sb, user: data.user, admin, repo, require, projectRef: profile.projectRef, supabaseUrl: profile.pubEnv.VITE_SUPABASE_URL }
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

export function parseArgs(argv, { multi = [], known = null, boolean = [] } = {}) {
  const args = {}
  const knownSet = known ? new Set([...known, ...multi, ...boolean]) : null
  const boolSet = new Set(boolean)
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
      if (boolSet.has(key)) throw new Error(`Boolean flag --${key} takes no value`)
    } else if (boolSet.has(key)) {
      val = 'true'
    } else {
      const next = argv[i + 1]
      if (next === undefined || next.startsWith('--')) {
        if (knownSet && !boolSet.has(key) && knownSet.has(key)) {
          throw new Error(`Flag --${key} requires a value`)
        }
        val = 'true'
      } else {
        val = next
        i++
      }
    }
    if (knownSet && !knownSet.has(key)) {
      throw new Error(`Unknown CLI flag: --${key}`)
    }
    if (multi.includes(key)) args[key].push(val)
    else args[key] = val
  }
  return args
}

export function parseStrictPositiveInt(raw, label, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  const s = String(raw ?? '').trim()
  if (!/^\d+$/.test(s)) throw new Error(`${label}: "${raw}" is not a valid integer (${min}..${max})`)
  const n = Number.parseInt(s, 10)
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    throw new Error(`${label}: ${n} out of range (${min}..${max})`)
  }
  return n
}

export function bookFromArgs(args) {
  requireConfig()
  if (args.book === undefined || args.book === 'true') throw new Error(`Missing --book <${DIGITIZED_BOOKS.join('|')}>`)
  return getBook(args.book)
}

export function chaptersFromArgs(args, maxChapters = DEFAULTS.chapterCount) {
  if (args.chapters === undefined) return []
  if (args.chapters === 'true' || String(args.chapters).trim() === '') throw new Error('--chapters requires a chapter number list')
  const limit = Number.isInteger(maxChapters) && maxChapters > 0 ? maxChapters : DEFAULTS.chapterCount
  const rawTokens = String(args.chapters).split(/[\s,]+/).filter(Boolean)
  if (rawTokens.length === 0) throw new Error('--chapters cannot be empty')
  const list = []
  for (const tok of rawTokens) {
    if (!/^\d+$/.test(tok)) throw new Error(`--chapters: "${tok}" is not a valid chapter number 1..${limit}`)
    const n = Number.parseInt(tok, 10)
    if (!Number.isInteger(n) || n < 1 || n > limit) throw new Error(`--chapters: "${tok}" is not a valid chapter number 1..${limit}`)
    if (!list.includes(n)) list.push(n)
  }
  return list
}

export function baseUrlFromArgs(args, book) {
  const v = args['base-url'] ?? args.base ?? process.env.EBOOK_BASE_URL ?? book?.baseUrl ?? DEFAULTS.baseUrl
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
