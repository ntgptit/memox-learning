// Compare a deploy-chapter.mjs --dry-run payload with the last real deploy and published DB revision. Read only.
// Usage: node tools/ebook-pipeline/compare-deploy-payload.mjs --book N --unit unit-XX --payload FILE [--out FILE]
import fs from 'node:fs'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { adminClient, bookFromArgs, parseArgs, readJson, runMain } from './books.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2))
  const book = bookFromArgs(args)
  const unit = args.unit
  const payload = readJson(path.resolve(args.payload))
  const unitDir = path.join(book.dir, unit)
  const result = readJson(path.join(unitDir, 'deploy-result.json'))
  const remapped = readJson(path.join(unitDir, `${unit}.live-remapped.document.json`))
  const { sb } = await adminClient()
  const { data: rev, error } = await sb
    .from('ebook_chapter_revisions')
    .select('id, chapter_id, ebook_id, revision_number, template_key, schema_version, min_template_version, document_json, media_asset_ids, content_hash, idempotency_key, published_at')
    .eq('id', result.revisionId)
    .maybeSingle()
  if (error) throw error
  const { data: trs, error: tErr } = await sb.from('ebook_chapter_translation_revisions').select('language_id, translations_json').eq('revision_id', result.revisionId)
  if (tErr) throw tErr
  const d = payload.draft
  const checks = []
  const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail })
  check('ebookId = deploy-result', payload.ebookId === result.ebookId, `${payload.ebookId} / ${result.ebookId}`)
  check('chapterId = deploy-result', payload.chapterId === result.chapterId, `${payload.chapterId} / ${result.chapterId}`)
  check('expected published revision = deploy-result revisionId', payload.publish.expectedPublishedRevisionId === result.revisionId, `${payload.publish.expectedPublishedRevisionId} / ${result.revisionId}`)
  check('chapter title = DB', payload.chapterArgs.title === result.chapter.title, `${payload.chapterArgs.title} / ${result.chapter.title}`)
  check('page range = DB', payload.chapterArgs.pageRange === result.chapter.page_label_range, `${payload.chapterArgs.pageRange} / ${result.chapter.page_label_range}`)
  check('mediaAssetIds count = deploy-result', d.mediaAssetIds.length === result.chapterUsedMediaCount, `${d.mediaAssetIds.length} / ${result.chapterUsedMediaCount}`)
  check('audioTracks count = deploy-result', payload.publish.audioTracks.length === result.audioTracksDeclared, `${payload.publish.audioTracks.length} / ${result.audioTracksDeclared}`)
  check('newly uploaded = 0', payload.assetPlan.every((p) => p.action === 'reuse'), payload.assetPlan.filter((p) => p.action !== 'reuse').map((p) => p.slotKey).join(', '))
  check('document = live-remapped.document.json (last deploy)', isDeepStrictEqual(d.document, remapped))
  check('published revision found', Boolean(rev), result.revisionId)
  if (rev) {
    check('document = published document_json', isDeepStrictEqual(d.document, rev.document_json))
    check('mediaAssetIds = published media_asset_ids', isDeepStrictEqual([...d.mediaAssetIds].sort(), [...rev.media_asset_ids].map((x) => x.toLowerCase()).sort()), `${d.mediaAssetIds.length} / ${rev.media_asset_ids.length}`)
    check('candidateHash = published content_hash', d.candidateHash === rev.content_hash, `${d.candidateHash.slice(0, 16)} / ${String(rev.content_hash).slice(0, 16)}`)
    check('schemaVersion = published', d.schemaVersion === rev.schema_version, `${d.schemaVersion} / ${rev.schema_version}`)
    check('minTemplateVersion = published', String(d.minTemplateVersion) === String(rev.min_template_version), `${d.minTemplateVersion} / ${rev.min_template_version}`)
    check('templateKey = published', rev.template_key === book.templateKey, rev.template_key)
    const want = Object.entries(d.translations).map(([k, v]) => [Number(k), v])
    check('translation languages = published', isDeepStrictEqual(want.map(([k]) => k).sort(), (trs ?? []).map((t) => t.language_id).sort()))
    for (const [lang, map] of want) {
      const tr = (trs ?? []).find((t) => t.language_id === lang)
      check(`translations[${lang}] = published translations_json`, tr && isDeepStrictEqual(map, tr.translations_json), tr ? `${Object.keys(map).length} / ${Object.keys(tr.translations_json).length} keys` : 'missing')
    }
    check('idempotency key would be new (same hash, next revision)', payload.publish.idempotencyKey !== rev.idempotency_key, 'expected: key includes previous revision id')
  }
  const out = { book: book.number, unit, revisionId: result.revisionId, publishedAt: rev?.published_at ?? null, passed: checks.every((c) => c.ok), checks }
  if (args.out) fs.writeFileSync(path.resolve(args.out), JSON.stringify(out, null, 2) + '\n', 'utf8')
  for (const c of checks) console.log(`${c.ok ? 'ok  ' : 'DIFF'} ${c.name}${c.detail ? `  (${c.detail})` : ''}`)
  console.log(out.passed ? 'PAYLOAD PARITY OK' : 'PAYLOAD PARITY FAILED')
  if (!out.passed) process.exit(1)
})
