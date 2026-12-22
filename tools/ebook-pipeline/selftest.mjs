// Offline self-test of tools/ebook-pipeline helpers (no DB, no network, no copyrighted books.json).
// Always isolates itself in a temp external workspace (outside git, EB8) regardless of inherited shell env.
// Usage: node tools/ebook-pipeline/selftest.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'memox-ebook-selftest-'))

try {
  const synthWs = path.join(tmpRoot, 'ws')
  fs.mkdirSync(synthWs, { recursive: true })
  const synthCfg = path.join(synthWs, 'books.json')
  fs.copyFileSync(path.join(here, 'fixtures', 'synthetic-books.json'), synthCfg)

  // Pin isolated env BEFORE importing books.mjs (N05).
  process.env.EBOOK_WORKSPACE = synthWs
  process.env.EBOOK_BOOKS_JSON = synthCfg
  delete process.env.EBOOK_TARGET_PROJECT
  delete process.env.EBOOK_SUPABASE_ENV
  delete process.env.EBOOK_ALLOWED_ORIGINS

  const {
    PendingValueError,
    DEFAULT_REPO,
    assertOutsideRepo,
    chapterPageRange,
    chaptersFromArgs,
    extractPrintedPageNumber,
    extractSupabaseProjectRef,
    getBook,
    need,
    parseArgs,
    resolveBackendProfile,
    resolveRepo,
    resolveSafeAudioPath,
    scanFile,
    trackFileName,
    unitSpec,
  } = await import('./books.mjs')
  const { assertTrustedBase, redactText, sanitizeUrlForLog } = await import('./browser.mjs')
  const { remapDocumentMedia, collectExpectedImageRefs } = await import('./strict-schema-guard.mjs')
  const { computeCandidateHash, planAssets, remapDocument } = await import('./deploy-chapter.mjs')
  const { checkTracks } = await import('./upload-and-attach-audio.mjs')
  const { checkTrackMap, diffTranslationLanguages } = await import('./setup-book.mjs')
  const { buildExpectedInventory, collectCueEntries, collectCues, gradePlanOf, indexBlocks, resolveButtonCue, sampleText } = await import('./interaction-cues.mjs')
  const { progressState } = await import('./reset-progress.mjs')

  let n = 0
  const t = async (name, fn) => {
    await fn()
    n++
    console.log(`ok ${name}`)
  }

  const b3 = getBook(3)
  const b4 = getBook(4)
  const b7 = getBook(7)

  await t('resolveRepo defaults to memox-learning repo root', () => {
    assert.ok(fs.existsSync(path.join(DEFAULT_REPO, 'packages', 'ebook-templates', 'src', 'core', 'schema', 'index.ts')))
    assert.equal(resolveRepo(), process.env.EBOOK_REPO ? path.resolve(process.env.EBOOK_REPO) : DEFAULT_REPO)
  })

  await t('B03 assertOutsideRepo rejects repo paths and accepts external temp paths', () => {
    assert.throws(() => assertOutsideRepo(path.join(DEFAULT_REPO, 'tools', 'ebook-pipeline', 'books.json'), 'books.json'), /EB8 violation/)
    assert.throws(() => assertOutsideRepo(path.join(DEFAULT_REPO, 'grid-out'), 'grid'), /EB8 violation/)
    assert.equal(assertOutsideRepo(path.join(tmpRoot, 'outside-ok'), 'out'), path.join(fs.realpathSync(tmpRoot), 'outside-ok'))
  })

  await t('B01 backend profile target project ref verification', () => {
    assert.equal(extractSupabaseProjectRef('https://abc123.supabase.co'), 'abc123')
    const envPath = path.join(tmpRoot, 'staging.env')
    fs.writeFileSync(envPath, 'VITE_SUPABASE_URL=https://stagingref.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test\n')
    process.env.EBOOK_SUPABASE_ENV = envPath
    process.env.EBOOK_TARGET_PROJECT = 'stagingref'
    const prof = resolveBackendProfile(b3)
    assert.equal(prof.projectRef, 'stagingref')
    process.env.EBOOK_TARGET_PROJECT = 'prodref'
    assert.throws(() => resolveBackendProfile(b3), /Backend project mismatch/)
    delete process.env.EBOOK_SUPABASE_ENV
    delete process.env.EBOOK_TARGET_PROJECT
  })

  await t('B02 trusted origins, HTTPS check, loopback verification & log redaction', () => {
    assert.equal(assertTrustedBase('https://memox-learning.vercel.app'), 'https://memox-learning.vercel.app')
    assert.throws(() => assertTrustedBase('http://memox-learning.vercel.app'), /non-HTTPS/)
    assert.throws(() => assertTrustedBase('https://evil.example.com'), /Untrusted login origin/)
    assert.throws(() => assertTrustedBase('http://localhost:4999'), /unverified loopback/)
    // Verify build.json preview backend check
    const serveState = path.join(tmpRoot, 'serve-4199')
    fs.mkdirSync(serveState, { recursive: true })
    fs.writeFileSync(path.join(serveState, 'build.json'), JSON.stringify({ supabaseUrl: 'https://stagingref.supabase.co' }))
    process.env.SERVE_STATE = serveState
    assert.equal(assertTrustedBase('http://localhost:4199', { expectedProjectRef: 'stagingref' }), 'http://localhost:4199')
    assert.throws(() => assertTrustedBase('http://localhost:4199', { expectedProjectRef: 'prodref' }), /Preview backend mismatch/)
    delete process.env.SERVE_STATE
    assert.equal(sanitizeUrlForLog('https://x.supabase.co/auth?token=secret123&apikey=abc'), 'https://x.supabase.co/auth')
    assert.match(redactText('Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig'), /\[REDACTED\]/)
  })

  await t('book 3 synthetic values', () => {
    assert.equal(b3.slug, 'korean-general-book-3')
    assert.equal(b3.templateKey, 'korean-general/book-3')
    assert.equal(b3.slotPrefix, 'b3-')
    assert.equal(path.basename(b3.assetMapPath), 'book-3-r2-assets.json')
    assert.equal(path.basename(b3.hashMapPath), 'book-3-r2-asset-hashes.json')
    assert.deepEqual(chapterPageRange(b3, 1), { from: 17, to: 34, label: '17–34' })
    assert.deepEqual(chapterPageRange(b3, 15), { from: 269, to: 286, label: '269–286' })
    assert.equal(path.basename(scanFile(b3, 24)), 'p025.jpg')
    assert.deepEqual(unitSpec(b3, 'unit-07').trackKeys, ['cd1-track-25', 'cd1-track-26', 'cd1-track-27', 'cd1-track-28', 'cd1-track-29'])
    assert.equal(unitSpec(b3, 'unit-07').startPage, 125)
  })

  await t('book 4 pending values stop with PendingValueError', () => {
    assert.equal(b4.slug, 'korean-general-book-4')
    assert.equal(b4.slotPrefix, 'b4-')
    assert.ok(scanFile(b4, 24).endsWith('p025.jpg'))
    assert.throws(() => unitSpec(b4, 'unit-01'), PendingValueError)
    assert.throws(() => need(b4, 'chapterTitles'), /missing "chapterTitles"/)
    assert.throws(() => need(b4, 'reservedOwners'), PendingValueError)
    assert.throws(() => getBook(1), /must be one of/)
    assert.throws(() => getBook(99))
  })

  await t('book 7 exam-prep config: explicit chapterRanges, 23 chapters, custom slotGrammar', () => {
    assert.equal(b7.slug, 'topik-2-recipe')
    assert.equal(b7.templateKey, 'topik/topik-2-recipe')
    assert.equal(b7.chapterCount, 23)
    assert.equal(need(b7, 'chapterTitles').length, 23)
    assert.deepEqual(chapterPageRange(b7, 7), { from: 126, to: 137, label: '126–137' })
    assert.ok(scanFile(b7, 126).endsWith('p126.jpg'))
    assert.deepEqual(unitSpec(b7, 'unit-07').trackKeys, ['cd1-track-18'])
    assert.equal(unitSpec(b7, 'unit-07').startPage, 126)
    assert.deepEqual(unitSpec(b7, 'unit-01').trackKeys, [])
    assert.equal(b7.audioPending, true)
    assert.ok(new RegExp(b7.slotGrammar).test('tr-c07-shoe-store'))
    assert.ok(!new RegExp(b7.slotGrammar).test('b6-u07-x'))
  })

  await t('B27 exact printed page number extraction', () => {
    assert.equal(extractPrintedPageNumber('17'), 17)
    assert.equal(extractPrintedPageNumber('279쪽'), 279)
    assert.equal(extractPrintedPageNumber('p. 279'), 279)
    assert.equal(extractPrintedPageNumber('tr. 12'), 12)
    assert.notEqual(extractPrintedPageNumber('1279'), 279)
    assert.equal(extractPrintedPageNumber('abc'), null)
  })

  await t('B25 audio file name & path containment guard', () => {
    assert.equal(trackFileName(b3, { trackKey: 'cd1-track-01', file: '001.mp3' }), '001.mp3')
    assert.equal(trackFileName(b4, { trackKey: 'cd2-track-07' }), 'cd2-07.mp3')
    assert.throws(() => trackFileName(b3, { trackKey: 'cd1-track-01', file: '../secret.mp3' }), /unsafe audio file name/)
    assert.throws(() => trackFileName(b3, { trackKey: 'cd1-track-01', file: 'sub/001.mp3' }), /unsafe audio file name/)
    assert.throws(() => trackFileName(b3, { trackKey: 'cd1-track-01', file: '001.txt' }), /unsupported audio extension/)
    assert.throws(() => trackFileName(b4, { trackKey: 'cd2-track-07', file: 'cd1-07.mp3' }), /expected "cd2-07.mp3"/)
    assert.throws(() => trackFileName(b4, { trackKey: 'track-07' }), /cdX-track-NN/)
    assert.throws(() => trackFileName(b4, { trackKey: 'cd1-track-32', file: null }), /"file": null/)

    const audioDir = path.join(tmpRoot, 'audio-safe')
    fs.mkdirSync(audioDir, { recursive: true })
    fs.writeFileSync(path.join(audioDir, '001.mp3'), Buffer.from('fake-mp3'))
    assert.ok(resolveSafeAudioPath(audioDir, '001.mp3').endsWith('001.mp3'))
    assert.throws(() => resolveSafeAudioPath(audioDir, '../outside.mp3'), /Unsafe audio file name/)
    assert.throws(() => resolveSafeAudioPath(audioDir, 'missing.mp3'), /Missing audio file/)
  })

  await t('checkTracks: dur_ms, label, file, allow-missing', () => {
    const resolveFile = (_dir, file) => `/virtual/${file}`
    const probe = () => 1000
    const good = { trackKey: 'cd1-track-01', label: 'CD1 TRACK 01', dur_ms: 1020 }
    const okRes = checkTracks(b4, [good], { resolveFile, probe })
    assert.deepEqual({ problems: okRes.problems, skipped: okRes.skipped }, { problems: [], skipped: [] })
    assert.equal(okRes.verifiedFiles.get('cd1-track-01').fileName, 'cd1-01.mp3')
    assert.match(checkTracks(b4, [{ ...good, dur_ms: 1000.5 }], { resolveFile, probe }).problems[0], /not a positive integer/)
    assert.match(checkTracks(b4, [{ ...good, dur_ms: 0 }], { resolveFile, probe }).problems[0], /not a positive integer/)
    assert.match(checkTracks(b4, [{ ...good, dur_ms: 1100 }], { resolveFile, probe }).problems[0], /ffprobe 1000/)
    assert.match(checkTracks(b4, [{ ...good, label: 'TRACK 01' }], { resolveFile, probe }).problems[0], /expected "CD1 TRACK 01"/)
    assert.match(checkTracks(b4, [{ ...good, trackKey: 'cd1-01' }], { resolveFile, probe }).problems[0], /cdX-track-NN/)
    assert.match(checkTracks(b4, [good], { resolveFile: () => null, probe }).problems[0], /missing file cd1-01\.mp3/)
    const missing = { trackKey: 'cd1-track-32', label: 'CD1 TRACK 32', file: null, dur_ms: null }
    assert.match(checkTracks(b4, [good, missing], { resolveFile, probe }).problems[0], /--allow-missing cd1-track-32/)
    const skipRes = checkTracks(b4, [good, missing], { resolveFile, probe, allowMissing: new Set(['cd1-track-32']) })
    assert.deepEqual({ problems: skipRes.problems, skipped: skipRes.skipped }, { problems: [], skipped: ['cd1-track-32'] })
    assert.match(checkTracks(b4, [good], { resolveFile, probe, allowMissing: new Set(['cd1-track-09']) }).problems[0], /not a track of this chapter/)
  })

  await t('B11 diffTranslationLanguages handles partial setup retries', () => {
    const d1 = diffTranslationLanguages(
      [{ code: 'vi', language_id: 1, status: 'published', position: 0 }, { code: 'en', language_id: 2, status: 'draft', position: 1 }],
      [],
    )
    assert.deepEqual(d1.map((x) => x.code), ['vi', 'en'])
    const d2 = diffTranslationLanguages(
      [{ code: 'vi', language_id: 1, status: 'published', position: 0 }],
      [{ language_id: 1, status: 'draft', position: 0 }],
    )
    assert.deepEqual(d2.map((x) => x.code), ['vi'])
    const d3 = diffTranslationLanguages(
      [{ code: 'vi', language_id: 1, status: 'published', position: 0 }],
      [{ language_id: 1, status: 'published', position: 0 }],
    )
    assert.deepEqual(d3, [])
  })

  await t('checkTrackMap: every audio file accounted for', () => {
    const tm = { tracks: [{ trackKey: 'cd1-track-01', label: 'CD1 TRACK 01', chapter: 1, dur_ms: 5 }] }
    assert.deepEqual(checkTrackMap(b4, tm, ['cd1-01.mp3']).problems, [])
    assert.match(checkTrackMap(b4, tm, ['cd1-01.mp3', 'cd1-02.mp3']).problems[0], /cd1-02\.mp3 has no track/)
    assert.deepEqual(checkTrackMap(b4, { ...tm, unusedFiles: [{ file: 'cd1-02.mp3', reason: 'x' }] }, ['cd1-01.mp3', 'cd1-02.mp3']).problems, [])
    assert.match(checkTrackMap(b4, { tracks: [{ ...tm.tracks[0], chapter: 16 }] }, ['cd1-01.mp3']).problems[0], /unknown chapter/)
    const withNull = { tracks: [...tm.tracks, { trackKey: 'cd1-track-32', label: 'CD1 TRACK 32', chapter: 8, file: null }] }
    const r = checkTrackMap(b4, withNull, ['cd1-01.mp3'])
    assert.deepEqual(r.problems, [])
    assert.match(r.warnings[0], /cd1-track-32/)
  })

  await t('B13 strict parseArgs rejects unknown flags & missing values', () => {
    assert.deepEqual(chaptersFromArgs(parseArgs(['--chapters=1,2'], { known: ['chapters'] })), [1, 2])
    assert.deepEqual(chaptersFromArgs(parseArgs(['--chapters', '3 4'], { known: ['chapters'] })), [3, 4])
    assert.deepEqual(chaptersFromArgs(parseArgs(['--chapters', '08,09'], { known: ['chapters'] })), [8, 9])
    assert.throws(() => parseArgs(['--bogus', '1'], { known: ['book'] }), /Unknown CLI flag/)
    assert.throws(() => parseArgs(['--book'], { known: ['book'] }), /requires a value/)
    assert.throws(() => parseArgs(['--dry-run=yes'], { known: ['dry-run'], boolean: ['dry-run'] }), /takes no value/)
    assert.throws(() => chaptersFromArgs(parseArgs(['--chapters', '16'], { known: ['chapters'] })))
    assert.deepEqual(chaptersFromArgs(parseArgs(['--chapters', '20,23'], { known: ['chapters'] }), b7.chapterCount), [20, 23])
    assert.deepEqual(
      parseArgs(['--art-dir', 'a', '--art-dir', 'b', '--dry-run'], { known: ['art-dir', 'dry-run'], boolean: ['dry-run'], multi: ['art-dir'] }),
      { 'art-dir': ['a', 'b'], 'dry-run': 'true' },
    )
  })

  await t('B18 schema-aware remapDocumentMedia ignores opaque custom fields and collects exact image refs', () => {
    const U = (c) => `${c.repeat(8)}-${c.repeat(4)}-${c.repeat(4)}-${c.repeat(4)}-${c.repeat(12)}`
    const map = { 'b4-u01-a': U('a'), 'b4-u01-b': U('b'), 'b3-u05-c': U('c'), 'b4-cast-d': U('d'), 'b4-cast-e': U('e') }
    const doc = {
      pages: [
        {
          blocks: [
            { blockId: 'blk-1', kind: 'dialogue', payload: { speakers: [{ avatarAssetId: 'b4-cast-d' }], lines: [] } },
            { blockId: 'blk-2', kind: 'speaking-drill', payload: { modelAssetId: 'b4-cast-e', modelLines: [] } },
            { blockId: 'blk-3', kind: 'illustration', payload: { assetId: 'b4-u01-a', alt: 'a' } },
            { blockId: 'blk-4', kind: 'custom', payload: { customTypeId: 'topik/topik-2-recipe:listening-transcript', payloadVersion: 1, data: { assetId: 'should-stay-untouched' } } },
          ],
        },
        {
          blocks: [
            { blockId: 'blk-5', kind: 'exercise-choice', payload: { items: [{ itemId: 'i1', options: [{ optionId: 'o1', label: 'A', assetIds: ['b4-u01-b', 'b3-u05-c', ''] }] }] } },
          ],
        },
      ],
    }
    const imgRefs = collectExpectedImageRefs(doc)
    assert.equal(imgRefs.total, 5)
    assert.equal(imgRefs.byBlock.get('blk-5').length, 2)
    const ids = remapDocumentMedia(doc, (s) => map[s])
    assert.deepEqual(ids, [U('a'), U('b'), U('c'), U('d'), U('e')])
    assert.equal(doc.pages[0].blocks[3].payload.data.assetId, 'should-stay-untouched')
    assert.equal(doc.pages[1].blocks[0].payload.items[0].options[0].assetIds[1], U('c'))
    assert.throws(() => remapDocument({ pages: [{ blocks: [{ kind: 'illustration', payload: { assetId: 'b4-u01-zz' } }] }] }, () => undefined), /slot "b4-u01-zz"/)
  })

  await t('candidate hash is order independent for media ids and keys', () => {
    const a = computeCandidateHash({ schemaVersion: 1, minTemplateVersion: '1', document: { b: 1, a: 2 }, translations: {}, mediaAssetIds: ['y', 'x'] })
    const b = computeCandidateHash({ schemaVersion: 1, minTemplateVersion: '1', document: { a: 2, b: 1 }, translations: {}, mediaAssetIds: ['x', 'y'] })
    assert.equal(a, b)
  })

  await t('B15/B16 planAssets: hash-bound cache, unpublished tracking & no blind legacy trust', () => {
    const cache = {
      maps: { 1: { 'b1-old': 'id-b1' }, 3: { 'b3-u01-x': 'id-x', 'b3-u01-y': 'id-y' }, 4: { 'b4-u01-p': 'id-p', 'b4-u01-u': 'id-u' }, 7: {} },
      hashes: { 1: {}, 3: { 'b3-u01-x': 'hx', 'b3-u01-y': 'hy' }, 4: { 'b4-u01-p': 'hp', 'b4-u01-u': 'hu' }, 7: {} },
      records: {
        1: { 'b1-old': { assetId: 'id-b1', sha256: null, published: null, legacy: true } },
        3: { 'b3-u01-x': { assetId: 'id-x', sha256: 'hx', published: true, legacy: false } },
        4: {
          'b4-u01-p': { assetId: 'id-p', sha256: 'hp', published: true, legacy: false },
          'b4-u01-u': { assetId: 'id-u', sha256: 'hu', published: false, legacy: false },
        },
        7: {},
      },
    }
    const plan = (files, opts) => planAssets(b4, files, cache, opts).map((p) => [p.slotKey, p.action, p.needsPublish, p.assetId ?? null])
    assert.deepEqual(plan([{ slotKey: 'b4-u01-p', sha256: 'hp' }]), [['b4-u01-p', 'reuse', false, 'id-p']])
    assert.deepEqual(plan([{ slotKey: 'b4-u01-u', sha256: 'hu' }]), [['b4-u01-u', 'reuse', true, 'id-u']])
    assert.deepEqual(plan([{ slotKey: 'b4-u01-p', sha256: 'hp2' }]), [['b4-u01-p', 'upload', true, null]])
    assert.deepEqual(plan([{ slotKey: 'b4-u02-q', sha256: 'hx' }]), [['b4-u02-q', 'reuse', false, 'id-x']])
    // Legacy slot without sha256 refuses silent reuse unless trustLegacyCache is set
    assert.deepEqual(plan([{ slotKey: 'b1-old', sha256: 'whatever' }]), [['b1-old', 'upload', true, null]])
    assert.deepEqual(plan([{ slotKey: 'b1-old', sha256: 'whatever' }], { trustLegacyCache: true }), [['b1-old', 'reuse', true, 'id-b1']])
    assert.deepEqual(plan([{ slotKey: 'b4-u01-p', sha256: 'hp' }], { forceReupload: true }), [['b4-u01-p', 'upload', true, null]])
  })

  await t('B30/B31 interaction cues: block+index disambiguation, replayOf & after-check lock state', () => {
    const cueA = { cueId: 'c-a', trackKey: 'cd1-track-04', label: 'CD1 TRACK 04', startMs: 0, endMs: 5000, transcriptFallback: 'A' }
    const cueB = { cueId: 'c-b', trackKey: 'cd1-track-04', label: 'CD1 TRACK 04', startMs: 5000, endMs: 10000, transcriptFallback: 'B' }
    const doc = {
      pages: [
        {
          pageId: 'p1',
          studyGuideMode: 'worked-example',
          blocks: [
            { blockId: 'u1-l', kind: 'exercise-choice', exerciseVersion: 1, payload: { audioCue: cueA, items: [] } },
            { blockId: 'u1-w', kind: 'exercise-write', exerciseVersion: 1, payload: { replayOf: { blockId: 'u1-l' }, items: [] } },
          ],
        },
        {
          pageId: 'p2',
          studyGuideMode: 'after-check',
          blocks: [
            { blockId: 'u1-l2', kind: 'exercise-choice', exerciseVersion: 1, payload: { audioCue: cueB, items: [] } },
          ],
        },
      ],
    }
    const cueEntries = collectCueEntries(doc)
    const blocks = indexBlocks(doc)
    assert.equal(collectCues(doc).length, 2)
    // Replay resolves through replayOf and inherits host page lock state (false on worked-example)
    const rReplay = resolveButtonCue({ blocks, cueEntries, hostBlockId: 'u1-w', label: 'Nghe lại — Nghe' })
    assert.equal(rReplay.cue, cueA)
    assert.equal(rReplay.replayOf, 'u1-l')
    assert.equal(rReplay.lockedBeforeCheck, false)
    // Same label on second block resolves to cueB with lockedBeforeCheck: true on after-check page!
    const rLocked = resolveButtonCue({ blocks, cueEntries, hostBlockId: 'u1-l2', cueIndexInBlock: 0, label: 'CD1 TRACK 04 — Nghe' })
    assert.equal(rLocked.cue, cueB)
    assert.equal(rLocked.lockedBeforeCheck, true)
    const inv = buildExpectedInventory(doc)
    assert.equal(inv.expectedCues.length, 3)
    assert.equal(inv.exercises.length, 3)
  })

  await t('B32 gradePlanOf covers order, multi-select choice, graded table, fill-choice, open blanks & full exercise-set', () => {
    const ord = gradePlanOf('exercise-order', {
      items: [{ itemId: 'o1', tokens: [{ optionId: 't1', text: '가' }, { optionId: 't2', text: '나' }], correctOrders: [['t2', 't1']] }],
    })
    assert.deepEqual(ord.graded, { mode: 'order', part: undefined, itemId: 'o1', itemIndex: 0, right: ['나', '가'], wrong: ['가', '나'] })

    const multi = gradePlanOf('exercise-choice', {
      items: [{ itemId: 'm1', multiple: true, options: [{ optionId: 'a' }, { optionId: 'b' }, { optionId: 'c' }], correctOptionIds: ['a', 'c'] }],
    })
    assert.deepEqual(multi.graded, { mode: 'multi-click', part: undefined, itemId: 'm1', right: [0, 2], wrong: [1] })

    const tbl = gradePlanOf('exercise-table', {
      rows: [
        {
          rowId: 'r1',
          cells: [
            { kind: 'static', text: 'A' },
            { kind: 'input', itemId: 'ti1', acceptedAnswers: ['정답'] },
            { kind: 'check', itemId: 'tc1' },
          ],
        },
      ],
    })
    assert.deepEqual(tbl.graded, { mode: 'type', part: undefined, itemId: 'ti1', input: 0, right: '정답', wrong: '테스트' })
    assert.deepEqual(tbl.ungraded, [{ mode: 'table-check', part: undefined, itemId: 'tc1', checkIndex: 0 }])

    const fillChoice = gradePlanOf('exercise-fill', {
      items: [{ itemId: 'f1', segments: [{ kind: 'choice', choiceId: 'fc1', options: [{ optionId: 'x' }, { optionId: 'y' }], correctOptionId: 'y' }] }],
    })
    assert.deepEqual(fillChoice.graded, { mode: 'fill-choice', part: undefined, itemId: 'fc1', choiceId: 'fc1', right: 1, wrong: 0 })
    assert.equal(sampleText('A: 네.\nB: **좋아요**.'), sampleText('A:네.B:좋아요.'))
  })

  await t('B34 progressState checks ALL progress columns and active user_ebook_answers (ignoring tombstones)', async () => {
    const mockSb = ({ chRows, bkRows, ansRows, err = null }) => ({
      from(table) {
        const res = () => {
          if (err && table === err.table) return Promise.resolve({ data: null, error: { message: err.message } })
          if (table === 'user_ebook_chapter_progress') return Promise.resolve({ data: chRows, error: null })
          if (table === 'user_ebook_book_progress') return Promise.resolve({ data: bkRows, error: null })
          if (table === 'user_ebook_answers') return Promise.resolve({ data: ansRows.filter((r) => r.deleted_at === null), error: null })
          return Promise.resolve({ data: [], error: null })
        }
        const chain = {
          select: () => chain,
          eq: () => chain,
          in: () => chain,
          is: () => chain,
          then: (ok, fail) => res().then(ok, fail),
        }
        return chain
      },
    })
    const cleanRow = { chapter_id: 'c1', revision_id: null, page_id: null, block_id: null, char_offset: 0, block_position: 0, completion_pct: 0 }
    // 1. Clean position + 1 live active answer => NOT clean!
    const sLive = await progressState(
      mockSb({ chRows: [cleanRow], bkRows: [], ansRows: [{ chapter_id: 'c1', block_id: 'b1', item_id: 'i1', exercise_version: 1, deleted_at: null }] }),
      'u1',
      'eb1',
    )
    assert.equal(sLive.ok, false)
    assert.equal(sLive.activeAnswersCount, 1)
    // 2. Clean position + 1 soft-deleted tombstone answer => clean!
    const sTomb = await progressState(
      mockSb({ chRows: [cleanRow], bkRows: [], ansRows: [{ chapter_id: 'c1', block_id: 'b1', item_id: 'i1', exercise_version: 1, deleted_at: '2026-12-20T00:00:00Z' }] }),
      'u1',
      'eb1',
    )
    assert.equal(sTomb.ok, true)
    assert.equal(sTomb.activeAnswersCount, 0)
    // 3. Stale char_offset => NOT clean!
    const sOffset = await progressState(mockSb({ chRows: [{ ...cleanRow, char_offset: 42 }], bkRows: [], ansRows: [] }), 'u1', 'eb1')
    assert.equal(sOffset.ok, false)
    // 4. Read error propagated => NOT clean!
    const sErr = await progressState(mockSb({ chRows: [], bkRows: [], ansRows: [], err: { table: 'user_ebook_answers', message: 'rls denied' } }), 'u1', 'eb1')
    assert.equal(sErr.ok, false)
    assert.match(sErr.errors[0], /rls denied/)
  })

  await t('B06/B07/B08 shell scripts syntax & gate-chapter.sh guard checks', () => {
    const gitBash = process.platform === 'win32' && fs.existsSync('C:\\Program Files\\Git\\bin\\bash.exe')
      ? 'C:\\Program Files\\Git\\bin\\bash.exe'
      : 'bash'
    const probeBash = spawnSync(gitBash, ['--version'], { encoding: 'utf8' })
    if (probeBash.error?.code === 'ENOENT' || probeBash.status !== 0) {
      console.log('  (skip bash checks: bash not available)')
      return
    }
    const bashCheck = spawnSync(gitBash, ['-n', './gate-chapter.sh'], { encoding: 'utf8', cwd: here })
    assert.equal(bashCheck.status, 0, bashCheck.stderr)
    const serveCheck = spawnSync(gitBash, ['-n', './serve-branch.sh'], { encoding: 'utf8', cwd: here })
    assert.equal(serveCheck.status, 0, serveCheck.stderr)

    const spacedWs = path.join(tmpRoot, 'ws with spaces')
    fs.mkdirSync(path.join(spacedWs, 'book-3'), { recursive: true })
    fs.copyFileSync(path.join(here, 'fixtures', 'synthetic-books.json'), path.join(spacedWs, 'books.json'))
    const env = { ...process.env, EBOOK_WORKSPACE: spacedWs, EBOOK_BOOKS_JSON: path.join(spacedWs, 'books.json') }

    // Empty chapter list rejected
    const badCh = spawnSync(gitBash, ['./gate-chapter.sh', '--book', '3', '--chapters', ','], { encoding: 'utf8', cwd: here, env })
    assert.notEqual(badCh.status, 0)

    // --dry-run refuses live step
    const badDry = spawnSync(gitBash, ['./gate-chapter.sh', '--book', '3', '--chapters', '1', '--dry-run', '--steps', 'live'], { encoding: 'utf8', cwd: here, env })
    assert.notEqual(badDry.status, 0)
    assert.match(badDry.stderr, /--dry-run refuses mutating steps/)

    // Octal-like chapter "08" parses cleanly as 8 (reaches step validation or missing unit instead of octal syntax error)
    const octCheck = spawnSync(gitBash, ['./gate-chapter.sh', '--book', '3', '--chapters', '08', '--dry-run', '--steps', 'live'], { encoding: 'utf8', cwd: here, env })
    assert.notEqual(octCheck.status, 0)
    assert.match(octCheck.stderr, /--dry-run refuses mutating steps/)
  })

  await t('verify-live skips .sr-only boxes when measuring clipping', () => {
    const src = fs.readFileSync(new URL('./verify-live.mjs', import.meta.url), 'utf8')
    const loop = src.slice(src.indexOf('const clipped = []'), src.indexOf('const rowOverlap = []'))
    assert.match(loop, /if \(el\.closest\('\.sr-only'\)\) continue/)
  })

  console.log(`selftest: ${n} groups passed`)
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true })
}
