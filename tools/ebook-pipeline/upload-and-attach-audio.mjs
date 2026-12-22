// Upload, publish and attach audio tracks for one chapter of Book N (resumable per-chapter checkpoints).
// Usage: FFPROBE=ffprobe node tools/ebook-pipeline/upload-and-attach-audio.mjs --book N --chapter N --steps check|upload|publish|attach[,...] [--allow-missing cdX-track-NN[,...]]
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { DEFAULTS, MissingAudioFileError, TRACK_KEY_RE, adminClient, bookFromArgs, callMedia, findBook, pad2, parseArgs, readTrackMap, runMain, trackFileName } from './books.mjs'

const VALID_STEPS = ['check', 'upload', 'publish', 'attach']

function probeMs(file) {
  const out = execFileSync(process.env.FFPROBE ?? 'ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' })
  return Math.round(Number(out.trim()) * 1000)
}

export function checkTracks(book, tracks, { probe = probeMs, exists = fs.existsSync, allowMissing = new Set() } = {}) {
  const problems = []
  const skipped = []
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
    const file = path.join(book.audioPath, fileName)
    if (!exists(file)) {
      problems.push(`${t.trackKey}: missing file ${fileName}`)
      continue
    }
    if (!Number.isInteger(t.dur_ms) || t.dur_ms <= 0) {
      problems.push(`${t.trackKey}: dur_ms ${t.dur_ms} is not a positive integer`)
      continue
    }
    const probed = probe(file)
    if (!Number.isFinite(probed) || Math.abs(probed - t.dur_ms) > DEFAULTS.audioDurationToleranceMs) {
      problems.push(`${t.trackKey}: dur_ms ${t.dur_ms} but ffprobe ${probed}`)
    }
  }
  for (const k of allowMissing) if (!skipped.includes(k)) problems.push(`--allow-missing ${k}: not a track of this chapter with "file": null`)
  return { problems, skipped }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const book = bookFromArgs(args)
  const chapter = Number(args.chapter)
  const steps = String(args.steps ?? 'check').split(',')
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > book.chapterCount) {
    throw new Error('Usage: upload-and-attach-audio.mjs --book N --chapter N --steps check|upload|publish|attach[,...]')
  }
  for (const s of steps) if (!VALID_STEPS.includes(s)) throw new Error(`Unknown step ${s}`)

  const allowMissing = new Set(String(args['allow-missing'] ?? '').split(',').filter((x) => x && x !== 'true'))
  const chapterTracks = readTrackMap(book).tracks.filter((t) => t.chapter === chapter)
  if (chapterTracks.length === 0) throw new Error(`No tracks for chapter ${chapter} in ${book.trackMapPath}`)
  const { problems, skipped } = checkTracks(book, chapterTracks, { allowMissing })
  if (problems.length) throw new Error(`Track check failed:\n${problems.join('\n')}`)
  const tracks = chapterTracks.filter((t) => !skipped.includes(t.trackKey))
  console.log(
    `book ${book.number} chapter ${chapter}: ${tracks.length} tracks, trackKey, label, files and dur_ms checked${skipped.length ? `; left out (--allow-missing): ${skipped.join(', ')}` : ''}`,
  )
  if (steps.length === 1 && steps[0] === 'check') return

  fs.mkdirSync(book.checkpointDir, { recursive: true })
  const checkpointPath = path.join(book.checkpointDir, `chapter-${pad2(chapter)}.json`)
  const checkpoint = fs.existsSync(checkpointPath) ? JSON.parse(fs.readFileSync(checkpointPath, 'utf8')) : {}
  const save = () => fs.writeFileSync(checkpointPath, JSON.stringify(checkpoint, null, 2) + '\n', 'utf8')
  for (const t of tracks) {
    const rec = checkpoint[t.trackKey]
    if (rec && rec.durationMs !== t.dur_ms) {
      throw new Error(`${t.trackKey}: checkpoint durationMs ${rec.durationMs} differs from track-map dur_ms ${t.dur_ms}; verify before continuing`)
    }
  }

  const { sb } = await adminClient()
  const bookRow = await findBook(sb, book)
  const { data: slots, error: slotErr } = await sb
    .from('ebook_audio_tracks')
    .select('track_key')
    .eq('ebook_id', bookRow.id)
    .in('track_key', tracks.map((t) => t.trackKey))
  if (slotErr) throw slotErr
  const missingSlots = tracks.filter((t) => !slots.some((s) => s.track_key === t.trackKey))
  if (missingSlots.length) throw new Error(`No DB slot for ${missingSlots.map((t) => t.trackKey).join(', ')}; run setup-book.mjs --book ${book.number}`)

  if (steps.includes('upload')) {
    for (const t of tracks) {
      if (checkpoint[t.trackKey]?.assetId) continue
      const fileName = trackFileName(book, t)
      const bytes = fs.readFileSync(path.join(book.audioPath, fileName))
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
      checkpoint[t.trackKey] = { assetId: String(done.assetId).toLowerCase(), durationMs: t.dur_ms, file: fileName, published: false, attached: false }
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
    const ids = tracks.map((t) => checkpoint[t.trackKey]?.assetId).filter(Boolean)
    if (ids.length !== tracks.length) throw new Error('Upload every track of the chapter before publishing')
    const res = await callMedia(sb, { action: 'publish-batch', ids })
    if (res.summary?.failed > 0) throw new Error(`publish-batch failed: ${JSON.stringify(res)}`)
    for (const t of tracks) checkpoint[t.trackKey].published = true
    save()
    console.log('published:', JSON.stringify(res.summary))
  }

  if (steps.includes('attach')) {
    for (const t of tracks) {
      const rec = checkpoint[t.trackKey]
      if (!rec?.published) throw new Error(`${t.trackKey} is not published; run the publish step first`)
      if (rec.attached) continue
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
