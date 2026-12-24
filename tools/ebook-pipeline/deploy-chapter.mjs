// Deploy one chapter of Book N: validate candidate strictly (Zod + migrator + custom blocks +
// semantic diff + retired IDs + multi-language preservation + strict C1 audio manifest + full
// preflight media resolution) BEFORE any DB/R2 write; upload/publish referenced art with unified
// locked sha256 cache; save draft & atomically publish revision; verify full live DB readback.
// Usage:
//   node tools/ebook-pipeline/deploy-chapter.mjs --book N --unit unit-XX
//       [--chapter-number N --allow-chapter-override] [--title "..."] [--page-range "A–B"]
//       [--art-dir DIR ...] [--min-template-version V] [--expected-revision UUID|null]
//       [--force-reupload] [--publish-book [--allow-partial-book]] [--allow-drop-languages]
//       [--trust-legacy-cache] [--dry-run [--out FILE]]
//   node tools/ebook-pipeline/deploy-chapter.mjs --book N --publish-book [--allow-partial-book] [--dry-run]
//   node tools/ebook-pipeline/deploy-chapter.mjs --book N --upload-only --art-dir DIR [--dry-run]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import {
  DEFAULTS,
  adminClient,
  assertOutsideRepo,
  assetCachePathForBook,
  bookFromArgs,
  bookTranslationLanguages,
  buildHashIndex,
  callMedia,
  chapterPageRange,
  expectedTrackLabel,
  formatTrackKey,
  loadAssetMaps,
  need,
  pad2,
  parseArgs,
  parseStrictPositiveInt,
  readJson,
  readJsonIfExists,
  resolveRepo,
  runMain,
  slotOwnerBook,
  verifyAudioTrackParity,
  withFileLock,
  writeJsonAtomic,
} from './books.mjs'
import { addChapterTitle, checkExplanations, formatCoverage, readUnitExplanationInputs } from './explanation-marks.mjs'
import { loadKitSchema, remapDocumentMedia, validateStrictDocument } from './strict-schema-guard.mjs'
import { collectCueEntries } from './interaction-cues.mjs'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function canonicalValue(value) {
  if (Array.isArray(value)) return value.map(canonicalValue)
  if (value !== null && typeof value === 'object') {
    const sorted = {}
    for (const [k, v] of Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
      if (v !== undefined) sorted[k] = canonicalValue(v)
    }
    return sorted
  }
  return value
}

export function computeCandidateHash(input) {
  const canonical = JSON.stringify(
    canonicalValue({
      schemaVersion: input.schemaVersion,
      minTemplateVersion: input.minTemplateVersion,
      document: input.document,
      translations: input.translations,
      mediaAssetIds: [...input.mediaAssetIds].sort(),
    }),
  )
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex')
}

export function remapDocument(doc, resolveSlot) {
  return remapDocumentMedia(doc, resolveSlot)
}

function provisionalUuid(sha256) {
  const hex = String(sha256).replace(/[^0-9a-f]/gi, '').padEnd(32, '0').toLowerCase()
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

function defaultArtDirs(book, chapter) {
  const configured = book.artDirs?.[String(chapter)]
  if (configured) return configured.map((d) => path.join(book.artRoot, d))
  const tag = `unit-${String(chapter).padStart(2, '0')}`
  if (!fs.existsSync(book.artRoot)) return []
  const dirs = fs
    .readdirSync(book.artRoot, { withFileTypes: true })
    .filter((e) => e.isDirectory() && (e.name === tag || (e.name.startsWith(`${tag}-`) && !/-r\d+[a-z]?$/.test(e.name))))
    .map((e) => e.name)
    .sort()
  if (book.sharedArtDir && fs.existsSync(path.join(book.artRoot, book.sharedArtDir))) dirs.push(book.sharedArtDir)
  return dirs.map((d) => path.join(book.artRoot, d))
}

async function uploadWebp(sb, filePath, originalName, context) {
  const bytes = fs.readFileSync(filePath)
  const grant = await callMedia(sb, {
    action: 'upload-url',
    mimeType: 'image/webp',
    size: bytes.byteLength,
    name: originalName,
    module: context.module,
    entityType: context.entityType,
    entityId: context.entityId,
  })
  const putRes = await fetch(grant.upload.url, { method: 'PUT', headers: grant.upload.headers, body: bytes })
  if (!putRes.ok) throw new Error(`R2 PUT failed (${putRes.status}) for ${originalName}`)
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const done = await callMedia(sb, { action: 'complete-upload', uploadId: grant.uploadId })
      return String(done.assetId).toLowerCase()
    } catch (err) {
      if (attempt === 5) throw err
      await new Promise((r) => setTimeout(r, 800 * attempt))
    }
  }
  throw new Error(`complete-upload exhausted retries for ${originalName}`)
}

async function runPool(items, concurrency, worker) {
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (next < items.length) {
        const idx = next++
        await worker(items[idx], idx)
      }
    }),
  )
}

function getCacheRecord(cache, bookNo, slotKey, projectRef = null) {
  const rec = cache.records?.[bookNo]?.[slotKey]
  if (rec && rec.assetId) {
    if (projectRef && rec.projectRef && rec.projectRef !== projectRef) return null
    return rec
  }
  const id = cache.maps?.[bookNo]?.[slotKey]
  if (!id) return null
  const sha = cache.hashes?.[bookNo]?.[slotKey] ?? null
  return { assetId: id.toLowerCase(), sha256: sha, projectRef: null, published: null, legacy: true }
}

// Decide per local file whether to upload or reuse using strictly same-owner records (B16: never fall back to a consuming book's cache for another book's slot).
export function planAssets(book, files, cache, { forceReupload = false, projectRef = null, trustLegacyCache = false } = {}) {
  const index = buildHashIndex(cache, book.number)
  const plan = []

  for (const f of files) {
    const owner = slotOwnerBook(f.slotKey) ?? book.number
    const rec = getCacheRecord(cache, owner, f.slotKey, projectRef)
    if (forceReupload) {
      plan.push({ ...f, action: 'upload', reason: 'force-reupload', needsPublish: true })
    } else if (rec && rec.sha256 === f.sha256) {
      plan.push({ ...f, action: 'reuse', reason: 'slot-hash-match', assetId: rec.assetId, needsPublish: rec.published !== true })
    } else if (index.has(f.sha256)) {
      const hit = index.get(f.sha256)
      plan.push({ ...f, action: 'reuse', reason: `same-content-as ${hit.slot} (book ${hit.book})`, assetId: hit.id, needsPublish: hit.published !== true })
    } else if (trustLegacyCache && rec && rec.legacy && rec.sha256 === null) {
      plan.push({ ...f, action: 'reuse', reason: `legacy-slot book ${owner} (trusted via --trust-legacy-cache)`, assetId: rec.assetId, needsPublish: true })
    } else {
      plan.push({ ...f, action: 'upload', reason: rec ? (rec.sha256 === null ? 'legacy-unhashed-slot' : 'content-changed') : 'new-slot', needsPublish: true })
    }
  }
  return plan
}

