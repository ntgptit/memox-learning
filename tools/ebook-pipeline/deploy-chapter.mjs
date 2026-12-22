// Deploy one chapter of Book N: upload new art to R2 (content-hash cache), validate strict kit schema,
// save draft, and atomically publish immutable revision (Gate 5B).
// Usage:
//   node tools/ebook-pipeline/deploy-chapter.mjs --book N --unit unit-XX
//       [--chapter-number N] [--title "..."] [--page-range "A–B"]
//       [--art-dir DIR ...] [--min-template-version V]
//       [--force-reupload] [--publish-book] [--dry-run [--out FILE]]
//   node tools/ebook-pipeline/deploy-chapter.mjs --book N --upload-only --art-dir DIR [--dry-run]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  BOOK_NUMBERS,
  DEFAULTS,
  adminClient,
  bookFromArgs,
  buildHashIndex,
  callMedia,
  chapterPageRange,
  loadAssetMaps,
  need,
  parseArgs,
  readJson,
  resolveRepo,
  runMain,
  slotOwnerBook,
} from './books.mjs'
import { loadKitSchema } from './strict-schema-guard.mjs'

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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function remapDocument(doc, resolveSlot) {
  const used = new Set()
  const resolve = (v) => {
    const uuid = UUID_RE.test(v) ? v : resolveSlot(v)
    if (!uuid) throw new Error(`Missing uploaded UUID in the Book ${BOOK_NUMBERS.join('/')} R2 caches for slot "${v}"`)
    const lower = uuid.toLowerCase()
    used.add(lower)
    return lower
  }
  const walk = (node) => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item)
      return
    }
    if (!node || typeof node !== 'object') return
    for (const [k, v] of Object.entries(node)) {
      if ((k === 'assetId' || k.endsWith('AssetId')) && typeof v === 'string' && v.length > 0) node[k] = resolve(v)
      else if (k === 'assetIds' && Array.isArray(v)) node[k] = v.map((x) => (typeof x === 'string' && x.length > 0 ? resolve(x) : x))
      else walk(v)
    }
  }
  walk(doc)
  return [...used].sort()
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

export function planAssets(book, files, cache, { forceReupload = false } = {}) {
  const { maps, hashes } = cache
  const index = buildHashIndex(cache, book.number)
  const plan = []
  for (const f of files) {
    const owner = slotOwnerBook(f.slotKey) ?? book.number
    const ownerId = maps[owner]?.[f.slotKey] ?? maps[book.number]?.[f.slotKey]
    const ownerHash = hashes[owner]?.[f.slotKey] ?? hashes[book.number]?.[f.slotKey]
    const anyHashForSlot = BOOK_NUMBERS.some((n) => hashes[n]?.[f.slotKey] !== undefined)
    if (forceReupload) plan.push({ ...f, action: 'upload', reason: 'force-reupload' })
    else if (ownerId && ownerHash === f.sha256) plan.push({ ...f, action: 'reuse', reason: 'slot-hash-match', assetId: ownerId.toLowerCase() })
    else if (index.has(f.sha256)) {
      const hit = index.get(f.sha256)
      plan.push({ ...f, action: 'reuse', reason: `same-content-as ${hit.slot} (book ${hit.book})`, assetId: hit.id })
    } else if (ownerId && owner !== book.number && !anyHashForSlot) {
      plan.push({ ...f, action: 'reuse', reason: `legacy-slot book ${owner} (no hash recorded)`, assetId: ownerId.toLowerCase() })
    } else plan.push({ ...f, action: 'upload', reason: ownerId ? 'content-changed' : 'new-slot' })
  }
  return plan
}

