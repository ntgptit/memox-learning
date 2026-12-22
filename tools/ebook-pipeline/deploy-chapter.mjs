// Deploy one chapter of Book N: validate candidate strictly (Zod + migrator + custom blocks +
// semantic diff + retired IDs + multi-language preservation + audio manifest), upload/publish
// referenced art with unified locked sha256 cache, save draft, and atomically publish revision.
// Usage:
//   node tools/ebook-pipeline/deploy-chapter.mjs --book N --unit unit-XX
//       [--chapter-number N --allow-chapter-override] [--title "..."] [--page-range "A–B"]
//       [--art-dir DIR ...] [--min-template-version V] [--expected-revision UUID|null]
//       [--force-reupload] [--publish-book] [--allow-drop-languages] [--trust-legacy-cache]
//       [--dry-run [--out FILE]]
//   node tools/ebook-pipeline/deploy-chapter.mjs --book N --upload-only --art-dir DIR [--dry-run]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  BOOK_NUMBERS,
  DEFAULTS,
  TRACK_KEY_RE,
  adminClient,
  assertOutsideRepo,
  bookFromArgs,
  buildHashIndex,
  callMedia,
  chapterPageRange,
  loadAssetMaps,
  need,
  parseArgs,
  readJson,
  readJsonIfExists,
  resolveRepo,
  runMain,
  slotOwnerBook,
  withFileLock,
  writeJsonAtomic,
} from './books.mjs'
import { loadKitSchema, remapDocumentMedia, validateStrictDocument } from './strict-schema-guard.mjs'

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