// Resolve referenced slots that have no local WebP file in artDirs:
// enforce strictly same-owner cache verification (B16: no cross-owner fallback to consuming book),
// refuse unhashed legacy records unless --trust-legacy-cache, and surface unpublished cached IDs for publish-batch (B15).
export function resolveReferencedCacheOnlySlots(book, referencedSlots, localSlotSet, cache, { projectRef = null, trustLegacyCache = false } = {}) {
  const resolved = {}
  const needPublish = []
  for (const slot of referencedSlots ?? []) {
    if (UUID_RE.test(slot) || localSlotSet.has(slot)) continue
    const owner = slotOwnerBook(slot) ?? book.number
    const rec = getCacheRecord(cache, owner, slot, projectRef)
    if (!rec) {
      throw new Error(
        `Unresolved media slot "${slot}" (owner book ${owner}): no local WebP in art dirs and no verified cache record in owner book ${owner} for project ${projectRef ?? 'current'}`,
      )
    }
    if (rec.sha256 === null && !trustLegacyCache) {
      throw new Error(
        `Unverified legacy slot "${slot}" (owner book ${owner}): no local WebP and no recorded sha256; provide the WebP file or pass --trust-legacy-cache`,
      )
    }
    resolved[slot] = rec.assetId.toLowerCase()
    if (rec.published !== true) {
      needPublish.push({ slotKey: slot, assetId: rec.assetId.toLowerCase(), sha256: rec.sha256 })
    }
  }
  return { resolved, needPublish }
}

// Strict C1 audio manifest contract (B09): require exact explicit label (never invent missing label),
// reject duplicate/invalid trackKeys, and enforce exact set equality against cues used in the document.
export function validateAudioManifestRows(audioTracksRaw, usedTrackKeys = null) {
  const list = Array.isArray(audioTracksRaw) ? audioTracksRaw : Array.isArray(audioTracksRaw?.tracks) ? audioTracksRaw.tracks : null
  if (!list) throw new Error('audio-tracks.json must be an array or an object with a "tracks" array')
  const seen = new Set()
  const normalized = []
  for (let i = 0; i < list.length; i++) {
    const t = list[i]
    const trackKey = typeof (t?.trackKey ?? t?.track_key) === 'string' ? String(t.trackKey ?? t.track_key).trim() : ''
    const expectedLabel = expectedTrackLabel(trackKey)
    if (!expectedLabel) throw new Error(`audio-tracks.json[${i}]: invalid trackKey "${trackKey}" (expected cdX-track-NN or track-NNN)`)
    if (seen.has(trackKey)) throw new Error(`audio-tracks.json[${i}]: duplicate trackKey "${trackKey}"`)
    seen.add(trackKey)
    if (typeof t?.label !== 'string' || t.label.trim() !== expectedLabel) {
      throw new Error(`audio-tracks.json[${i}]: label ${JSON.stringify(t?.label)}, expected "${expectedLabel}"`)
    }
    normalized.push({ trackKey, label: expectedLabel })
  }
  if (usedTrackKeys instanceof Set) {
    for (const tk of seen) {
      if (!usedTrackKeys.has(tk)) {
        throw new Error(`AUDIO_MANIFEST_UNUSED_TRACK: "${tk}" declared in audio-tracks.json but unused by any cue in the document`)
      }
    }
    for (const tk of usedTrackKeys) {
      if (!seen.has(tk)) {
        throw new Error(`AUDIO_MANIFEST_MISSING_TRACK: "${tk}" used by document cue(s) but absent from audio-tracks.json`)
      }
    }
  }
  return normalized
}

async function publishAndVerifyMediaBatch(sb, ids, onPublished) {
  const unique = [...new Set(ids.map((x) => x.toLowerCase()))]
  const failed = []
  for (let i = 0; i < unique.length; i += 20) {
    const batch = unique.slice(i, i + 20)
    const batchRes = await callMedia(sb, { action: 'publish-batch', ids: batch })
    console.log('publish-batch summary:', batchRes.summary)
    const results = Array.isArray(batchRes.results) ? batchRes.results : []
    for (const id of batch) {
      const row = results.find((r) => String(r.id).toLowerCase() === id)
      if (row && (row.status === 'published' || row.status === 'already_published')) {
        onPublished(id)
      } else {
        failed.push({ id, row: row ?? 'missing-result' })
      }
    }
  }
  if (failed.length > 0) throw new Error(`publish-batch failed for ${failed.length} asset(s): ${JSON.stringify(failed)}`)
}

