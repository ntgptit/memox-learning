// Offline self-test of tools/ebook-pipeline helpers (no DB, no network, no copyrighted books.json).
// Usage: node tools/ebook-pipeline/selftest.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
if (!process.env.EBOOK_BOOKS_JSON) {
  process.env.EBOOK_BOOKS_JSON = path.join(here, 'fixtures', 'synthetic-books.json')
}

const { PendingValueError, DEFAULT_REPO, chapterPageRange, chaptersFromArgs, getBook, need, parseArgs, resolveRepo, scanFile, trackFileName, unitSpec } = await import('./books.mjs')
const { computeCandidateHash, planAssets, remapDocument } = await import('./deploy-chapter.mjs')
const { checkTracks } = await import('./upload-and-attach-audio.mjs')
const { checkTrackMap } = await import('./setup-book.mjs')
const { collectCues, gradePlanOf, indexBlocks, resolveButtonCue, sampleText } = await import('./interaction-cues.mjs')

let n = 0
const t = (name, fn) => {
  fn()
  n++
  console.log(`ok ${name}`)
}

const b3 = getBook(3)
const b4 = getBook(4)
const b7 = getBook(7)

t('resolveRepo defaults to memox-learning repo root', () => {
  assert.ok(fs.existsSync(path.join(DEFAULT_REPO, 'packages', 'ebook-templates', 'src', 'core', 'schema', 'index.ts')))
  assert.equal(resolveRepo(), process.env.EBOOK_REPO ? path.resolve(process.env.EBOOK_REPO) : DEFAULT_REPO)
})

