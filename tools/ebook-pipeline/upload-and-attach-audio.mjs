// Upload, publish and attach audio tracks for one chapter of Book N (digest-bound checkpoints,
// safe audio path containment, chunked publish-batch <= 20, live DB attachment verification).
// Usage: FFPROBE=ffprobe node tools/ebook-pipeline/upload-and-attach-audio.mjs --book N --chapter N --steps check|upload|publish|attach[,...] [--allow-missing cdX-track-NN[,...]]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import {
  DEFAULTS,
  MissingAudioFileError,
  TRACK_KEY_RE,
  adminClient,
  bookFromArgs,
  callMedia,
  findBook,
  pad2,
  parseArgs,
  readJsonIfExists,
  readTrackMap,
  resolveSafeAudioPath,
  runMain,
  trackFileName,
  unitSpec,
  unitTag,
  writeJsonAtomic,
} from './books.mjs'

const VALID_STEPS = ['check', 'upload', 'publish', 'attach']

function probeMs(file) {
  const out = execFileSync(process.env.FFPROBE ?? 'ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' })
  return Math.round(Number(out.trim()) * 1000)
}

export function checkTracks(book, tracks, { probe = probeMs, resolveFile = null, allowMissing = new Set() } = {}) {
  const problems = []
  const skipped = []
  const verifiedFiles = new Map()
  const seen = new Set()
  for (const t of tracks) {
    const m = TRACK_KEY_RE.exec(t.trackKey ?? '')
    if (!m) {
      problems.push(`${t.trackKey}: trackKey is not "cdX-track-NN"`)
      continue
    }
    if (seen.has(t.trackKey)) problems.push(`${t.trackKey}: listed twice in track-map.json`)
    seen.add(t.trackKey)
    const label = `CD${m[1]} TRACK ${m[2]}`
    if (t.label !== label) problems.push(`${t.trackKey}: label "${t.label}", expected "${label}"`)
    let fileName
    try {
      fileName = trackFileName(book, t)
    } catch (err) {
      if (err instanceof MissingAudioFileError && allowMissing.has(t.trackKey)) skipped.push(t.trackKey)
      else problems.push(err instanceof MissingAudioFileError ? `${err.message}; if the owner accepts it, pass --allow-missing ${t.trackKey}` : err.message)
      continue
    }
    let resolvedPath
    try {
      resolvedPath = resolveFile ? resolveFile(book.audioPath, fileName) : resolveSafeAudioPath(book.audioPath, fileName)
      if (!resolvedPath) {
        problems.push(`${t.trackKey}: missing file ${fileName}`)
        continue
      }
    } catch (err) {
      problems.push(`${t.trackKey}: ${err.message}`)
      continue
    }
    if (!Number.isInteger(t.dur_ms) || t.dur_ms <= 0) {
      problems.push(`${t.trackKey}: dur_ms ${t.dur_ms} is not a positive integer`)
      continue
    }
    const probed = probe(resolvedPath)
    if (!Number.isFinite(probed) || Math.abs(probed - t.dur_ms) > DEFAULTS.audioDurationToleranceMs) {
      problems.push(`${t.trackKey}: dur_ms ${t.dur_ms} but ffprobe ${probed}`)
      continue
    }
    verifiedFiles.set(t.trackKey, { fileName, resolvedPath })
  }
  for (const k of allowMissing) if (!skipped.includes(k)) problems.push(`--allow-missing ${k}: not a track of this chapter with "file": null`)
  return { problems, skipped, verifiedFiles }
}