// Unified parent-book readiness & publish helper used by BOTH standalone --publish-book and combined --unit --publish-book (B12):
// verifies exact configured chapter set 1..book.chapterCount, published translation language, AND required audio track attachments.
async function publishParentBookIfReady(sb, book, existingBook, { allowPartialBook = false, allowMissing = new Set(), dryRun = false } = {}) {
  const { data: chs, error: chErr } = await sb
    .from('ebook_chapters')
    .select('chapter_number, status, published_revision_id')
    .eq('ebook_id', existingBook.id)
    .is('deleted_at', null)
  if (chErr) throw chErr
  const ready = (chs ?? []).filter((c) => c.status === 'published' && c.published_revision_id)
  const readyNums = new Set(ready.map((c) => Number(c.chapter_number)))
  const missingChapters = []
  for (let n = 1; n <= book.chapterCount; n++) {
    if (!readyNums.has(n)) missingChapters.push(n)
  }
  const unexpectedChapters = [...readyNums].filter((n) => !Number.isInteger(n) || n < 1 || n > book.chapterCount).sort((a, b) => a - b)
  if (!allowPartialBook && (missingChapters.length > 0 || unexpectedChapters.length > 0)) {
    throw new Error(
      `Refusing --publish-book: configured chapter set 1..${book.chapterCount} is incomplete ` +
        `(missing: [${missingChapters.join(', ')}]${unexpectedChapters.length ? `, unexpected: [${unexpectedChapters.join(', ')}]` : ''}; pass --allow-partial-book to override).`,
    )
  }
  if (allowPartialBook && ready.length === 0) {
    throw new Error(`Refusing --publish-book: ${book.slug} has 0 published chapters`)
  }
  const { data: langs, error: lErr } = await sb
    .from('ebook_translation_languages')
    .select('language_id, status')
    .eq('ebook_id', existingBook.id)
  if (lErr) throw lErr
  if (!(langs ?? []).some((l) => l.status === 'published')) {
    throw new Error(`Refusing --publish-book: ${book.slug} has no published translation language`)
  }
  // B12: verify all required audio track slots are attached & published before promoting the parent book.
  const { data: dbTracks, error: trkErr } = await sb
    .from('ebook_audio_tracks')
    .select('track_key, media_asset_id, status')
    .eq('ebook_id', existingBook.id)
  if (trkErr) throw trkErr
  if (!allowPartialBook) {
    const dbByKey = new Map((dbTracks ?? []).map((t) => [t.track_key, t]))
    const unattached = []
    for (const row of dbTracks ?? []) {
      if (allowMissing.has(row.track_key)) continue
      const isAttached = Boolean(row.media_asset_id) && (row.status === undefined || row.status === 'published')
      if (!isAttached) unattached.push(row.track_key)
    }
    const requiredDeclared = new Set()
    const tm = book.trackMapPath && fs.existsSync(book.trackMapPath) ? readJsonIfExists(book.trackMapPath, null) : null
    if (Array.isArray(tm?.tracks)) {
      for (const t of tm.tracks) {
        if (t?.trackKey && t.file !== null) requiredDeclared.add(t.trackKey)
      }
    } else if (book.units && typeof book.units === 'object') {
      for (const spec of Object.values(book.units)) {
        for (const r of spec?.tracks ?? []) {
          for (let t = r.from; t <= r.to; t++) requiredDeclared.add(formatTrackKey(r.cd, t))
        }
      }
    }
    for (const tk of requiredDeclared) {
      if (allowMissing.has(tk)) continue
      const row = dbByKey.get(tk)
      const isAttached = Boolean(row?.media_asset_id) && (row?.status === undefined || row?.status === 'published')
      if (!isAttached && !unattached.includes(tk)) unattached.push(tk)
    }
    if (unattached.length > 0) {
      throw new Error(
        `Refusing --publish-book: required audio track(s) are not attached/published: ${unattached.sort().join(', ')} ` +
          `(attach audio first, or pass --allow-missing <keys> / --allow-partial-book to override).`,
      )
    }
  }
  if (dryRun) {
    console.log(`DRY RUN: would publish Book ${book.number} (${existingBook.id}) with ${ready.length}/${book.chapterCount} published chapters`)
    return
  }
  if (existingBook.status === 'published') {
    console.log(`Book ${book.number} (${existingBook.id}) is already published`)
    return
  }
  const { error: pbErr } = await sb.rpc('fc_ebooks_upsert_book', {
    p_id: existingBook.id,
    p_series_id: existingBook.series_id,
    p_slug: existingBook.slug,
    p_title: existingBook.title,
    p_level: existingBook.level,
    p_template_key: existingBook.template_key,
    p_fidelity_tier: existingBook.fidelity_tier,
    p_source_language_id: existingBook.source_language_id,
    p_cover_media_id: existingBook.cover_media_id,
    p_access_mode: existingBook.access_mode,
    p_status: 'published',
  })
  if (pbErr) throw pbErr
  console.log(`Published Book ${book.number}: ${existingBook.id} (${ready.length}/${book.chapterCount} chapters ready)`)
}

function collectUnitTranslationFiles(unitDir, unit) {
  const re = new RegExp(`^${unit}\\.([a-z]{2,8})\\.translations\\.json$`, 'i')
  const out = {}
  for (const entry of fs.readdirSync(unitDir)) {
    const m = re.exec(entry)
    if (m) out[m[1].toLowerCase()] = readJson(path.join(unitDir, entry))
  }
  return out
}

function remapAndVerifyParity(rawDoc, slotResolver, schema) {
  const docCopy = structuredClone(rawDoc)
  const mediaAssetIds = remapDocumentMedia(docCopy, slotResolver)
  const postStrict = validateStrictDocument(docCopy, schema)
  if (!postStrict.ok) {
    throw new Error(`Remapped document fails strict schema:\n  ${postStrict.errors.slice(0, 10).join('\n  ')}`)
  }
  const kitIds = new Set(schema.extractMediaAssetIds(postStrict.data).map((x) => x.toLowerCase()))
  const missingFromRemap = [...kitIds].filter((x) => !mediaAssetIds.includes(x))
  const extraInRemap = mediaAssetIds.filter((x) => !kitIds.has(x))
  if (missingFromRemap.length > 0 || extraInRemap.length > 0) {
    throw new Error(`Media parity mismatch: missing=[${missingFromRemap.join(', ')}] extra=[${extraInRemap.join(', ')}]`)
  }
  return { doc: docCopy, mediaAssetIds }
}

