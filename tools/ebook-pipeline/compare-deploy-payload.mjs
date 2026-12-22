// Compare a deploy-chapter.mjs --dry-run payload against the CURRENT live DB book, chapter,
// active published revision, translations, and audio tracks (read-only).
// Usage: node tools/ebook-pipeline/compare-deploy-payload.mjs --book N --unit unit-XX --payload FILE [--out FILE]
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { adminClient, assertOutsideRepo, bookFromArgs, parseArgs, readJson, runMain, writeJsonAtomic } from './books.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2), { known: ['book', 'unit', 'payload', 'out'] })
  const book = bookFromArgs(args)
  const unit = args.unit
  if (!/^unit-\d{2}$/.test(unit ?? '') || !args.payload) {
    throw new Error('Usage: compare-deploy-payload.mjs --book N --unit unit-XX --payload FILE [--out FILE]')
  }
  const payload = readJson(path.resolve(args.payload))
  if (payload.provisionalMedia === true) {
    throw new Error('Cannot compare parity on a provisional dry-run payload (provisionalMedia: true: new art has not been uploaded yet).')
  }

  const { sb, projectRef } = await adminClient({ book })
  if (payload.projectRef && payload.projectRef !== projectRef) {
    throw new Error(`Payload projectRef "${payload.projectRef}" differs from active backend "${projectRef}"`)
  }
  const { data: liveBook, error: bErr } = await sb
    .from('ebooks')
    .select('id, slug, template_key, status')
    .eq('slug', book.slug)
    .is('deleted_at', null)
    .single()
  if (bErr) throw bErr

  const chapterNumber = payload.chapterArgs?.chapterNumber ?? Number.parseInt(unit.slice(5), 10)
  const { data: liveCh, error: chErr } = await sb
    .from('ebook_chapters')
    .select('id, chapter_number, title, page_label_range, status, is_visible, published_revision_id')
    .eq('ebook_id', liveBook.id)
    .eq('chapter_number', chapterNumber)
    .is('deleted_at', null)
    .single()
  if (chErr) throw chErr
  if (!liveCh.published_revision_id) {
    throw new Error(`Chapter ${chapterNumber} has no active published_revision_id in DB yet (nothing to compare parity against).`)
  }

  const { data: rev, error: revErr } = await sb
    .from('ebook_chapter_revisions')
    .select('id, chapter_id, ebook_id, revision_number, template_key, schema_version, min_template_version, document_json, media_asset_ids, content_hash, idempotency_key, published_at')
    .eq('id', liveCh.published_revision_id)
    .single()
  if (revErr) throw revErr
  const { data: trs, error: tErr } = await sb.from('ebook_chapter_translation_revisions').select('language_id, translations_json').eq('revision_id', rev.id)
  if (tErr) throw tErr
  const { data: dbTracks, error: trkErr } = await sb
    .from('ebook_audio_tracks')
    .select('track_key, label, chapter_id')
    .eq('ebook_id', liveBook.id)
  if (trkErr) throw trkErr

  const d = payload.draft
  const checks = []
  const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail })
  check('ebookId = live DB', payload.ebookId === liveBook.id, `${payload.ebookId} / ${liveBook.id}`)
  check('chapterId = live DB', payload.chapterId === liveCh.id, `${payload.chapterId} / ${liveCh.id}`)
  check('expected published revision = active DB revision', payload.publish.expectedPublishedRevisionId === liveCh.published_revision_id, `${payload.publish.expectedPublishedRevisionId} / ${liveCh.published_revision_id}`)
  check('chapter title = live DB', payload.chapterArgs.title === liveCh.title, `${payload.chapterArgs.title} / ${liveCh.title}`)
  check('page range = live DB', payload.chapterArgs.pageRange === liveCh.page_label_range, `${payload.chapterArgs.pageRange} / ${liveCh.page_label_range}`)
  check('newly uploaded = 0', payload.assetPlan.every((p) => p.action === 'reuse'), payload.assetPlan.filter((p) => p.action !== 'reuse').map((p) => p.slotKey).join(', '))
  check('document = active published document_json', isDeepStrictEqual(d.document, rev.document_json))
  check(
    'mediaAssetIds = active published media_asset_ids',
    isDeepStrictEqual([...d.mediaAssetIds].sort(), [...rev.media_asset_ids].map((x) => x.toLowerCase()).sort()),
    `${d.mediaAssetIds.length} / ${rev.media_asset_ids.length}`,
  )
  check('candidateHash = active published content_hash', d.candidateHash === rev.content_hash, `${d.candidateHash.slice(0, 16)} / ${String(rev.content_hash).slice(0, 16)}`)
  check('schemaVersion = active published', d.schemaVersion === rev.schema_version, `${d.schemaVersion} / ${rev.schema_version}`)
  check('minTemplateVersion = active published', String(d.minTemplateVersion) === String(rev.min_template_version), `${d.minTemplateVersion} / ${rev.min_template_version}`)
  check('templateKey = active published', rev.template_key === book.templateKey, rev.template_key)

  const wantTr = Object.entries(d.translations).map(([k, v]) => [Number(k), v])
  check('translation languages = active published', isDeepStrictEqual(wantTr.map(([k]) => k).sort(), (trs ?? []).map((t) => Number(t.language_id)).sort()))
  for (const [lang, map] of wantTr) {
    const tr = (trs ?? []).find((t) => Number(t.language_id) === lang)
    check(`translations[${lang}] = active published`, tr && isDeepStrictEqual(map, tr.translations_json), tr ? `${Object.keys(map).length} / ${Object.keys(tr.translations_json).length} keys` : 'missing')
  }

  // Exact audio track key + label parity (including shared chapter_id IS NULL slots)
  const dbTrackByKey = new Map((dbTracks ?? []).map((t) => [t.track_key, t]))
  const trackMismatches = []
  for (const t of payload.publish.audioTracks ?? []) {
    const row = dbTrackByKey.get(t.trackKey)
    if (!row) trackMismatches.push(`missing:${t.trackKey}`)
    else if (row.label !== t.label) trackMismatches.push(`label:${t.trackKey}(${t.label}!=${row.label})`)
    else if (row.chapter_id !== null && row.chapter_id !== liveCh.id) trackMismatches.push(`owner:${t.trackKey}`)
  }
  check('audioTracks exact key/label/owner parity', trackMismatches.length === 0, trackMismatches.join(', ') || `${(payload.publish.audioTracks ?? []).length} tracks`)

  const out = { projectRef, book: book.number, unit, revisionId: rev.id, publishedAt: rev.published_at ?? null, passed: checks.every((c) => c.ok), checks }
  if (args.out) {
    const outPath = path.resolve(args.out)
    assertOutsideRepo(outPath, 'compare output path')
    writeJsonAtomic(outPath, out)
  }
  for (const c of checks) console.log(`${c.ok ? 'ok  ' : 'DIFF'} ${c.name}${c.detail ? `  (${c.detail})` : ''}`)
  console.log(out.passed ? 'PAYLOAD PARITY OK' : 'PAYLOAD PARITY FAILED')
  if (!out.passed) process.exit(1)
})