t('book 3 synthetic values', () => {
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

t('book 4 pending values stop with PendingValueError', () => {
  assert.equal(b4.slug, 'korean-general-book-4')
  assert.equal(b4.slotPrefix, 'b4-')
  assert.ok(scanFile(b4, 24).endsWith('p025.jpg'))
  assert.throws(() => unitSpec(b4, 'unit-01'), PendingValueError)
  assert.throws(() => need(b4, 'chapterTitles'), /missing "chapterTitles"/)
  assert.throws(() => need(b4, 'reservedOwners'), PendingValueError)
  assert.throws(() => getBook(1), /must be one of/)
  assert.throws(() => getBook(99))
})

t('book 7 exam-prep config: explicit chapterRanges, 23 chapters, custom slotGrammar', () => {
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

t('two-CD unit spec', () => {
  const fake = { ...b4, units: { 'unit-08': { accent: 'primary', tracks: [{ cd: 1, from: 33, to: 35 }, { cd: 2, from: 1, to: 1 }] } } }
  assert.deepEqual(unitSpec(fake, 'unit-08').trackKeys, ['cd1-track-33', 'cd1-track-34', 'cd1-track-35', 'cd2-track-01'])
  assert.equal(unitSpec(fake, 'unit-08').startPage, 143)
})

t('audio file names', () => {
  assert.equal(trackFileName(b3, { trackKey: 'cd1-track-01', file: '001.mp3' }), '001.mp3')
  assert.equal(trackFileName(b4, { trackKey: 'cd2-track-07' }), 'cd2-07.mp3')
  assert.equal(trackFileName(b4, { trackKey: 'cd2-track-07', file: 'cd2-07.mp3' }), 'cd2-07.mp3')
  assert.throws(() => trackFileName(b4, { trackKey: 'cd2-track-07', file: 'cd1-07.mp3' }), /expected "cd2-07.mp3"/)
  assert.throws(() => trackFileName(b4, { trackKey: 'track-07' }), /cdX-track-NN/)
  assert.throws(() => trackFileName(b4, { trackKey: 'cd1-track-32', file: null }), /"file": null/)
})

t('checkTracks: dur_ms, label, file, allow-missing', () => {
  const exists = () => true
  const probe = () => 1000
  const good = { trackKey: 'cd1-track-01', label: 'CD1 TRACK 01', dur_ms: 1020 }
  assert.deepEqual(checkTracks(b4, [good], { exists, probe }), { problems: [], skipped: [] })
  assert.match(checkTracks(b4, [{ ...good, dur_ms: 1000.5 }], { exists, probe }).problems[0], /not a positive integer/)
  assert.match(checkTracks(b4, [{ ...good, dur_ms: 0 }], { exists, probe }).problems[0], /not a positive integer/)
  assert.match(checkTracks(b4, [{ ...good, dur_ms: 1100 }], { exists, probe }).problems[0], /ffprobe 1000/)
  assert.match(checkTracks(b4, [{ ...good, label: 'TRACK 01' }], { exists, probe }).problems[0], /expected "CD1 TRACK 01"/)
  assert.match(checkTracks(b4, [{ ...good, trackKey: 'cd1-01' }], { exists, probe }).problems[0], /cdX-track-NN/)
  assert.match(checkTracks(b4, [good], { exists: () => false, probe }).problems[0], /missing file cd1-01\.mp3/)
  const missing = { trackKey: 'cd1-track-32', label: 'CD1 TRACK 32', file: null, dur_ms: null }
  assert.match(checkTracks(b4, [good, missing], { exists, probe }).problems[0], /--allow-missing cd1-track-32/)
  assert.deepEqual(checkTracks(b4, [good, missing], { exists, probe, allowMissing: new Set(['cd1-track-32']) }), { problems: [], skipped: ['cd1-track-32'] })
  assert.match(checkTracks(b4, [good], { exists, probe, allowMissing: new Set(['cd1-track-09']) }).problems[0], /not a track of this chapter/)
})

t('checkTrackMap: every audio file accounted for', () => {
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

t('parseArgs and chapters (including >15 chapters when book.chapterCount allows)', () => {
  assert.deepEqual(chaptersFromArgs(parseArgs(['--chapters=1,2'])), [1, 2])
  assert.deepEqual(chaptersFromArgs(parseArgs(['--chapters', '3 4'])), [3, 4])
  assert.deepEqual(chaptersFromArgs(parseArgs(['--chapters', '5'])), [5])
  assert.deepEqual(chaptersFromArgs(parseArgs([])), [])
  assert.throws(() => chaptersFromArgs(parseArgs(['--chapters', '16'])))
  assert.deepEqual(chaptersFromArgs(parseArgs(['--chapters', '20,23']), b7.chapterCount), [20, 23])
  assert.deepEqual(parseArgs(['--art-dir', 'a', '--art-dir', 'b', '--dry-run'], { multi: ['art-dir'] }), { 'art-dir': ['a', 'b'], 'dry-run': 'true' })
})

t('remapDocument gathers every media key the server guard reads', () => {
  const U = (c) => `${c.repeat(8)}-${c.repeat(4)}-${c.repeat(4)}-${c.repeat(4)}-${c.repeat(12)}`
  const map = { 'b4-u01-a': U('a'), 'b4-u01-b': U('b'), 'b3-u05-c': U('c'), 'b4-cast-d': U('d'), 'b4-cast-e': U('e') }
  const doc = {
    pages: [
      { blocks: [{ payload: { assetId: 'b4-u01-a', speakers: [{ avatarAssetId: 'b4-cast-d' }], modelAssetId: 'b4-cast-e' } }] },
      { blocks: [{ payload: { items: [{ options: [{ assetIds: ['b4-u01-b', 'b3-u05-c', ''] }] }] } }] },
    ],
  }
  const ids = remapDocument(doc, (s) => map[s])
  assert.deepEqual(ids, [U('a'), U('b'), U('c'), U('d'), U('e')])
  assert.equal(doc.pages[1].blocks[0].payload.items[0].options[0].assetIds[1], U('c'))
  assert.equal(doc.pages[1].blocks[0].payload.items[0].options[0].assetIds[2], '')
  assert.throws(() => remapDocument({ assetId: 'b4-u01-zz' }, () => undefined), /slot "b4-u01-zz"/)
})

t('candidate hash is order independent for media ids and keys', () => {
  const a = computeCandidateHash({ schemaVersion: 1, minTemplateVersion: '1', document: { b: 1, a: 2 }, translations: {}, mediaAssetIds: ['y', 'x'] })
  const b = computeCandidateHash({ schemaVersion: 1, minTemplateVersion: '1', document: { a: 2, b: 1 }, translations: {}, mediaAssetIds: ['x', 'y'] })
  assert.equal(a, b)
})

t('planAssets: content-hash cache across books', () => {
  const cache = {
    maps: { 1: { 'b1-old': 'id-b1' }, 3: { 'b3-u01-x': 'id-x', 'b3-u01-y': 'id-y' }, 4: { 'b4-u01-p': 'id-p' }, 7: {} },
    hashes: { 1: {}, 3: { 'b3-u01-x': 'hx', 'b3-u01-y': 'hy' }, 4: { 'b4-u01-p': 'hp' }, 7: {} },
  }
  const plan = (files, opts) => planAssets(b4, files, cache, opts).map((p) => [p.slotKey, p.action, p.reason, p.assetId ?? null])
  assert.deepEqual(plan([{ slotKey: 'b4-u01-p', sha256: 'hp' }]), [['b4-u01-p', 'reuse', 'slot-hash-match', 'id-p']])
  assert.deepEqual(plan([{ slotKey: 'b4-u01-p', sha256: 'hp2' }]), [['b4-u01-p', 'upload', 'content-changed', null]])
  assert.deepEqual(plan([{ slotKey: 'b4-u02-q', sha256: 'hx' }]), [['b4-u02-q', 'reuse', 'same-content-as b3-u01-x (book 3)', 'id-x']])
  assert.deepEqual(plan([{ slotKey: 'b4-u02-q', sha256: 'new' }]), [['b4-u02-q', 'upload', 'new-slot', null]])
  assert.deepEqual(plan([{ slotKey: 'b1-old', sha256: 'whatever' }]), [['b1-old', 'reuse', 'legacy-slot book 1 (no hash recorded)', 'id-b1']])
  assert.deepEqual(plan([{ slotKey: 'b3-u01-x', sha256: 'hx-regenerated' }]), [['b3-u01-x', 'upload', 'content-changed', null]])
  assert.deepEqual(plan([{ slotKey: 'b4-u01-p', sha256: 'hp' }], { forceReupload: true }), [['b4-u01-p', 'upload', 'force-reupload', null]])
})

t('interaction cues: replay buttons resolve through replayOf, not UI label', () => {
  const cueA = { cueId: 'c-a', trackKey: 'cd1-track-04', label: 'CD1 TRACK 04', transcriptFallback: 'A' }
  const doc = {
    pages: [
      {
        blocks: [
          { blockId: 'u1-l', kind: 'exercise-choice', payload: { audioCue: cueA, items: [] } },
          { blockId: 'u1-w', kind: 'exercise-write', payload: { replayOf: { blockId: 'u1-l' }, items: [] } },
          { blockId: 'u1-w2', kind: 'exercise-write', payload: { replayOf: { blockId: 'u1-none' }, items: [] } },
        ],
      },
    ],
  }
  const cues = collectCues(doc)
  const blocks = indexBlocks(doc)
  assert.equal(cues.length, 1)
  assert.deepEqual(resolveButtonCue({ blocks, cues, hostBlockId: 'u1-w', label: 'Nghe lại — Nghe' }), { cue: cueA, replayOf: 'u1-l' })
  assert.deepEqual(resolveButtonCue({ blocks, cues, hostBlockId: 'u1-w2', label: 'CD1 TRACK 04 — Nghe' }), { cue: null, replayOf: 'u1-none' })
  assert.deepEqual(resolveButtonCue({ blocks, cues, hostBlockId: 'u1-l', label: 'CD1 TRACK 04 — Đang phát' }), { cue: cueA, replayOf: undefined })
})

t('grade plan: open blanks (S3), ungraded choices (S2), and exercise-set parts', () => {
  const open = (id, sample) => ({ kind: 'blank', blankId: id, open: true, sampleAnswer: sample })
  const graded = (id, ans) => ({ kind: 'blank', blankId: id, acceptedAnswers: [ans] })
  const text = (v) => ({ kind: 'text', text: v })
  const openOnly = { items: [{ itemId: 'i1', segments: [text('A '), open('b1', '샘플 1')] }] }
  assert.deepEqual(gradePlanOf('exercise-fill', openOnly), { graded: null, open: [{ part: undefined, input: 0, blankId: 'b1', sampleAnswer: '샘플 1' }], ungraded: [] })
  const mixed = { items: [{ itemId: 'i1', segments: [open('b1', '샘플'), text(' / '), graded('b2', '정답')] }] }
  assert.deepEqual(gradePlanOf('exercise-fill', mixed).graded, { mode: 'type', part: undefined, input: 1, right: '정답', wrong: '테스트' })
  assert.equal(sampleText('A: 네.\nB: **좋아요**.'), sampleText('A:네.B:좋아요.'))

  const opt = (id) => ({ optionId: id, text: id })
  const ungradedOnly = { items: [{ itemId: 'q1', ungraded: true, options: [opt('a'), opt('b')] }] }
  const set = {
    parts: [
      { partId: 'p1', kind: 'exercise-choice', payload: ungradedOnly },
      { partId: 'p3', kind: 'exercise-fill', payload: { items: [{ itemId: 'f1', segments: [{ kind: 'blank', blankId: 'fb', open: true, sampleAnswer: 's' }] }] } },
      { partId: 'p4', kind: 'exercise-choice', payload: { items: [{ itemId: 'q9', correctOptionIds: ['x'], options: [opt('x'), opt('y')] }] } },
    ],
  }
  const sp = gradePlanOf('exercise-set', set)
  assert.deepEqual(sp.graded, { mode: 'click', part: 'p4', right: 0, wrong: 1 })
  assert.deepEqual(sp.ungraded, [{ part: 'p1', itemId: 'q1', click: 0 }])
  assert.deepEqual(sp.open, [{ part: 'p3', input: 0, blankId: 'fb', sampleAnswer: 's' }])
})

t('verify-live skips .sr-only boxes when measuring clipping', () => {
  const src = fs.readFileSync(new URL('./verify-live.mjs', import.meta.url), 'utf8')
  const loop = src.slice(src.indexOf('const clipped = []'), src.indexOf('const rowOverlap = []'))
  assert.match(loop, /if \(el\.closest\('\.sr-only'\)\) continue/)
})

console.log(`selftest: ${n} groups passed`)