async function main() {
  const args = parseArgs(process.argv.slice(2), {
    known: ['book', 'unit', 'chapter-number', 'title', 'page-range', 'min-template-version', 'expected-revision', 'allow-missing', 'out'],
    multi: ['art-dir'],
    boolean: ['dry-run', 'upload-only', 'force-reupload', 'publish-book', 'allow-partial-book', 'allow-drop-languages', 'allow-chapter-override', 'trust-legacy-cache'],
  })
  const book = bookFromArgs(args)
  const dryRun = args['dry-run'] === 'true'
  const uploadOnly = args['upload-only'] === 'true'
  const forceReupload = args['force-reupload'] === 'true'
  const publishBook = args['publish-book'] === 'true'
  const allowPartialBook = args['allow-partial-book'] === 'true'
  const allowDropLanguages = args['allow-drop-languages'] === 'true'
  const allowChapterOverride = args['allow-chapter-override'] === 'true'
  const trustLegacyCache = args['trust-legacy-cache'] === 'true'
  const allowMissing = new Set(
    String(args['allow-missing'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((x) => x && x !== 'true'),
  )
  const unit = args.unit
  const publishBookOnly = publishBook && !uploadOnly && unit === undefined

  if (uploadOnly && (publishBook || unit !== undefined)) {
    throw new Error('--upload-only cannot be combined with --publish-book or --unit')
  }
  if (!uploadOnly && !publishBookOnly && !/^unit-\d{2}$/.test(unit ?? '')) {
    throw new Error('Usage: deploy-chapter.mjs --book N (--unit unit-XX | --publish-book | --upload-only --art-dir DIR) [--min-template-version V] [--expected-revision UUID|null] [--dry-run [--out FILE]]')
  }

  if (publishBookOnly) {
    const { sb, user, projectRef } = await adminClient({ book, requireExplicitTarget: !dryRun })
    console.log(`Signed in: ${user.id} role: ${user.app_metadata?.role} project: ${projectRef} (--publish-book${dryRun ? ' DRY RUN' : ''})`)
    const { data: existingBook, error: bookErr } = await sb
      .from('ebooks')
      .select('id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id, access_mode, status')
      .eq('slug', book.slug)
      .is('deleted_at', null)
      .maybeSingle()
    if (bookErr) throw bookErr
    if (!existingBook) throw new Error(`${book.slug} not found on Supabase; run setup-book.mjs --book ${book.number} first`)
    if (existingBook.template_key !== book.templateKey) throw new Error(`${book.slug} template_key mismatch`)
    await publishParentBookIfReady(sb, book, existingBook, { allowPartialBook, allowMissing, dryRun })
    return
  }

  const unitChapter = unit ? parseStrictPositiveInt(unit.slice(5), '--unit', { min: 1, max: book.chapterCount }) : null
  const chapterNumber =
    args['chapter-number'] !== undefined
      ? parseStrictPositiveInt(args['chapter-number'], '--chapter-number', { min: 1, max: book.chapterCount })
      : unitChapter
  if (!uploadOnly && chapterNumber !== unitChapter && !allowChapterOverride) {
    throw new Error(`--chapter-number ${chapterNumber} differs from ${unit}; pass --allow-chapter-override if intentional`)
  }
  const title = args.title ?? (unit ? need(book, 'chapterTitles')[chapterNumber - 1] : null)
  const pageRange = args['page-range'] ?? (unit ? chapterPageRange(book, chapterNumber).label : null)
  const artDirs = args['art-dir'].length ? args['art-dir'].map((d) => path.resolve(book.artRoot, d)) : uploadOnly ? [] : defaultArtDirs(book, chapterNumber)
  if (uploadOnly && artDirs.length === 0) throw new Error('--upload-only needs --art-dir')
  const outPath = args.out ? path.resolve(args.out) : unit ? path.join(book.gateDir, unit, 'deploy-dry-run.json') : path.join(book.gateDir, 'upload-only-dry-run.json')
  assertOutsideRepo(outPath, 'deploy output path')

  const schema = await loadKitSchema(resolveRepo())
  const manifest = schema.getVolumeManifest?.(book.templateKey)
  if (!manifest) throw new Error(`Volume manifest not registered for templateKey "${book.templateKey}"`)

  const defaultMinTpl = book.minTemplateVersion ?? manifest.templateVersion
  const minTemplateVersionNum =
    args['min-template-version'] !== undefined
      ? parseStrictPositiveInt(args['min-template-version'], '--min-template-version', { min: 1, max: manifest.templateVersion })
      : parseStrictPositiveInt(defaultMinTpl, 'minTemplateVersion', { min: 1, max: manifest.templateVersion })
  const minTemplateVersion = String(minTemplateVersionNum)

  // --- PHASE 1 PREFLIGHT (LOCAL): validate ALL local files BEFORE authenticating or mutating DB/R2 ---
  let unitDir = null
  let rawDoc = null
  let translationsByCode = null
  let audioTracks = []
  let referencedSlots = null
  if (!uploadOnly) {
    unitDir = path.join(book.dir, unit)
    rawDoc = readJson(path.join(unitDir, `${unit}.document.json`))
    translationsByCode = collectUnitTranslationFiles(unitDir, unit)
    for (const code of bookTranslationLanguages(book)) {
      if (!translationsByCode[code]) throw new Error(`Missing ${unit}.${code}.translations.json in ${unitDir}`)
    }
    const audioTracksRaw = readJson(path.join(unitDir, `${unit}.audio-tracks.json`))
    if (rawDoc.templateKey !== book.templateKey) throw new Error(`${unit}.document.json templateKey ${rawDoc.templateKey}, expected ${book.templateKey}`)
    const preStrict = validateStrictDocument(rawDoc, schema)
    if (!preStrict.ok) {
      throw new Error(`${unit}.document.json fails strict validation before deploy:\n  ${preStrict.errors.slice(0, 15).join('\n  ')}`)
    }
    const { translations, learning } = readUnitExplanationInputs(unitDir, unit)
    const explanations = checkExplanations(schema, preStrict.data, translations, { learning })
    if (explanations.errors.length > 0) {
      throw new Error(`${unit}: explanations are not ready to publish (run mark-explanations.mjs):\n  ${explanations.errors.slice(0, 15).join('\n  ')}`)
    }
    const named = addChapterTitle(schema, preStrict.data, title, translationsByCode)
    translationsByCode = named.translations
    if (preStrict.data.explanation) {
      console.log(`Explanations translated: ${formatCoverage(explanations.coverage)}`)
      if (named.untranslated.length > 0) console.log(`Chapter title stays "${title}" in: ${named.untranslated.join(', ')} (write "chapter:title" in the translations file)`)
    }
    const usedTrackKeys = new Set(collectCueEntries(preStrict.data).map((e) => e.cue.trackKey))
    audioTracks = validateAudioManifestRows(audioTracksRaw, usedTrackKeys)
    referencedSlots = new Set(schema.extractMediaAssetIds(preStrict.data))
  }

  // --- PHASE 2 PREFLIGHT (READ-ONLY DB + ASSET RESOLUTION): ZERO WRITES YET ---
  const { sb, user, projectRef } = await adminClient({ book, requireExplicitTarget: !dryRun })
  console.log(`Signed in: ${user.id} role: ${user.app_metadata?.role} project: ${projectRef}${dryRun ? ' (DRY RUN: zero DB/R2/cache writes)' : ''}`)

  const { data: langs, error: langErr } = await sb.from('languages').select('id, code, name')
  if (langErr) throw langErr
  const langByCode = new Map((langs ?? []).map((l) => [l.code, l]))
  if (!langByCode.has('vi') || !langByCode.has('ko')) throw new Error('Missing ko/vi in languages')

  const { data: existingBook, error: bookFindErr } = await sb
    .from('ebooks')
    .select('id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id, access_mode, status')
    .eq('slug', book.slug)
    .is('deleted_at', null)
    .maybeSingle()
  if (bookFindErr) throw bookFindErr
  if (!existingBook) throw new Error(`${book.slug} not found on Supabase; run setup-book.mjs --book ${book.number} first`)
  if (existingBook.template_key !== book.templateKey) throw new Error(`${book.slug} has template_key ${existingBook.template_key}, expected ${book.templateKey}`)
  const ebookId = existingBook.id

  let existingChapter = null
  let prevRevision = null
  let prevTranslationRows = []
  let historicalDeletedIds = new Set()
  if (!uploadOnly) {
    const { data: foundCh, error: fErr } = await sb
      .from('ebook_chapters')
      .select('id, published_revision_id, status, title, page_label_range')
      .eq('ebook_id', ebookId)
      .eq('chapter_number', chapterNumber)
      .is('deleted_at', null)
      .maybeSingle()
    if (fErr) throw fErr
    existingChapter = foundCh
    const actualPrevRevId = existingChapter?.published_revision_id ?? null
    if (args['expected-revision'] !== undefined) {
      const wanted = args['expected-revision'] === 'null' ? null : args['expected-revision']
      if (wanted !== actualPrevRevId) {
        throw new Error(`Concurrency mismatch: --expected-revision is ${wanted}, but DB published_revision_id is ${actualPrevRevId}. Re-run dry-run and review.`)
      }
    }
    if (actualPrevRevId) {
      const { data: revRow, error: revErr } = await sb
        .from('ebook_chapter_revisions')
        .select('id, document_json, content_hash, media_asset_ids, schema_version, min_template_version, template_key')
        .eq('id', actualPrevRevId)
        .single()
      if (revErr) throw revErr
      prevRevision = revRow
      const { data: trRows, error: trErr } = await sb
        .from('ebook_chapter_translation_revisions')
        .select('language_id, translations_json')
        .eq('revision_id', actualPrevRevId)
      if (trErr) throw trErr
      prevTranslationRows = trRows ?? []

      const { data: allRevs, error: allRevErr } = await sb
        .from('ebook_chapter_revisions')
        .select('id, document_json')
        .eq('chapter_id', existingChapter.id)
      if (allRevErr) throw allRevErr
      const currentIds = new Set(schema.collectEbookDocumentIds ? schema.collectEbookDocumentIds(prevRevision.document_json) : [])
      for (const r of allRevs ?? []) {
        if (r.id === actualPrevRevId || !schema.collectEbookDocumentIds) continue
        for (const id of schema.collectEbookDocumentIds(r.document_json)) {
          if (!currentIds.has(id)) historicalDeletedIds.add(id)
        }
      }
    }
  }

  // Build candidate translation map & check for dropped languages (B19)
  const draftTranslationsJson = {}
  const prevTranslationsByCode = {}
  const langCodeById = new Map((langs ?? []).map((l) => [String(l.id), l.code]))
  for (const row of prevTranslationRows) {
    const code = langCodeById.get(String(row.language_id))
    if (code) prevTranslationsByCode[code] = row.translations_json ?? {}
  }
  if (!uploadOnly) {
    for (const [code, map] of Object.entries(translationsByCode)) {
      const langRow = langByCode.get(code)
      if (!langRow) throw new Error(`Unknown translation language code "${code}" from ${unit}.${code}.translations.json`)
      draftTranslationsJson[String(langRow.id)] = map
    }
    const dropped = Object.keys(prevTranslationsByCode).filter((code) => !(code in translationsByCode))
    if (dropped.length > 0 && !allowDropLanguages) {
      throw new Error(
        `Refusing to drop previously published translation language(s): ${dropped.join(', ')}. Provide ${unit}.<lang>.translations.json or pass --allow-drop-languages.`,
      )
    }
  }

  // Discover art files — in chapter deploy, filter to ONLY slots referenced by the validated document (B13)
  const files = []
  for (const dir of artDirs) {
    if (!fs.existsSync(dir)) throw new Error(`Art dir not found: ${dir}`)
    for (const entry of fs.readdirSync(dir)) {
      if (!entry.endsWith('.webp') || entry.includes('master-sheet')) continue
      const slotKey = entry.replace(/\.webp$/, '')
      if (!uploadOnly && referencedSlots && !referencedSlots.has(slotKey)) continue
      const fullPath = path.join(dir, entry)
      files.push({ slotKey, fname: entry, fullPath, sha256: crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex') })
    }
  }
  files.sort((a, b) => a.slotKey.localeCompare(b.slotKey))
  const dupSlots = files.map((f) => f.slotKey).filter((k, i, a) => a.indexOf(k) !== i)
  if (dupSlots.length > 0) throw new Error(`Slot found in more than one art dir: ${[...new Set(dupSlots)].join(', ')}`)

  const cache = loadAssetMaps(projectRef)
  const plan = planAssets(book, files, cache, { forceReupload, projectRef, trustLegacyCache })
  const localSlotSet = new Set(files.map((f) => f.slotKey))
  const cacheOnly = uploadOnly
    ? { resolved: {}, needPublish: [] }
    : resolveReferencedCacheOnlySlots(book, referencedSlots, localSlotSet, cache, { projectRef, trustLegacyCache })

  const toUpload = plan.filter((p) => p.action === 'upload')
  const reusedNeedPublish = plan.filter((p) => p.action === 'reuse' && p.needsPublish)
  console.log(
    `Art: ${files.length} local referenced file(s), ${Object.keys(cacheOnly.resolved).length} cached-only; upload ${toUpload.length}, reuse ${plan.length - toUpload.length} (re-publish needed: ${reusedNeedPublish.length + cacheOnly.needPublish.length})`,
  )

  // Build verified preflight map (real UUIDs for reused/cached-only slots, provisional UUIDs for planned uploads)
  const verifiedMap = { ...cacheOnly.resolved }
  const preflightMap = { ...cacheOnly.resolved }
  for (const p of plan) {
    if (p.action === 'reuse') {
      verifiedMap[p.slotKey] = p.assetId
      preflightMap[p.slotKey] = p.assetId
    } else {
      preflightMap[p.slotKey] = provisionalUuid(p.sha256)
    }
  }

  const assetPlan = [
    ...plan.map(({ slotKey, sha256, action, reason, assetId, needsPublish }) => ({
      slotKey,
      sha256,
      action,
      reason,
      assetId: assetId ?? (dryRun ? provisionalUuid(sha256) : null),
      provisional: dryRun && action === 'upload',
      needsPublish,
    })),
    ...Object.entries(cacheOnly.resolved).map(([slotKey, assetId]) => ({
      slotKey,
      sha256: null,
      action: 'reuse',
      reason: 'cached-only-verified',
      assetId,
      provisional: false,
      needsPublish: cacheOnly.needPublish.some((x) => x.slotKey === slotKey),
    })),
  ]

  // Complete preflight remap, schema/parity, semantic diff (with resolved UUIDs & correct previous/next keys!),
  // historical retired-ID check, and pending-publish pointer conflict check BEFORE ANY DB OR R2 MUTATION (B13, B18, B20, B21, R2, R3)!
  let preflightResult = null
  let preflightCandidateHash = null
  const pendingPath = unitDir ? path.join(unitDir, 'deploy-pending.json') : null
  const existingPending = pendingPath ? readJsonIfExists(pendingPath, null) : null
  if (!uploadOnly) {
    preflightResult = remapAndVerifyParity(rawDoc, (slot) => preflightMap[slot], schema)
    preflightCandidateHash = computeCandidateHash({
      schemaVersion: preflightResult.doc.schemaVersion ?? 1,
      minTemplateVersion,
      document: preflightResult.doc,
      translations: draftTranslationsJson,
      mediaAssetIds: preflightResult.mediaAssetIds,
    })

    // B21: refuse to silently mint a new retry key if deploy-pending.json exists for a different active pointer!
    const currentActiveRevId = existingChapter?.published_revision_id ?? null
    if (
      !dryRun &&
      existingPending &&
      existingChapter &&
      existingPending.chapterId === existingChapter.id &&
      existingPending.expectedPubRevId !== currentActiveRevId &&
      prevRevision?.content_hash !== preflightCandidateHash &&
      args['expected-revision'] === undefined
    ) {
      throw new Error(
        `Pending publish conflict (B21): deploy-pending.json recorded expectedPubRevId=${existingPending.expectedPubRevId}, ` +
          `but active DB revision moved to ${currentActiveRevId} with a different content_hash. ` +
          `Inspect the concurrent revision before retrying, then pass --expected-revision ${currentActiveRevId ?? 'null'} explicitly to confirm.`,
      )
    }

    if (prevRevision && typeof schema.diffExerciseSemantics === 'function') {
      const violations = schema.diffExerciseSemantics(prevRevision.document_json, preflightResult.doc, {
        previous: prevTranslationsByCode,
        next: translationsByCode,
      })
      if (violations.length > 0) {
        throw new Error(
          `Exercise semantics changed without bumping exerciseVersion (${violations.length} violation(s)):\n  ${violations.slice(0, 10).map((v) => JSON.stringify(v)).join('\n  ')}`,
        )
      }
    }
    if (historicalDeletedIds.size > 0 && typeof schema.checkNoReusedDeletedIds === 'function') {
      // R2: checkNoReusedDeletedIds takes (historicalDeletedIds: Set, nextDoc: Document)
      const reused = schema.checkNoReusedDeletedIds(historicalDeletedIds, preflightResult.doc)
      if (reused.length > 0) {
        throw new Error(`Candidate reuses retired ID(s) from prior revisions: ${reused.slice(0, 10).join(', ')}`)
      }
    }
  }

  // Dry-run path: zero DB/R2/cache writes (B14)
  if (dryRun) {
    if (uploadOnly) {
      writeJsonAtomic(outPath, { mode: 'dry-run', projectRef, book: book.number, uploadOnly: true, artDirs, assetPlan })
      console.log(`DRY RUN (upload-only) written: ${outPath}`)
      return
    }
    const { doc: docCopy, mediaAssetIds } = preflightResult
    const provisionalMedia = toUpload.length > 0
    const schemaVersion = docCopy.schemaVersion ?? 1
    const candidateHash = computeCandidateHash({ schemaVersion, minTemplateVersion, document: docCopy, translations: draftTranslationsJson, mediaAssetIds })
    const expectedPubRevId = existingChapter?.published_revision_id ?? null
    const idempotencyKey = `publish:${existingChapter?.id ?? 'new'}:${expectedPubRevId ?? 'initial'}:${candidateHash}`
    const payload = {
      mode: 'dry-run',
      projectRef,
      provisionalMedia,
      book: book.number,
      unit,
      ebookId,
      chapterId: existingChapter?.id ?? null,
      chapterArgs: { chapterNumber, title, pageRange, status: existingChapter?.status ?? 'draft' },
      existingChapter,
      artDirs,
      assetPlan,
      draft: { schemaVersion, minTemplateVersion, document: docCopy, translations: draftTranslationsJson, mediaAssetIds, candidateHash },
      publish: { expectedPublishedRevisionId: expectedPubRevId, idempotencyKey, audioTracks },
    }
    writeJsonAtomic(outPath, payload)
    console.log(`DRY RUN written: ${outPath}\nmediaAssetIds: ${mediaAssetIds.length} provisionalMedia: ${provisionalMedia} candidateHash: ${candidateHash.slice(0, 16)}...`)
    return
  }

  // --- PHASE 3 MUTATING PATH: only reached after ALL preflight checks passed cleanly ---
  let chapterId = existingChapter?.id ?? null
  const chapterMetaUnchanged =
    Boolean(existingChapter) &&
    existingChapter.title === title &&
    existingChapter.page_label_range === pageRange
  // G3: ONLY treat chapter as already applied if DB status is ALSO 'published' (never skip draft/archived chapters!).
  const alreadyAppliedBeforeMutate =
    !uploadOnly &&
    toUpload.length === 0 &&
    existingChapter?.status === 'published' &&
    Boolean(prevRevision) &&
    prevRevision.content_hash === preflightCandidateHash &&
    chapterMetaUnchanged

  if (!uploadOnly && !alreadyAppliedBeforeMutate) {
    const { data: upsertedChId, error: chErr } = await sb.rpc('fc_ebooks_upsert_chapter', {
      p_id: chapterId,
      p_ebook_id: ebookId,
      p_chapter_number: chapterNumber,
      p_title: title,
      p_page_label_range: pageRange,
      p_status: existingChapter?.status ?? 'draft',
    })
    if (chErr) throw chErr
    chapterId = upsertedChId
    console.log(`Book ${book.number} Chapter ${chapterNumber} (${title}) ID:`, chapterId, 'prev rev:', existingChapter?.published_revision_id ?? null)
  }

  // B16 + G2: write to owner book's cache file; replace identity-bound record when project or assetId changes and explicitly clear unknown sha256!
  const updateCacheRecord = (slotKey, { assetId, sha256 = null, published = false }) => {
    const owner = slotOwnerBook(slotKey) ?? book.number
    const targetCachePath = assetCachePathForBook(owner) ?? book.assetCachePath
    const targetLockPath = `${targetCachePath}.lock`
    const normId = String(assetId).toLowerCase()
    withFileLock(targetLockPath, () => {
      const cur = readJsonIfExists(targetCachePath, {})
      const prev = cur[slotKey]
      const sameIdentity =
        prev &&
        typeof prev === 'object' &&
        prev.projectRef === projectRef &&
        String(prev.assetId ?? '').toLowerCase() === normId
      cur[slotKey] = {
        assetId: normId,
        sha256: sha256 ?? (sameIdentity ? (prev.sha256 ?? null) : null),
        projectRef,
        published: Boolean(published),
      }
      writeJsonAtomic(targetCachePath, cur)
    })
  }

  const newlyUploadedIds = []
  await runPool(toUpload, 4, async (item) => {
    const assetId = await uploadWebp(sb, item.fullPath, item.fname, {
      module: 'ebooks',
      entityType: chapterId ? 'ebook_chapter' : 'ebook',
      entityId: chapterId ?? ebookId,
    })
    verifiedMap[item.slotKey] = assetId
    newlyUploadedIds.push(assetId)
    updateCacheRecord(item.slotKey, { assetId, sha256: item.sha256, published: false })
    console.log(`  uploaded ${item.slotKey} -> ${assetId}`)
  })

  // Publish ALL newly uploaded AND any reused/cached-only asset whose record is not confirmed published (B15)
  const idToSlots = new Map()
  const addIdSlot = (id, entry) => {
    if (!id) return
    const key = id.toLowerCase()
    if (!idToSlots.has(key)) idToSlots.set(key, [])
    idToSlots.get(key).push(entry)
  }
  for (const p of plan) addIdSlot(verifiedMap[p.slotKey], { slotKey: p.slotKey, sha256: p.sha256 })
  for (const c of cacheOnly.needPublish) addIdSlot(c.assetId, { slotKey: c.slotKey, sha256: c.sha256 ?? null })

  const toPublish = [
    ...new Set([
      ...newlyUploadedIds,
      ...reusedNeedPublish.map((p) => p.assetId),
      ...cacheOnly.needPublish.map((c) => c.assetId),
    ]),
  ]
  if (toPublish.length > 0) {
    await publishAndVerifyMediaBatch(sb, toPublish, (publishedId) => {
      for (const entry of idToSlots.get(publishedId) ?? []) {
        updateCacheRecord(entry.slotKey, { assetId: publishedId, sha256: entry.sha256 ?? null, published: true })
      }
    })
  }

  if (uploadOnly) {
    console.log(`UPLOAD-ONLY COMPLETE: uploaded=${newlyUploadedIds.length}, published=${toPublish.length}`)
    return
  }

  const { doc, mediaAssetIds } = remapAndVerifyParity(rawDoc, (slot) => verifiedMap[slot], schema)
  const schemaVersion = doc.schemaVersion ?? 1
  const candidateHash = computeCandidateHash({ schemaVersion, minTemplateVersion, document: doc, translations: draftTranslationsJson, mediaAssetIds })
  const expectedPubRevId = existingChapter?.published_revision_id ?? null

  let revisionId = null
  let skippedDuplicatePublish = false

  // B21 + G3: skip draft/publish ONLY when active published revision matches candidateHash AND chapter status is 'published'!
  if (existingChapter?.status === 'published' && prevRevision && prevRevision.content_hash === candidateHash) {
    console.log(`Active published revision ${prevRevision.id} already matches candidateHash ${candidateHash.slice(0, 16)}...; skipping duplicate draft/publish.`)
    revisionId = prevRevision.id
    skippedDuplicatePublish = true
    if (fs.existsSync(pendingPath)) fs.unlinkSync(pendingPath)
  } else {
    const pending = readJsonIfExists(pendingPath, null)
    const idempotencyKey =
      pending && pending.chapterId === chapterId && pending.expectedPubRevId === expectedPubRevId && pending.candidateHash === candidateHash
        ? pending.idempotencyKey
        : `publish:${chapterId}:${expectedPubRevId ?? 'initial'}:${candidateHash}`

    writeJsonAtomic(pendingPath, { projectRef, chapterId, expectedPubRevId, candidateHash, idempotencyKey, startedAt: new Date().toISOString() })
    writeJsonAtomic(path.join(unitDir, `${unit}.live-remapped.document.json`), doc)

    const { error: draftErr } = await sb.rpc('fc_ebooks_save_chapter_draft', {
      p_chapter_id: chapterId,
      p_schema_version: schemaVersion,
      p_min_template_version: minTemplateVersion,
      p_document_json: doc,
      p_draft_translations_json: draftTranslationsJson,
      p_media_asset_ids: mediaAssetIds,
      p_candidate_hash: candidateHash,
    })
    if (draftErr) throw draftErr
    console.log('Saved chapter draft OK')

    const { data: publishedId, error: pubErr } = await sb.rpc('fc_ebooks_publish_chapter_revision', {
      p_chapter_id: chapterId,
      p_expected_published_revision_id: expectedPubRevId,
      p_candidate_hash: candidateHash,
      p_idempotency_key: idempotencyKey,
      p_audio_tracks: audioTracks,
    })
    if (pubErr) throw pubErr
    revisionId = publishedId
    console.log('PUBLISHED CHAPTER REVISION:', revisionId)
    if (fs.existsSync(pendingPath)) fs.unlinkSync(pendingPath)
  }

  // Publish parent book ONLY AFTER chapter revision succeeded AND passes unified readiness check (B12, B13)
  if (publishBook) {
    await publishParentBookIfReady(sb, book, existingBook, { allowPartialBook, allowMissing, dryRun: false })
  }

  // Strict full DB readback verification (B22, G3): pointer, published status, chapter metadata, revision document/hash/media/version, translations, AND bidirectional audio tracks!
  const { data: verifyCh, error: vChErr } = await sb
    .from('ebook_chapters')
    .select('id, chapter_number, title, page_label_range, status, is_visible, published_revision_id, estimated_size_bytes')
    .eq('id', chapterId)
    .single()
  if (vChErr) throw new Error(`Post-publish chapter readback failed: ${vChErr.message}`)
  if (verifyCh.published_revision_id !== revisionId) {
    throw new Error(`Post-publish pointer mismatch: chapter has ${verifyCh.published_revision_id}, expected ${revisionId}`)
  }
  if (verifyCh.status !== 'published') {
    throw new Error(`Post-publish chapter status mismatch: DB has "${verifyCh.status}", expected "published"`)
  }
  if (verifyCh.title !== title || verifyCh.page_label_range !== pageRange) {
    throw new Error(`Post-publish chapter metadata mismatch: title="${verifyCh.title}"/"${title}" range="${verifyCh.page_label_range}"/"${pageRange}"`)
  }

  const { data: verifyRev, error: vRevErr } = await sb
    .from('ebook_chapter_revisions')
    .select('id, document_json, content_hash, media_asset_ids, schema_version, min_template_version, template_key')
    .eq('id', revisionId)
    .single()
  if (vRevErr) throw new Error(`Post-publish revision readback failed: ${vRevErr.message}`)
  if (verifyRev.content_hash !== candidateHash) {
    throw new Error(`Post-publish content_hash mismatch: DB has ${verifyRev.content_hash}, expected ${candidateHash}`)
  }
  if (!isDeepStrictEqual(verifyRev.document_json, doc)) {
    throw new Error('Post-publish document_json mismatch against published candidate')
  }
  const dbMediaSorted = [...(verifyRev.media_asset_ids ?? [])].map((x) => String(x).toLowerCase()).sort()
  if (!isDeepStrictEqual(dbMediaSorted, [...mediaAssetIds].sort())) {
    throw new Error(`Post-publish media_asset_ids mismatch: DB has ${dbMediaSorted.length}, expected ${mediaAssetIds.length}`)
  }
  if (verifyRev.schema_version !== schemaVersion || String(verifyRev.min_template_version) !== String(minTemplateVersion) || verifyRev.template_key !== book.templateKey) {
    throw new Error(`Post-publish version/template mismatch: schema=${verifyRev.schema_version}/${schemaVersion} minTemplate=${verifyRev.min_template_version}/${minTemplateVersion} tpl=${verifyRev.template_key}`)
  }

  const { data: verifyTr, error: vTrErr } = await sb
    .from('ebook_chapter_translation_revisions')
    .select('revision_id, language_id, translations_json')
    .eq('revision_id', revisionId)
  if (vTrErr) throw new Error(`Post-publish translation readback failed: ${vTrErr.message}`)
  const expectedLangIds = Object.keys(draftTranslationsJson).map(Number).sort()
  const actualLangIds = (verifyTr ?? []).map((r) => Number(r.language_id)).sort()
  if (JSON.stringify(expectedLangIds) !== JSON.stringify(actualLangIds)) {
    throw new Error(`Post-publish translation languages mismatch: got [${actualLangIds}], expected [${expectedLangIds}]`)
  }
  for (const [langIdStr, expectedMap] of Object.entries(draftTranslationsJson)) {
    const row = (verifyTr ?? []).find((r) => Number(r.language_id) === Number(langIdStr))
    if (!row || !isDeepStrictEqual(row.translations_json, expectedMap)) {
      throw new Error(`Post-publish translation payload mismatch for language_id=${langIdStr}`)
    }
  }

  const { data: verifyTracks, error: vTrkErr } = await sb
    .from('ebook_audio_tracks')
    .select('track_key, label, chapter_id')
    .eq('ebook_id', ebookId)
  if (vTrkErr) throw new Error(`Post-publish audio track readback failed: ${vTrkErr.message}`)
  const trackMismatches = verifyAudioTrackParity(audioTracks, verifyTracks, chapterId, book)
  if (trackMismatches.length > 0) {
    throw new Error(`Post-publish audio track parity mismatch: ${trackMismatches.join(', ')}`)
  }

  let sampleMediaHttpStatus = null
  if (mediaAssetIds.length > 0) {
    const sampleRead = await callMedia(sb, { action: 'read-url', id: mediaAssetIds[0] })
    sampleMediaHttpStatus = (await fetch(sampleRead.url, { method: 'HEAD' })).status
    if (sampleMediaHttpStatus !== 200) throw new Error(`sample media HEAD returned ${sampleMediaHttpStatus}`)
  }

  const summary = {
    projectRef,
    unit,
    seriesId: existingBook.series_id,
    ebookId,
    chapterId,
    revisionId,
    skippedDuplicatePublish,
    chapter: verifyCh,
    translationLanguageIds: actualLangIds,
    newlyUploadedCount: newlyUploadedIds.length,
    chapterUsedMediaCount: mediaAssetIds.length,
    audioTracksDeclared: audioTracks.length,
    sampleMediaHttpStatus,
    learnerUrl: `${book.baseUrl ?? DEFAULTS.baseUrl}/ebooks/${ebookId}/chapters/${chapterId}`,
  }
  writeJsonAtomic(path.join(unitDir, 'deploy-result.json'), summary)
  console.log(`\n=== BOOK ${book.number} DEPLOY VERIFICATION ===`)
  console.log(JSON.stringify(summary, null, 2))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) runMain(main)