async function main() {
  const args = parseArgs(process.argv.slice(2), { multi: ['art-dir'] })
  const book = bookFromArgs(args)
  const dryRun = args['dry-run'] === 'true'
  const uploadOnly = args['upload-only'] === 'true'
  const forceReupload = args['force-reupload'] === 'true'
  const publishBook = args['publish-book'] === 'true'
  const unit = args.unit
  if (!uploadOnly && !/^unit-\d{2}$/.test(unit ?? '')) {
    throw new Error(
      'Usage: deploy-chapter.mjs --book N --unit unit-XX [--chapter-number N] [--title ...] [--page-range "A–B"] [--art-dir DIR ...] [--min-template-version V] [--force-reupload] [--publish-book] [--dry-run [--out FILE]] | --book N --upload-only --art-dir DIR',
    )
  }
  const chapterNumber = args['chapter-number'] !== undefined ? Number(args['chapter-number']) : unit ? Number(unit.slice(5)) : null
  const title = args.title ?? (unit ? need(book, 'chapterTitles')[chapterNumber - 1] : null)
  const pageRange = args['page-range'] ?? (unit ? chapterPageRange(book, chapterNumber).label : null)
  const artDirs = args['art-dir'].length ? args['art-dir'].map((d) => path.resolve(book.artRoot, d)) : uploadOnly ? [] : defaultArtDirs(book, chapterNumber)
  if (uploadOnly && artDirs.length === 0) throw new Error('--upload-only needs --art-dir')
  const outPath = args.out ? path.resolve(args.out) : unit ? path.join(book.gateDir, unit, 'deploy-dry-run.json') : path.join(book.gateDir, 'upload-only-dry-run.json')

  const { sb, user } = await adminClient()
  console.log(`Signed in: ${user.id} role: ${user.app_metadata?.role}${dryRun ? ' (DRY RUN: no DB write, no R2 upload, no asset-map write)' : ''}`)

  const { data: langs, error: langErr } = await sb.from('languages').select('id, code, name')
  if (langErr) throw langErr
  const vi = langs.find((l) => l.code === 'vi')
  if (!vi || !langs.some((l) => l.code === 'ko')) throw new Error('Missing ko/vi in languages')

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

  if (publishBook && existingBook.status !== 'published') {
    if (dryRun) console.log(`[dry-run] would publish ${book.slug}`)
    else {
      const { error } = await sb.rpc('fc_ebooks_upsert_book', {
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
      if (error) throw error
      console.log(`Published Book ${book.number}:`, ebookId)
    }
  }

  let chapterId = null
  let existingChapter = null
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
    if (dryRun) {
      chapterId = existingChapter?.id ?? null
      console.log(`[dry-run] would upsert chapter ${chapterNumber} (${title}, ${pageRange}); existing id ${chapterId}`)
    } else {
      const { data: upsertedChId, error: chErr } = await sb.rpc('fc_ebooks_upsert_chapter', {
        p_id: existingChapter?.id ?? null,
        p_ebook_id: ebookId,
        p_chapter_number: chapterNumber,
        p_title: title,
        p_page_label_range: pageRange,
        p_status: existingChapter?.status ?? 'draft',
      })
      if (chErr) throw chErr
      chapterId = upsertedChId
    }
    console.log(`Book ${book.number} Chapter ${chapterNumber} (${title}) ID:`, chapterId, 'prev rev:', existingChapter?.published_revision_id ?? null)
  }

  const cache = loadAssetMaps()
  const ownMap = cache.maps[book.number]
  const ownHashes = cache.hashes[book.number]
  const combinedMap = {}
  for (const n of [...BOOK_NUMBERS.filter((n) => n !== book.number), book.number]) Object.assign(combinedMap, cache.maps[n])

  const files = []
  for (const dir of artDirs) {
    if (!fs.existsSync(dir)) throw new Error(`Art dir not found: ${dir}`)
    for (const entry of fs.readdirSync(dir)) {
      if (!entry.endsWith('.webp') || entry.includes('master-sheet')) continue
      const fullPath = path.join(dir, entry)
      files.push({ slotKey: entry.replace(/\.webp$/, ''), fname: entry, fullPath, sha256: crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex') })
    }
  }
  files.sort((a, b) => a.slotKey.localeCompare(b.slotKey))
  const dupSlots = files.map((f) => f.slotKey).filter((k, i, a) => a.indexOf(k) !== i)
  if (dupSlots.length > 0) throw new Error(`Slot found in more than one art dir: ${[...new Set(dupSlots)].join(', ')}`)

  const plan = planAssets(book, files, cache, { forceReupload })
  const toUpload = plan.filter((p) => p.action === 'upload')
  const reusedByContent = plan.filter((p) => p.action === 'reuse' && p.reason.startsWith('same-content'))
  console.log(
    `Art: ${files.length} file(s) in ${artDirs.length} dir(s); upload ${toUpload.length}, reuse ${plan.length - toUpload.length} (by slot hash ${plan.filter((p) => p.reason === 'slot-hash-match').length}, by content ${reusedByContent.length}, legacy slot ${plan.filter((p) => p.reason.startsWith('legacy')).length}). Caches: ${BOOK_NUMBERS.map((n) => `B${n} ${Object.keys(cache.maps[n]).length}`).join(', ')}`,
  )
  for (const p of plan) if (p.action === 'reuse') combinedMap[p.slotKey] = p.assetId

  const saveMaps = () => {
    fs.writeFileSync(book.assetMapPath, JSON.stringify(ownMap, null, 2) + '\n', 'utf8')
    fs.writeFileSync(book.hashMapPath, JSON.stringify(ownHashes, null, 2) + '\n', 'utf8')
  }
  const newlyUploadedIds = []
  if (dryRun) {
    for (const p of toUpload) console.log(`  [dry-run] would upload ${p.slotKey} (${p.reason})`)
    for (const p of reusedByContent) console.log(`  [dry-run] would map ${p.slotKey} -> ${p.assetId} (${p.reason})`)
  } else {
    fs.mkdirSync(path.dirname(book.assetMapPath), { recursive: true })
    for (const p of plan) {
      if (p.action !== 'reuse' || (ownMap[p.slotKey] === p.assetId && ownHashes[p.slotKey] === p.sha256)) continue
      if (p.reason.startsWith('legacy')) continue
      ownMap[p.slotKey] = p.assetId
      ownHashes[p.slotKey] = p.sha256
    }
    saveMaps()
    await runPool(toUpload, 4, async (item) => {
      const assetId = await uploadWebp(sb, item.fullPath, item.fname, {
        module: 'ebooks',
        entityType: chapterId ? 'ebook_chapter' : 'ebook',
        entityId: chapterId ?? ebookId,
      })
      ownMap[item.slotKey] = assetId
      ownHashes[item.slotKey] = item.sha256
      combinedMap[item.slotKey] = assetId
      newlyUploadedIds.push(assetId)
      saveMaps()
      console.log(`  uploaded ${item.slotKey} -> ${assetId}`)
    })
    const toPublish = [...new Set([...newlyUploadedIds, ...reusedByContent.map((p) => p.assetId)])]
    for (let i = 0; i < toPublish.length; i += 20) {
      const batchRes = await callMedia(sb, { action: 'publish-batch', ids: toPublish.slice(i, i + 20) })
      console.log('publish-batch summary:', batchRes.summary)
      if (batchRes.summary.failed > 0) throw new Error(`publish-batch failed: ${JSON.stringify(batchRes)}`)
    }
  }

  const assetPlan = plan.map(({ slotKey, sha256, action, reason, assetId }) => ({ slotKey, sha256, action, reason, assetId: assetId ?? null }))
  if (uploadOnly) {
    if (dryRun) {
      fs.mkdirSync(path.dirname(outPath), { recursive: true })
      fs.writeFileSync(outPath, JSON.stringify({ mode: 'dry-run', book: book.number, uploadOnly: true, artDirs, assetPlan }, null, 2) + '\n', 'utf8')
      console.log(`DRY RUN (upload-only) written: ${outPath}`)
    } else console.log(`UPLOAD-ONLY COMPLETE: uploaded=${newlyUploadedIds.length}, book${book.number}Cached=${Object.keys(ownMap).length}`)
    return
  }

  const unitDir = path.join(book.dir, unit)
  const doc = readJson(path.join(unitDir, `${unit}.document.json`))
  const viTranslations = readJson(path.join(unitDir, `${unit}.vi.translations.json`))
  const audioTracksRaw = readJson(path.join(unitDir, `${unit}.audio-tracks.json`))
  if (doc.templateKey !== book.templateKey) throw new Error(`${unit}.document.json templateKey ${doc.templateKey}, expected ${book.templateKey}`)

  const mediaAssetIds = remapDocument(doc, (slot) => combinedMap[slot])
  const schema = await loadKitSchema(resolveRepo())
  const strict = schema.migrateEbookDocument(doc)
  if (!strict.ok || (strict.replacedBlocks ?? []).length > 0) {
    const issues = (strict.issues ?? []).slice(0, 10).join('\n  ')
    throw new Error(`${unit}.document.json fails the strict kit schema (${strict.reason ?? 'replacedBlocks'}); the reader would replace blocks with placeholders. Fix the data, do not publish:\n  ${issues}`)
  }
  const kitIds = new Set(schema.extractMediaAssetIds(doc).map((x) => String(x).toLowerCase()))
  const missing = [...kitIds].filter((x) => !mediaAssetIds.includes(x))
  if (missing.length > 0) throw new Error(`media ids read by the kit but not gathered by the deploy script: ${missing.join(', ')}`)

  const draftTranslationsJson = { [String(vi.id)]: viTranslations }
  const schemaVersion = doc.schemaVersion ?? 1
  const minTemplateVersion = String(args['min-template-version'] ?? book.minTemplateVersion ?? '1')
  const candidateHash = computeCandidateHash({ schemaVersion, minTemplateVersion, document: doc, translations: draftTranslationsJson, mediaAssetIds })
  const audioTracks = (Array.isArray(audioTracksRaw) ? audioTracksRaw : audioTracksRaw.tracks ?? []).map((t) => ({
    trackKey: t.trackKey ?? t.track_key,
    label: t.label ?? t.trackKey ?? t.track_key,
  }))
  const expectedPubRevId = existingChapter?.published_revision_id ?? null
  const idempotencyKey = `publish:${chapterId}:${expectedPubRevId ?? 'initial'}:${candidateHash}`

  if (dryRun) {
    const payload = {
      mode: 'dry-run',
      book: book.number,
      unit,
      ebookId,
      chapterId,
      chapterArgs: { chapterNumber, title, pageRange, status: existingChapter?.status ?? 'draft' },
      existingChapter,
      artDirs,
      assetPlan,
      draft: { schemaVersion, minTemplateVersion, document: doc, translations: draftTranslationsJson, mediaAssetIds, candidateHash },
      publish: { expectedPublishedRevisionId: expectedPubRevId, idempotencyKey, audioTracks },
    }
    fs.mkdirSync(path.dirname(outPath), { recursive: true })
    fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8')
    console.log(`DRY RUN written: ${outPath}\nmediaAssetIds: ${mediaAssetIds.length} candidateHash: ${candidateHash.slice(0, 16)}... upload: ${toUpload.length}`)
    return
  }

  fs.writeFileSync(path.join(unitDir, `${unit}.live-remapped.document.json`), JSON.stringify(doc, null, 2) + '\n', 'utf8')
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

  const { data: verifyCh } = await sb
    .from('ebook_chapters')
    .select('id, chapter_number, title, page_label_range, status, is_visible, published_revision_id, estimated_size_bytes')
    .eq('id', chapterId)
    .single()
  const { data: verifyTr } = await sb.from('ebook_chapter_translation_revisions').select('revision_id, language_id').eq('revision_id', revisionId)
  let sampleMediaHttpStatus = null
  if (mediaAssetIds.length > 0) {
    const sampleRead = await callMedia(sb, { action: 'read-url', id: mediaAssetIds[0] })
    sampleMediaHttpStatus = (await fetch(sampleRead.url, { method: 'HEAD' })).status
  }
  const summary = {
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
  fs.writeFileSync(path.join(unitDir, 'deploy-result.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8')
  console.log(`\n=== BOOK ${book.number} DEPLOY VERIFICATION ===`)
  console.log(JSON.stringify(summary, null, 2))
  if (sampleMediaHttpStatus !== null && sampleMediaHttpStatus !== 200) throw new Error(`sample media HEAD returned ${sampleMediaHttpStatus}`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) runMain(main)