// Decide per file whether to upload or reuse using same-owner records (never pairing ID from owner A with hash from book B).
export function planAssets(book, files, cache, { forceReupload = false, projectRef = null, trustLegacyCache = false } = {}) {
  const { maps = {}, hashes = {}, records = {} } = cache
  const index = buildHashIndex(cache, book.number)
  const plan = []

  const getRecord = (bookNo, slotKey) => {
    const rec = records[bookNo]?.[slotKey]
    if (rec && rec.assetId) {
      if (projectRef && rec.projectRef && rec.projectRef !== projectRef) return null
      return rec
    }
    const id = maps[bookNo]?.[slotKey]
    if (!id) return null
    const sha = hashes[bookNo]?.[slotKey] ?? null
    return { assetId: id.toLowerCase(), sha256: sha, projectRef: null, published: null, legacy: true }
  }

  for (const f of files) {
    const owner = slotOwnerBook(f.slotKey) ?? book.number
    const rec = getRecord(owner, f.slotKey) ?? (owner !== book.number ? getRecord(book.number, f.slotKey) : null)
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

export function validateAudioManifestRows(audioTracksRaw) {
  const list = Array.isArray(audioTracksRaw) ? audioTracksRaw : Array.isArray(audioTracksRaw?.tracks) ? audioTracksRaw.tracks : null
  if (!list) throw new Error('audio-tracks.json must be an array or an object with a "tracks" array')
  const seen = new Set()
  const normalized = []
  for (let i = 0; i < list.length; i++) {
    const t = list[i]
    const trackKey = typeof (t?.trackKey ?? t?.track_key) === 'string' ? String(t.trackKey ?? t.track_key).trim() : ''
    const m = TRACK_KEY_RE.exec(trackKey)
    if (!m) throw new Error(`audio-tracks.json[${i}]: invalid trackKey "${trackKey}" (expected cdX-track-NN)`)
    if (seen.has(trackKey)) throw new Error(`audio-tracks.json[${i}]: duplicate trackKey "${trackKey}"`)
    seen.add(trackKey)
    const expectedLabel = `CD${m[1]} TRACK ${m[2]}`
    const label = typeof t?.label === 'string' ? t.label.trim() : expectedLabel
    if (label !== expectedLabel) throw new Error(`audio-tracks.json[${i}]: label "${label}", expected "${expectedLabel}"`)
    normalized.push({ trackKey, label })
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

function collectUnitTranslationFiles(unitDir, unit) {
  const re = new RegExp(`^${unit}\\.([a-z]{2,8})\\.translations\\.json$`, 'i')
  const out = {}
  for (const entry of fs.readdirSync(unitDir)) {
    const m = re.exec(entry)
    if (m) out[m[1].toLowerCase()] = readJson(path.join(unitDir, entry))
  }
  return out
}

async function main() {
  const args = parseArgs(process.argv.slice(2), {
    known: ['book', 'unit', 'chapter-number', 'title', 'page-range', 'min-template-version', 'expected-revision', 'out'],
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
    const { data: chs, error: chErr } = await sb
      .from('ebook_chapters')
      .select('chapter_number, status, published_revision_id')
      .eq('ebook_id', existingBook.id)
      .is('deleted_at', null)
    if (chErr) throw chErr
    const ready = (chs ?? []).filter((c) => c.status === 'published' && c.published_revision_id)
    if (!allowPartialBook && ready.length < book.chapterCount) {
      throw new Error(`Refusing --publish-book: only ${ready.length}/${book.chapterCount} chapter(s) have a published revision (pass --allow-partial-book to override).`)
    }
    const { data: langs, error: lErr } = await sb
      .from('ebook_translation_languages')
      .select('language_id, status')
      .eq('ebook_id', existingBook.id)
    if (lErr) throw lErr
    if (!(langs ?? []).some((l) => l.status === 'published')) {
      throw new Error(`Refusing --publish-book: ${book.slug} has no published translation language`)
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
    return
  }
  const unitChapter = unit ? Number.parseInt(unit.slice(5), 10) : null
  const chapterNumber = args['chapter-number'] !== undefined ? Number.parseInt(args['chapter-number'], 10) : unitChapter
  if (!uploadOnly) {
    if (!Number.isInteger(chapterNumber) || chapterNumber < 1 || chapterNumber > book.chapterCount) {
      throw new Error(`Invalid chapter number ${chapterNumber} (expected 1..${book.chapterCount})`)
    }
    if (chapterNumber !== unitChapter && !allowChapterOverride) {
      throw new Error(`--chapter-number ${chapterNumber} differs from ${unit}; pass --allow-chapter-override if intentional`)
    }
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
  const minTemplateVersionNum = args['min-template-version'] !== undefined ? Number.parseInt(args['min-template-version'], 10) : Number(defaultMinTpl)
  if (!Number.isInteger(minTemplateVersionNum) || minTemplateVersionNum < 1 || minTemplateVersionNum > manifest.templateVersion) {
    throw new Error(`Invalid --min-template-version "${args['min-template-version'] ?? defaultMinTpl}": expected integer 1..${manifest.templateVersion}`)
  }
  const minTemplateVersion = String(minTemplateVersionNum)

  // --- PREFLIGHT: validate ALL local files BEFORE authenticating or mutating DB/R2 ---
  let unitDir = null
  let rawDoc = null
  let translationsByCode = null
  let audioTracks = []
  let referencedSlots = null
  if (!uploadOnly) {
    unitDir = path.join(book.dir, unit)
    rawDoc = readJson(path.join(unitDir, `${unit}.document.json`))
    translationsByCode = collectUnitTranslationFiles(unitDir, unit)
    if (!translationsByCode.vi) throw new Error(`Missing ${unit}.vi.translations.json in ${unitDir}`)
    const audioTracksRaw = readJson(path.join(unitDir, `${unit}.audio-tracks.json`))
    if (rawDoc.templateKey !== book.templateKey) throw new Error(`${unit}.document.json templateKey ${rawDoc.templateKey}, expected ${book.templateKey}`)
    const preStrict = validateStrictDocument(rawDoc, schema)
    if (!preStrict.ok) {
      throw new Error(`${unit}.document.json fails strict validation before deploy:\n  ${preStrict.errors.slice(0, 15).join('\n  ')}`)
    }
    audioTracks = validateAudioManifestRows(audioTracksRaw)
    referencedSlots = new Set(schema.extractMediaAssetIds(preStrict.data))
  }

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
        .select('id, document_json, content_hash')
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

    // Studio semantic diff + historical retired ID check (B20)
    if (prevRevision && typeof schema.diffExerciseSemantics === 'function') {
      const violations = schema.diffExerciseSemantics(prevRevision.document_json, rawDoc, {
        previousTranslationsByCode: prevTranslationsByCode,
        nextTranslationsByCode: translationsByCode,
      })
      if (violations.length > 0) {
        throw new Error(
          `Exercise semantics changed without bumping exerciseVersion (${violations.length} violation(s)):\n  ${violations.slice(0, 10).map((v) => JSON.stringify(v)).join('\n  ')}`,
        )
      }
    }
    if (historicalDeletedIds.size > 0 && typeof schema.checkNoReusedDeletedIds === 'function') {
      const reused = schema.checkNoReusedDeletedIds(rawDoc, historicalDeletedIds)
      if (reused.length > 0) {
        throw new Error(`Candidate reuses retired ID(s) from prior revisions: ${reused.slice(0, 10).join(', ')}`)
      }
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
  const combinedMap = {}
  for (const n of [...BOOK_NUMBERS.filter((n) => n !== book.number), book.number]) Object.assign(combinedMap, cache.maps[n])
  const plan = planAssets(book, files, cache, { forceReupload, projectRef, trustLegacyCache })
  const toUpload = plan.filter((p) => p.action === 'upload')
  const reusedNeedPublish = plan.filter((p) => p.action === 'reuse' && p.needsPublish)
  console.log(
    `Art: ${files.length} referenced file(s); upload ${toUpload.length}, reuse ${plan.length - toUpload.length} (re-publish needed: ${reusedNeedPublish.length})`,
  )
  for (const p of plan) {
    if (p.action === 'reuse') combinedMap[p.slotKey] = p.assetId
    else if (dryRun) combinedMap[p.slotKey] = provisionalUuid(p.sha256)
  }

  const assetPlan = plan.map(({ slotKey, sha256, action, reason, assetId, needsPublish }) => ({
    slotKey,
    sha256,
    action,
    reason,
    assetId: assetId ?? (dryRun ? provisionalUuid(sha256) : null),
    provisional: dryRun && action === 'upload',
    needsPublish,
  }))

  // Dry-run path: zero DB/R2/cache writes, strict validation on remapped candidate (B14)
  if (dryRun) {
    if (uploadOnly) {
      writeJsonAtomic(outPath, { mode: 'dry-run', projectRef, book: book.number, uploadOnly: true, artDirs, assetPlan })
      console.log(`DRY RUN (upload-only) written: ${outPath}`)
      return
    }
    const docCopy = structuredClone(rawDoc)
    const mediaAssetIds = remapDocumentMedia(docCopy, (slot) => combinedMap[slot])
    const postStrict = validateStrictDocument(docCopy, schema)
    if (!postStrict.ok) {
      throw new Error(`Remapped dry-run document fails strict schema:\n  ${postStrict.errors.slice(0, 10).join('\n  ')}`)
    }
    const kitIds = new Set(schema.extractMediaAssetIds(postStrict.data).map((x) => x.toLowerCase()))
    const missingFromRemap = [...kitIds].filter((x) => !mediaAssetIds.includes(x))
    const extraInRemap = mediaAssetIds.filter((x) => !kitIds.has(x))
    if (missingFromRemap.length || extraInRemap.length) {
      throw new Error(`Media parity mismatch: missing=[${missingFromRemap.join(', ')}] extra=[${extraInRemap.join(', ')}]`)
    }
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

  // --- MUTATING PATH: only reached after all preflight checks passed ---
  let chapterId = existingChapter?.id ?? null
  if (!uploadOnly) {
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

  // Locked atomic cache updater (B15 + B16)
  const lockPath = `${book.assetCachePath}.lock`
  const updateCacheRecord = (slotKey, patch) => {
    withFileLock(lockPath, () => {
      const cur = readJsonIfExists(book.assetCachePath, {})
      cur[slotKey] = { ...(cur[slotKey] ?? {}), ...patch, projectRef }
      writeJsonAtomic(book.assetCachePath, cur)
    })
  }

  const newlyUploadedIds = []
  await runPool(toUpload, 4, async (item) => {
    const assetId = await uploadWebp(sb, item.fullPath, item.fname, {
      module: 'ebooks',
      entityType: chapterId ? 'ebook_chapter' : 'ebook',
      entityId: chapterId ?? ebookId,
    })
    combinedMap[item.slotKey] = assetId
    newlyUploadedIds.push(assetId)
    updateCacheRecord(item.slotKey, { assetId, sha256: item.sha256, published: false })
    console.log(`  uploaded ${item.slotKey} -> ${assetId}`)
  })

  // Publish ALL newly uploaded AND any reused asset whose cache record is not confirmed published (B15)
  const idToSlots = new Map()
  for (const p of plan) {
    const id = combinedMap[p.slotKey]
    if (!id) continue
    if (!idToSlots.has(id)) idToSlots.set(id, [])
    idToSlots.get(id).push({ slotKey: p.slotKey, sha256: p.sha256 })
  }
  const toPublish = [...new Set([...newlyUploadedIds, ...reusedNeedPublish.map((p) => p.assetId)])]
  if (toPublish.length > 0) {
    await publishAndVerifyMediaBatch(sb, toPublish, (publishedId) => {
      for (const entry of idToSlots.get(publishedId) ?? []) {
        updateCacheRecord(entry.slotKey, { assetId: publishedId, sha256: entry.sha256, published: true })
      }
    })
  }

  if (uploadOnly) {
    console.log(`UPLOAD-ONLY COMPLETE: uploaded=${newlyUploadedIds.length}, published=${toPublish.length}`)
    return
  }

  const doc = structuredClone(rawDoc)
  const mediaAssetIds = remapDocumentMedia(doc, (slot) => combinedMap[slot])
  const postStrict = validateStrictDocument(doc, schema)
  if (!postStrict.ok) {
    throw new Error(`${unit}.document.json fails strict schema after media remap:\n  ${postStrict.errors.slice(0, 10).join('\n  ')}`)
  }
  const kitIds = new Set(schema.extractMediaAssetIds(postStrict.data).map((x) => x.toLowerCase()))
  const missingFromRemap = [...kitIds].filter((x) => !mediaAssetIds.includes(x))
  const extraInRemap = mediaAssetIds.filter((x) => !kitIds.has(x))
  if (missingFromRemap.length > 0 || extraInRemap.length > 0) {
    throw new Error(`Media parity mismatch: missing=[${missingFromRemap.join(', ')}] extra=[${extraInRemap.join(', ')}]`)
  }

  const schemaVersion = doc.schemaVersion ?? 1
  const candidateHash = computeCandidateHash({ schemaVersion, minTemplateVersion, document: doc, translations: draftTranslationsJson, mediaAssetIds })
  const expectedPubRevId = existingChapter?.published_revision_id ?? null

  // Retry recovery after a lost publish response (B21)
  const pendingPath = path.join(unitDir, 'deploy-pending.json')
  if (prevRevision && prevRevision.content_hash === candidateHash) {
    console.log(`Active published revision ${prevRevision.id} already matches candidateHash ${candidateHash.slice(0, 16)}...; skipping duplicate publish.`)
  }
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
  console.log('Saved chapter draft! mediaAssetIds:', mediaAssetIds.length, 'candidateHash:', candidateHash.slice(0, 16) + '...')

  const { data: revisionId, error: pubErr } = await sb.rpc('fc_ebooks_publish_chapter_revision', {
    p_chapter_id: chapterId,
    p_expected_published_revision_id: expectedPubRevId,
    p_candidate_hash: candidateHash,
    p_idempotency_key: idempotencyKey,
    p_audio_tracks: audioTracks,
  })
  if (pubErr) throw pubErr
  console.log('PUBLISHED CHAPTER REVISION:', revisionId)
  if (fs.existsSync(pendingPath)) fs.unlinkSync(pendingPath)

  // Publish parent book ONLY AFTER chapter revision succeeded (B13)
  if (publishBook && existingBook.status !== 'published') {
    const { error: pbErr } = await sb.rpc('fc_ebooks_upsert_book', {
      p_id: ebookId,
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
    console.log(`Published Book ${book.number}:`, ebookId)
  }

  // Strict DB readback verification (B22)
  const { data: verifyCh, error: vChErr } = await sb
    .from('ebook_chapters')
    .select('id, chapter_number, title, page_label_range, status, is_visible, published_revision_id, estimated_size_bytes')
    .eq('id', chapterId)
    .single()
  if (vChErr) throw new Error(`Post-publish chapter readback failed: ${vChErr.message}`)
  if (verifyCh.published_revision_id !== revisionId) {
    throw new Error(`Post-publish pointer mismatch: chapter has ${verifyCh.published_revision_id}, expected ${revisionId}`)
  }
  const { data: verifyTr, error: vTrErr } = await sb
    .from('ebook_chapter_translation_revisions')
    .select('revision_id, language_id')
    .eq('revision_id', revisionId)
  if (vTrErr) throw new Error(`Post-publish translation readback failed: ${vTrErr.message}`)
  const expectedLangIds = Object.keys(draftTranslationsJson).map(Number).sort()
  const actualLangIds = (verifyTr ?? []).map((r) => Number(r.language_id)).sort()
  if (JSON.stringify(expectedLangIds) !== JSON.stringify(actualLangIds)) {
    throw new Error(`Post-publish translation languages mismatch: got [${actualLangIds}], expected [${expectedLangIds}]`)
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
    chapter: verifyCh,
    translationRevisions: verifyTr,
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