async function main() {
  const args = parseArgs(process.argv.slice(2), { known: ['book', 'chapter', 'steps', 'allow-missing'] })
  const book = bookFromArgs(args)
  const chapter = Number.parseInt(String(args.chapter ?? ''), 10)
  const steps = String(args.steps ?? 'check').split(',').filter(Boolean)
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > book.chapterCount || steps.length === 0) {
    throw new Error('Usage: upload-and-attach-audio.mjs --book N --chapter N --steps check|upload|publish|attach[,...]')
  }
  for (const s of steps) if (!VALID_STEPS.includes(s)) throw new Error(`Unknown step ${s}`)

  const allowMissing = new Set(String(args['allow-missing'] ?? '').split(',').filter((x) => x && x !== 'true'))
  const expectedKeys = book.units ? new Set(unitSpec(book, unitTag(chapter)).trackKeys) : null
  const chapterTracks = readTrackMap(book).tracks.filter((t) => t.chapter === chapter)
  if (chapterTracks.length === 0) {
    if (expectedKeys && expectedKeys.size === 0 && allowMissing.size === 0) {
      console.log(`book ${book.number} chapter ${chapter}: 0 expected tracks; nothing to upload, publish or attach`)
      return
    }
    throw new Error(`No tracks for chapter ${chapter} in ${book.trackMapPath} (expected ${expectedKeys ? expectedKeys.size : 'at least 1'})`)
  }
  if (expectedKeys) {
    const actualSet = new Set(chapterTracks.map((t) => t.trackKey))
    const missingFromMap = [...expectedKeys].filter((k) => !actualSet.has(k))
    const unexpectedInMap = [...actualSet].filter((k) => !expectedKeys.has(k))
    if (missingFromMap.length || unexpectedInMap.length) {
      throw new Error(`track-map.json mismatch for chapter ${chapter}: missing=[${missingFromMap.join(', ')}] unexpected=[${unexpectedInMap.join(', ')}]`)
    }
  }

  const { problems, skipped, verifiedFiles } = checkTracks(book, chapterTracks, { allowMissing })
  if (problems.length) throw new Error(`Track check failed:\n${problems.join('\n')}`)
  const tracks = chapterTracks.filter((t) => !skipped.includes(t.trackKey))
  console.log(
    `book ${book.number} chapter ${chapter}: ${tracks.length} track(s), trackKey, label, safe paths and dur_ms checked${skipped.length ? `; left out (--allow-missing): ${skipped.join(', ')}` : ''}`,
  )
  if (steps.length === 1 && steps[0] === 'check') return

  const isMutating = steps.some((s) => s !== 'check')
  const { sb, projectRef } = await adminClient({ book, requireExplicitTarget: isMutating })
  const bookRow = await findBook(sb, book)

  const checkpointPath = path.join(book.checkpointDir, `chapter-${pad2(chapter)}.json`)
  const checkpoint = readJsonIfExists(checkpointPath, {})
  const save = () => writeJsonAtomic(checkpointPath, checkpoint)

  // Read verified bytes once and compute sha256 to detect equal-duration replacements (B24 + B25)
  const trackData = new Map()
  for (const t of tracks) {
    const { fileName, resolvedPath } = verifiedFiles.get(t.trackKey)
    const bytes = fs.readFileSync(resolvedPath)
    const sha256 = crypto.createHash('sha256').update(bytes).digest('hex')
    trackData.set(t.trackKey, { fileName, bytes, sha256 })
    const rec = checkpoint[t.trackKey]
    if (rec && (rec.projectRef !== projectRef || rec.bookId !== bookRow.id || rec.sha256 !== sha256 || rec.durationMs !== t.dur_ms)) {
      console.log(`invalidating stale checkpoint for ${t.trackKey} (source bytes, duration or backend changed)`)
      delete checkpoint[t.trackKey]
      save()
    }
  }

  const { data: slots, error: slotErr } = await sb
    .from('ebook_audio_tracks')
    .select('track_key, media_asset_id')
    .eq('ebook_id', bookRow.id)
    .in('track_key', tracks.map((t) => t.trackKey))
  if (slotErr) throw slotErr
  const slotByKey = new Map((slots ?? []).map((s) => [s.track_key, s]))
  const missingSlots = tracks.filter((t) => !slotByKey.has(t.trackKey))
  if (missingSlots.length) throw new Error(`No DB slot for ${missingSlots.map((t) => t.trackKey).join(', ')}; run setup-book.mjs --book ${book.number}`)

  if (steps.includes('upload')) {
    for (const t of tracks) {
      if (checkpoint[t.trackKey]?.assetId) continue
      const { fileName, bytes, sha256 } = trackData.get(t.trackKey)
      const grant = await callMedia(sb, {
        action: 'upload-url',
        mimeType: 'audio/mpeg',
        size: bytes.byteLength,
        name: `${book.slotPrefix}${t.trackKey}.mp3`,
        module: 'ebooks',
        entityType: 'ebook',
        entityId: bookRow.id,
      })
      const put = await fetch(grant.upload.url, { method: 'PUT', headers: grant.upload.headers, body: bytes })
      if (!put.ok) throw new Error(`R2 PUT failed for ${t.trackKey} (${put.status})`)
      const done = await callMedia(sb, { action: 'complete-upload', uploadId: grant.uploadId })
      checkpoint[t.trackKey] = {
        projectRef,
        bookId: bookRow.id,
        sha256,
        assetId: String(done.assetId).toLowerCase(),
        durationMs: t.dur_ms,
        file: fileName,
        published: false,
        attached: false,
      }
      save()
      console.log(`uploaded ${t.trackKey} -> ${checkpoint[t.trackKey].assetId}`)
    }
  }

  if (tracks.length === 0) {
    console.log('no track of this chapter has source audio: nothing to upload, publish or attach')
    console.log('done')
    return
  }

  if (steps.includes('publish')) {
    const needPub = tracks.filter((t) => !checkpoint[t.trackKey]?.published)
    const missingUp = needPub.filter((t) => !checkpoint[t.trackKey]?.assetId)
    if (missingUp.length) throw new Error(`Upload every track before publishing: missing ${missingUp.map((t) => t.trackKey).join(', ')}`)
    const failed = []
    for (let i = 0; i < needPub.length; i += 20) {
      const chunk = needPub.slice(i, i + 20)
      const ids = chunk.map((t) => checkpoint[t.trackKey].assetId)
      const res = await callMedia(sb, { action: 'publish-batch', ids })
      const results = Array.isArray(res.results) ? res.results : []
      for (const t of chunk) {
        const id = checkpoint[t.trackKey].assetId
        const row = results.find((r) => String(r.id).toLowerCase() === id)
        if (row && (row.status === 'published' || row.status === 'already_published')) {
          checkpoint[t.trackKey].published = true
          save()
        } else {
          failed.push({ trackKey: t.trackKey, id, row: row ?? 'missing-result' })
        }
      }
      console.log('published chunk:', JSON.stringify(res.summary))
    }
    if (failed.length) throw new Error(`publish-batch failed for ${failed.length} track(s): ${JSON.stringify(failed)}`)
  }

  if (steps.includes('attach')) {
    for (const t of tracks) {
      const rec = checkpoint[t.trackKey]
      if (!rec?.published) throw new Error(`${t.trackKey} is not published; run the publish step first`)
      const currentDbId = slotByKey.get(t.trackKey)?.media_asset_id?.toLowerCase() ?? null
      if (currentDbId === rec.assetId) {
        rec.attached = true
        save()
        continue
      }
      const { error } = await sb.rpc('fc_ebooks_attach_audio_track_media', {
        p_ebook_id: bookRow.id,
        p_track_key: t.trackKey,
        p_media_asset_id: rec.assetId,
        p_duration_ms: rec.durationMs,
      })
      if (error) throw new Error(`attach ${t.trackKey}: ${error.message}`)
      rec.attached = true
      save()
      console.log(`attached ${t.trackKey}`)
    }
    const { data: after, error: aErr } = await sb
      .from('ebook_audio_tracks')
      .select('track_key, media_asset_id')
      .eq('ebook_id', bookRow.id)
      .in('track_key', tracks.map((t) => t.trackKey))
    if (aErr) throw aErr
    const notAttached = tracks.filter((t) => after.find((r) => r.track_key === t.trackKey)?.media_asset_id?.toLowerCase() !== checkpoint[t.trackKey].assetId)
    if (notAttached.length) throw new Error(`DB does not show the attached asset for ${notAttached.map((t) => t.trackKey).join(', ')}`)
  }
  console.log('done')
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) runMain(main)
