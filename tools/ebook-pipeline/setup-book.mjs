// Create Book N on Supabase: ebooks row in "draft", cover on R2, translation languages,
// draft chapters, and one ebook_audio_tracks slot per track of track-map.json (cdX-track-NN).
// Idempotent: a rerun creates only what is missing and never alters existing rows.
// Usage: node tools/ebook-pipeline/setup-book.mjs --book N [--series-slug SLUG] [--dry-run]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveCoverId } from './cover-id.mjs'
import { DEFAULTS, TRACK_KEY_RE, adminClient, bookFromArgs, callMedia, chapterPageRange, need, parseArgs, readJsonIfExists, readTrackMap, runMain, trackFileName } from './books.mjs'

export function checkTrackMap(book, trackMap, audioFiles) {
  const problems = []
  const warnings = []
  const seen = new Set()
  const used = new Set()
  for (const t of trackMap.tracks ?? []) {
    const m = TRACK_KEY_RE.exec(t.trackKey ?? '')
    if (!m) problems.push(`${t.trackKey}: trackKey is not "cdX-track-NN"`)
    else if (t.label !== `CD${m[1]} TRACK ${m[2]}`) problems.push(`${t.trackKey}: label "${t.label}", expected "CD${m[1]} TRACK ${m[2]}"`)
    if (seen.has(t.trackKey)) problems.push(`${t.trackKey}: listed twice`)
    seen.add(t.trackKey)
    if (!Number.isInteger(t.chapter) || t.chapter < 1 || t.chapter > book.chapterCount) problems.push(`${t.trackKey}: unknown chapter ${t.chapter}`)
    if (t.file === null) {
      warnings.push(`${t.trackKey}: "file": null (no source audio); its slot is created but stays without media until attached`)
      continue
    }
    if (!Number.isInteger(t.dur_ms) || t.dur_ms <= 0) problems.push(`${t.trackKey}: dur_ms ${t.dur_ms} is not a positive integer`)
    try {
      const f = trackFileName(book, t)
      if (!audioFiles.includes(f)) problems.push(`${t.trackKey}: file ${f} not in ${book.audioPath}`)
      used.add(f)
    } catch (err) {
      problems.push(err.message)
    }
  }
  const unused = new Set((trackMap.unusedFiles ?? []).map((u) => (typeof u === 'string' ? u : u.file)))
  for (const f of audioFiles) if (!used.has(f) && !unused.has(f)) problems.push(`audio file ${f} has no track and is not listed in track-map.json "unusedFiles"`)
  return { problems, warnings }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const book = bookFromArgs(args)
  const dryRun = args['dry-run'] === 'true'
  const seriesSlug = args['series-slug'] ?? book.seriesSlug ?? null

  const titles = need(book, 'chapterTitles')
  if (titles.length !== book.chapterCount) throw new Error(`books.json: Book ${book.number} chapterTitles has ${titles.length} entries, expected ${book.chapterCount}`)
  const CHAPTERS = titles.map((title, i) => {
    const r = chapterPageRange(book, i + 1)
    return { num: i + 1, title, range: r.label }
  })
  const trackMap = readTrackMap(book)
  if (trackMap.book !== undefined && trackMap.book !== book.templateKey) throw new Error(`${book.trackMapPath} is for ${trackMap.book}, not ${book.templateKey}`)
  const fileRe = new RegExp(book.audio.fileRegex)
  const audioFiles = fs.existsSync(book.audioPath) ? fs.readdirSync(book.audioPath).filter((f) => fileRe.test(f)).sort() : []
  const { problems, warnings } = checkTrackMap(book, trackMap, audioFiles)
  if (problems.length) throw new Error(`track-map check failed:\n${problems.join('\n')}`)
  for (const w of warnings) console.warn(`WARN ${w}`)
  if (!fs.existsSync(book.coverPath)) throw new Error(`missing cover ${book.coverPath}`)
  const coverBytes = fs.readFileSync(book.coverPath)
  const coverSha = crypto.createHash('sha256').update(coverBytes).digest('hex')
  console.log(`inputs ok: ${CHAPTERS.length} chapters, ${trackMap.tracks.length} tracks (${audioFiles.length} audio files), cover ${coverBytes.byteLength} bytes`)

  const { sb } = await adminClient()
  const write = async (what, fn) => {
    if (dryRun) {
      console.log(`[dry-run] would ${what}`)
      return null
    }
    return fn()
  }

  const refSlug = book.copyDefaultsFromSlug ?? 'korean-general-book-1'
  const { data: refBook, error: refErr } = await sb.from('ebooks').select('id, series_id, source_language_id, fidelity_tier, access_mode').eq('slug', refSlug).single()
  if (refErr) throw refErr
  const { data: langs, error: lErr } = await sb.from('ebook_translation_languages').select('language_id, status, position').eq('ebook_id', refBook.id)
  if (lErr) throw lErr

  let targetSeriesId = refBook.series_id
  if (seriesSlug) {
    const { data: seriesRow, error: sErr } = await sb.from('ebook_series').select('id, slug').eq('slug', seriesSlug).is('deleted_at', null).maybeSingle()
    if (sErr) throw sErr
    if (!seriesRow) throw new Error(`ebook_series slug "${seriesSlug}" not found on Supabase; create the series first`)
    targetSeriesId = seriesRow.id
  }

  const { data: existing, error: exErr } = await sb
    .from('ebooks')
    .select('id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id, access_mode, status')
    .eq('slug', book.slug)
    .is('deleted_at', null)
    .maybeSingle()
  if (exErr) throw exErr
  if (existing && existing.template_key !== book.templateKey) throw new Error(`${book.slug} exists with template_key ${existing.template_key}, expected ${book.templateKey}`)

  let bookId = existing?.id ?? null
  if (!bookId) {
    bookId = await write(`create ${book.slug} ("${book.title}", ${book.templateKey}, series ${seriesSlug ?? targetSeriesId}, draft)`, async () => {
      const { data, error } = await sb.rpc('fc_ebooks_upsert_book', {
        p_id: null,
        p_series_id: targetSeriesId,
        p_slug: book.slug,
        p_title: book.title,
        p_level: book.level,
        p_template_key: book.templateKey,
        p_fidelity_tier: refBook.fidelity_tier,
        p_source_language_id: refBook.source_language_id,
        p_cover_media_id: null,
        p_access_mode: refBook.access_mode,
        p_status: 'draft',
      })
      if (error) throw error
      console.log(`created Book ${book.number}:`, String(data))
      return String(data)
    })
  } else console.log(`Book ${book.number} exists, its fields are left as they are:`, bookId, existing.status)

  const assetMap = readJsonIfExists(book.assetMapPath, {})
  const hashMap = readJsonIfExists(book.hashMapPath, {})
  const coverSlot = book.cover.slot
  let coverId = existing?.cover_media_id ?? null
  if (!coverId) {
    coverId = await write(`upload cover ${path.basename(book.coverPath)} and set it on the book`, async () => {
      const id = await resolveCoverId({
        reusedId: assetMap[`${coverSlot}-ebook`] === bookId && hashMap[coverSlot] === coverSha ? (assetMap[coverSlot] ?? null) : null,
        publish: (x) => callMedia(sb, { action: 'publish-batch', ids: [x] }),
        upload: async () => {
          const grant = await callMedia(sb, {
            action: 'upload-url',
            mimeType: 'image/webp',
            size: coverBytes.byteLength,
            name: `${coverSlot}.webp`,
            module: 'ebooks',
            entityType: 'ebook',
            entityId: bookId,
          })
          const put = await fetch(grant.upload.url, { method: 'PUT', headers: grant.upload.headers, body: coverBytes })
          if (!put.ok) throw new Error(`R2 PUT failed (${put.status})`)
          const done = await callMedia(sb, { action: 'complete-upload', uploadId: grant.uploadId })
          return String(done.assetId).toLowerCase()
        },
        saveId: async (x) => {
          assetMap[coverSlot] = x
          assetMap[`${coverSlot}-ebook`] = bookId
          hashMap[coverSlot] = coverSha
          fs.mkdirSync(path.dirname(book.assetMapPath), { recursive: true })
          fs.writeFileSync(book.assetMapPath, JSON.stringify(assetMap, null, 2) + '\n', 'utf8')
          fs.writeFileSync(book.hashMapPath, JSON.stringify(hashMap, null, 2) + '\n', 'utf8')
          console.log('cover uploaded:', x)
        },
        log: console.log,
      })
      const { data: cur, error: curErr } = await sb
        .from('ebooks')
        .select('series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, status')
        .eq('id', bookId)
        .single()
      if (curErr) throw curErr
      const { error } = await sb.rpc('fc_ebooks_upsert_book', {
        p_id: bookId,
        p_series_id: cur.series_id,
        p_slug: cur.slug,
        p_title: cur.title,
        p_level: cur.level,
        p_template_key: cur.template_key,
        p_fidelity_tier: cur.fidelity_tier,
        p_source_language_id: cur.source_language_id,
        p_cover_media_id: id,
        p_access_mode: cur.access_mode,
        p_status: cur.status,
      })
      if (error) throw error
      console.log('cover set:', id)
      return id
    })
  }

  const readRows = async (table, columns) => {
    if (!bookId) return []
    const q = sb.from(table).select(columns).eq('ebook_id', bookId)
    const { data, error } = table === 'ebook_chapters' ? await q.is('deleted_at', null) : await q
    if (error) throw error
    return data
  }

  const haveLangs = await readRows('ebook_translation_languages', 'language_id')
  if (haveLangs.length === 0) {
    await write(`copy ${langs.length} translation language(s) from ${refSlug}`, async () => {
      for (const lang of langs) {
        const { error } = await sb.rpc('fc_ebooks_set_translation_language', { p_ebook_id: bookId, p_language_id: lang.language_id, p_status: lang.status, p_position: lang.position })
        if (error) throw error
      }
      console.log(`translation languages copied from ${refSlug}:`, langs.length)
    })
  }

  const haveChapters = await readRows('ebook_chapters', 'id, chapter_number')
  const chapterIds = new Map(haveChapters.map((c) => [c.chapter_number, String(c.id)]))
  let newChapters = 0
  for (const ch of CHAPTERS) {
    if (chapterIds.has(ch.num)) continue
    const id = await write(`create chapter ${ch.num} "${ch.title}" (${ch.range}, draft)`, async () => {
      const { data, error } = await sb.rpc('fc_ebooks_upsert_chapter', {
        p_id: null,
        p_ebook_id: bookId,
        p_chapter_number: ch.num,
        p_title: ch.title,
        p_page_label_range: ch.range,
        p_status: 'draft',
      })
      if (error) throw error
      return String(data)
    })
    if (id) chapterIds.set(ch.num, id)
    newChapters++
  }
  console.log(`chapters: ${haveChapters.length} present, ${newChapters} ${dryRun ? 'to create' : 'created'}`)

  const haveTracks = await readRows('ebook_audio_tracks', 'track_key')
  const trackKeys = new Set(haveTracks.map((t) => t.track_key))
  let newTracks = 0
  for (const t of trackMap.tracks) {
    if (trackKeys.has(t.trackKey)) continue
    await write(`create track slot ${t.trackKey} (chapter ${t.chapter})`, async () => {
      const { error } = await sb.rpc('fc_ebooks_upsert_audio_track_slot', { p_ebook_id: bookId, p_chapter_id: chapterIds.get(t.chapter), p_track_key: t.trackKey, p_label: t.label })
      if (error) throw new Error(`${t.trackKey}: ${error.message}`)
    })
    newTracks++
  }
  console.log(`track slots: ${haveTracks.length} present, ${newTracks} ${dryRun ? 'to create' : 'created'}`)
  const extraSlots = haveTracks.filter((t) => !trackMap.tracks.some((x) => x.trackKey === t.track_key))
  if (extraSlots.length) console.warn(`WARN slots in DB but not in track-map.json: ${extraSlots.map((t) => t.track_key).join(', ')}`)

  if (dryRun) {
    console.log(`dry-run done (base ${book.baseUrl ?? DEFAULTS.baseUrl}); nothing written`)
    return
  }
  fs.writeFileSync(book.dbFile, JSON.stringify({ bookId, coverId, chapters: Object.fromEntries(chapterIds) }, null, 2) + '\n', 'utf8')
  console.log('done')
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) runMain(main)
