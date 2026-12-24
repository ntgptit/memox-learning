// Offline self-test of tools/ebook-pipeline helpers (no DB, no network, no copyrighted books.json).
// Always isolates itself in a temp external workspace (outside git, EB8) regardless of inherited shell env.
// Covers all Round 1 & Round 2 boundary regressions (B01-B42, R1-R7).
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
    bookTranslationLanguages,
    chapterPageRange,
    chaptersFromArgs,
    expectedTrackLabel,
    extractPrintedPageNumber,
    extractSupabaseProjectRef,
    formatTrackKey,
    formatTrackRange,
    getBook,
    need,
    parseArgs,
    parseStrictPositiveInt,
    resolveBackendProfile,
    resolveRepo,
    resolveSafeAudioPath,
    scanFile,
    trackFileName,
    unitSpec,
    verifyAudioTrackParity,
  } = await import('./books.mjs')
  const { assertTrustedBase, redactText, sanitizeUrlForLog } = await import('./browser.mjs')
  const { loadKitSchema, remapDocumentMedia, collectExpectedImageRefs, collectLostKeys, validateStrictDocument } = await import('./strict-schema-guard.mjs')
  const { extractLayoutChecks } = await import('./check-layout-fields.mjs')
  const { extractPrintLayout } = await import('./print-layout-checks.mjs')
  const { extractPrintPages } = await import('./print-page-checks.mjs')
  const { computeCandidateHash, planAssets, remapDocument, resolveReferencedCacheOnlySlots, validateAudioManifestRows } = await import('./deploy-chapter.mjs')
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
  const kitSchema = await loadKitSchema(DEFAULT_REPO)

  await t('resolveRepo defaults to memox-learning repo root', () => {
    assert.ok(fs.existsSync(path.join(DEFAULT_REPO, 'packages', 'ebook-templates', 'src', 'core', 'schema', 'index.ts')))
    assert.equal(resolveRepo(), process.env.EBOOK_REPO ? path.resolve(process.env.EBOOK_REPO) : DEFAULT_REPO)
  })

  await t('UI-9 KGIU supported-appearances guard rejects unknown appearance on KGIU and ignores non-KGIU', () => {
    const baseFillBlock = (appearance) => ({
      blockId: 'f1',
      kind: 'exercise-fill',
      exerciseVersion: 1,
      appearance,
      fallbackText: 'fill',
      payload: {
        items: [{ itemId: 'i1', segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['네'] }] }],
      },
    })
    const makeSampleDoc = (templateKey, appearance) => ({
      schemaVersion: 1,
      templateKey,
      pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'exercise', blocks: [baseFillBlock(appearance)] }],
    })
    const okRes = validateStrictDocument(makeSampleDoc('korean-grammar-in-use/advanced', 'item-source'), kitSchema)
    assert.equal(okRes.ok, true, `expected valid KGIU appearance to pass: ${okRes.errors.join('; ')}`)
    const badRes = validateStrictDocument(makeSampleDoc('korean-grammar-in-use/advanced', 'unknown-kgiu-look'), kitSchema)
    assert.equal(badRes.ok, false)
    assert.ok(badRes.errors.some((e) => e.includes('UNSUPPORTED_KGIU_APPEARANCE')), `got: ${badRes.errors.join('; ')}`)
    const otherRes = validateStrictDocument(makeSampleDoc('korean-general/book-1', 'custom-other-look'), kitSchema)
    assert.equal(otherRes.ok, true, `non-KGIU should not be restricted by KGIU appearance list: ${otherRes.errors.join('; ')}`)
  })

  await t('strict-schema-guard rejects documents whose keys the schema would strip', () => {
    const makeDoc = (mutate) => {
      const doc = {
        schemaVersion: 1,
        templateKey: 'korean-general/book-1',
        pages: [
          {
            pageId: 'p1',
            pageOrder: 1,
            pageLabel: '1',
            pageKind: 'exercise',
            blocks: ['e1', 'e2'].map((blockId) => ({
              blockId,
              kind: 'example-box',
              fallbackText: '예문',
              payload: { lines: [{ lineId: `${blockId}-l1`, text: '하나' }, { lineId: `${blockId}-l2`, text: '둘' }] },
            })),
          },
        ],
      }
      mutate?.(doc)
      return doc
    }
    const clean = validateStrictDocument(makeDoc(), kitSchema)
    assert.equal(clean.ok, true, clean.errors.join('; '))

    const lossy = validateStrictDocument(
      makeDoc((doc) => {
        doc.futurePageRule = 'x'
        doc.pages[0].blocks[0].payload.futureLayout = 2
        for (const b of doc.pages[0].blocks) for (const l of b.payload.lines) l.futureMark = false
      }),
      kitSchema,
    )
    assert.equal(lossy.ok, false)
    assert.ok(lossy.data, 'parsed data stays available to callers that report further errors')
    const lost = lossy.errors.filter((e) => e.startsWith('LOST_KEY'))
    assert.equal(lost.length, 3, lost.join('\n'))
    assert.ok(lost.some((e) => e.includes('futurePageRule') && e.includes('×1')))
    assert.ok(lost.some((e) => e.includes('example-box') && e.includes('futureLayout') && e.includes('e1')))
    assert.ok(lost.some((e) => e.includes('example-box') && e.includes('payload.lines[].futureMark') && e.includes('×4')))
  })

  await t('check-layout-fields without a workspace says how to name one', () => {
    const run = spawnSync(process.execPath, [path.join(here, 'check-layout-fields.mjs')], { encoding: 'utf8', env: { ...process.env, EBOOK_WORKSPACE: '', EBOOK_BOOKS_JSON: '' } })
    assert.equal(run.status, 1)
    assert.match(run.stderr, /No workspace\. Pass --workspace <dir> or set EBOOK_WORKSPACE/)
  })

  await t('no pipeline script names a folder of one machine', () => {
    const own = /\b[A-Z]:[\\/]+(?!Program Files)\w|\/(?:Users|home)\/\w/
    const files = fs.readdirSync(here).filter((f) => /\.(mjs|ts|sh|py)$/.test(f))
    const hits = files.flatMap((f) => fs.readFileSync(path.join(here, f), 'utf8').split('\n').flatMap((l, i) => (own.test(l) ? [`${f}:${i + 1}`] : [])))
    assert.deepEqual(hits, [])
    assert.ok(own.test(['D:', 'Work', 'ws'].join('/')))
  })

  await t('check-layout-fields measures every exercise-fill and match bank it can be wrong about', () => {
    const blank = (extra) => ({ kind: 'blank', blankId: 'b', acceptedAnswers: ['x'], ...extra })
    const block = (blockId, kind, payload, appearance) => ({ blockId, kind, appearance, payload })
    const checks = extractLayoutChecks({
      pages: [
        {
          blocks: [
            block('plain', 'exercise-fill', { items: [{ itemId: 'a', segments: [blank()] }, { itemId: 'b', segments: [blank()] }] }),
            block('sample', 'exercise-fill', { items: [{ itemId: 'a', segments: [blank({ given: true })] }] }),
            block('inline', 'exercise-fill', { promptPlacement: 'inline', items: [{ itemId: 'a', prompt: '가다', segments: [blank({ labelPlacement: 'target' })] }] }),
            block('match', 'exercise-match', { wordBank: ['가', '나'], leftItems: [], rightOptions: [{ optionId: 'o1', labelHidden: true }, { optionId: 'o2' }] }),
            block('match-plain', 'exercise-match', { leftItems: [], rightOptions: [{ optionId: 'o1' }] }),
          ],
        },
      ],
    })
    const by = Object.fromEntries(checks.map((c) => [c.id, c]))
    assert.equal(by.plain.questionCount, 2)
    assert.equal(by.plain.columns, null)
    assert.equal(by.sample.questionCount, 0)
    assert.equal(by.inline.inlinePromptCount, 1)
    assert.equal(by.inline.targetLabelCount, 1)
    assert.deepEqual([by.match.words, by.match.hiddenRight], [2, ['o1']])
    assert.equal(by['match-plain'], undefined)
  })

  await t('print-layout-checks measures every declared K57–K69 field and nothing else', () => {
    const block = (blockId, kind, payload, appearance) => ({ blockId, kind, appearance, payload })
    const blank = (extra) => ({ kind: 'blank', blankId: 'b', acceptedAnswers: ['x'], ...extra })
    const item = (extra) => ({ itemId: 'i', assetId: 'p', ...extra })
    const declared = [
      block('k57', 'cue-table', { rows: [{ cells: ['산', { text: '', lines: [{ speaker: '가', text: '강' }] }] }] }),
      block('k58', 'exercise-fill', { items: [item({ lines: [{ lineId: 'l', bubble: 'thought', segments: [blank()] }] })] }),
      block('k58d', 'dialogue', { lines: [{ lineId: 'l', bubble: 'speech', text: '산' }, { lineId: 'm', text: '강' }] }),
      block('k59', 'exercise-match', { columnHeads: ['가', '나'], leftItems: [], rightOptions: [] }),
      block('k60', 'exercise-fill', { groups: [{ groupId: 'g', numberHidden: true, assetId: 'p', items: [] }, { groupId: 'h', items: [] }] }, 'picture-left'),
      block('k61', 'exercise-fill', { items: [item({ segments: [blank({ size: 'rest' }), blank({ size: 'rest', given: true })] })] }),
      block('k63', 'exercise-fill', { mediaPlacement: 'above', items: [item({}), { itemId: 'j' }] }),
      block('k64', 'illustration-gallery', { items: [item({})] }, 'timeline'),
      block('k66', 'reading-passage', { columns: 3, paragraphs: [{}, {}] }),
      block('k67', 'labeled-diagram', { labelStyle: 'plain', hotspots: [{}] }),
      block('k68', 'section-heading', { title: '**산**', badge: '1' }, 'word-box'),
      block('k69', 'example-box', { frameStyle: 'dotted', lines: [] }),
    ]
    const plain = [
      block('a', 'cue-table', { rows: [{ cells: [{ text: '', lines: [{ text: '강' }] }] }] }),
      block('b', 'exercise-fill', { items: [item({ segments: [blank({ size: 'l' })] })] }, 'columns-2'),
      block('c', 'section-heading', { title: '산' }, 'band'),
      block('d', 'labeled-diagram', { hotspots: [{}] }),
    ]
    const list = extractPrintLayout({ pages: [{ blocks: [...declared, ...plain] }] })
    const rules = ['cell-speaker', 'bubble', 'bubble', 'column-heads', 'group', 'rest-blank', 'media-above', 'timeline', 'passage-columns', 'plain-label', 'heading', 'frame-style']
    assert.deepEqual(list.map((x) => [x.id, x.rule]), declared.map((b, idx) => [b.blockId, rules[idx]]))
    const by = Object.fromEntries(list.map((x) => [x.id, x]))
    assert.deepEqual([by.k60.beside, by.k61.rest, by.k63.pictures, by.k68.marked], [true, 1, 1, true])
  })

  await t('print-page-checks measures every declared K70–K74 field and nothing else', () => {
    const block = (blockId, kind, payload, appearance) => ({ blockId, kind, appearance, payload })
    const declared = [
      block('k70', 'labeled-diagram', { labelTranslation: 'below', hotspots: [] }, 'overlay'),
      block('k71', 'example-box', { mediaWidthPercent: 40, lines: [] }),
      block('k72', 'illustration', { besideNext: 'right', widthPercent: 35 }),
      block('k73', 'exercise-fill', { items: [{ prompt: '산' }, { kind: 'context' }] }, 'item-news'),
      block('k73h', 'exercise-fill', { wordBank: ['산', '강'], items: [] }, 'headlines'),
      block('k74', 'labeled-diagram', { hotspots: [] }, 'overlay-flow-arrow'),
      block('flow', 'exercise-fill', { materialBlockIds: ['pic'], items: [{ segments: [] }] }, 'picture-left'),
      block('s', 'cue-table', { rows: [] }, 'sentence'),
    ]
    const plain = [
      block('pic', 'illustration', { widthPercent: 45 }),
      block('talk', 'exercise-fill', { items: [{ lines: [] }] }, 'picture-left'),
      block('dia', 'labeled-diagram', { hotspots: [] }, 'overlay'),
    ]
    const list = extractPrintPages({ pages: [{ blocks: [...declared, ...plain] }] })
    const rules = ['label-translation', 'picture-column', 'beside-next', 'item-news', 'headlines', 'flow-arrow', 'picture-flow', 'sentence']
    assert.deepEqual(list.map((x) => [x.id, x.rule]), declared.map((b, idx) => [b.blockId, rules[idx]]))
    const by = Object.fromEntries(list.map((x) => [x.id, x]))
    assert.deepEqual([by.k71.width, by.k72.side, by.k72.width, by.k72.next, by.k73.count, by.k73h.words, by.flow.width], [40, 'right', 35, 'k73', 1, 2, 45])
  })

  await t('DOM hooks queried by the measuring tools exist in the kit or the app', () => {
    const roots = [path.join(DEFAULT_REPO, 'packages', 'ebook-templates', 'src'), path.join(DEFAULT_REPO, 'apps', 'web', 'src')]
    const sources = roots.flatMap((root) =>
      fs
        .readdirSync(root, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && /\.(tsx?|css)$/.test(e.name))
        .map((e) => fs.readFileSync(path.join(e.parentPath, e.name), 'utf8')),
    )
    const all = sources.join('\n')
    const camel = (attr) => attr.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())
    // Attributes a tool sets itself before querying them.
    const own = new Set(['data-grid-ebook-pixel', 'data-test-badge', 'data-answered-target'])
    const missing = []
    for (const file of fs.readdirSync(here).filter((f) => /\.(mjs|ts)$/.test(f) && f !== 'selftest.mjs')) {
      const text = fs.readFileSync(path.join(here, file), 'utf8')
      for (const [, attr] of text.matchAll(/\[(data-[a-z0-9-]+)/g)) {
        if (!own.has(attr) && !all.includes(attr) && !all.includes(`dataset.${camel(attr)}`)) missing.push(`${file}: ${attr}`)
      }
    }
    assert.deepEqual([...new Set(missing)], [])
  })

  await t('strict-schema-guard ignores defaults the schema adds, reports lost array members', () => {
    assert.deepEqual(collectLostKeys({ a: 1, list: [{ b: 1 }] }, { a: 1, added: true, list: [{ b: 1, extra: 0 }] }), [])
    assert.deepEqual(
      collectLostKeys({ list: [{ b: 1 }, { b: 2 }], gone: { deep: 1 } }, { list: [{ b: 1 }] }).map((x) => x.path),
      ['list[1]', 'gone'],
    )
  })

  await t('B03 assertOutsideRepo rejects repo paths including ..external dot-prefixed segments', () => {
    assert.throws(() => assertOutsideRepo(path.join(DEFAULT_REPO, 'tools', 'ebook-pipeline', 'books.json'), 'books.json'), /EB8 violation/)
    assert.throws(() => assertOutsideRepo(path.join(DEFAULT_REPO, 'grid-out'), 'grid'), /EB8 violation/)
    // Regression B03: ./..external/a.png inside worktree starts with ".." in path.relative() but is STILL inside repo!
    assert.throws(() => assertOutsideRepo(path.join(DEFAULT_REPO, '..external', 'a.png'), 'dot-dot-prefix'), /EB8 violation/)
    assert.equal(assertOutsideRepo(path.join(tmpRoot, 'outside-ok'), 'out'), path.join(fs.realpathSync(tmpRoot), 'outside-ok'))
  })

  await t('B01 backend profile target project ref verification (rejects whitespace-only target)', () => {
    assert.equal(extractSupabaseProjectRef('https://abc123.supabase.co'), 'abc123')
    const envPath = path.join(tmpRoot, 'staging.env')
    fs.writeFileSync(envPath, 'VITE_SUPABASE_URL=https://stagingref.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test\n')
    process.env.EBOOK_SUPABASE_ENV = envPath
    process.env.EBOOK_TARGET_PROJECT = 'stagingref'
    const prof = resolveBackendProfile(b3)
    assert.equal(prof.projectRef, 'stagingref')
    assert.equal(prof.expectedRef, 'stagingref')
    // Whitespace-only target must normalize to null (not treated as explicit)
    process.env.EBOOK_TARGET_PROJECT = '   '
    assert.equal(resolveBackendProfile(b3).expectedRef, null)
    process.env.EBOOK_TARGET_PROJECT = 'prodref'
    assert.throws(() => resolveBackendProfile(b3), /Backend project mismatch/)
    delete process.env.EBOOK_SUPABASE_ENV
    delete process.env.EBOOK_TARGET_PROJECT
  })

  await t('B02 trusted origins, HTTPS check, live loopback preview verification & log redaction', () => {
    assert.equal(assertTrustedBase('https://memox-learning.vercel.app'), 'https://memox-learning.vercel.app')
    assert.throws(() => assertTrustedBase('http://memox-learning.vercel.app'), /non-HTTPS/)
    assert.throws(() => assertTrustedBase('https://evil.example.com'), /Untrusted login origin/)
    assert.throws(() => assertTrustedBase('http://localhost:4999'), /unverified loopback/)

    // Empty build.json MUST be rejected (B02)
    const serveState = path.join(tmpRoot, 'serve-4199')
    fs.mkdirSync(serveState, { recursive: true })
    fs.writeFileSync(path.join(serveState, 'build.json'), '{}')
    process.env.SERVE_STATE = serveState
    assert.throws(() => assertTrustedBase('http://localhost:4199', { expectedProjectRef: 'stagingref' }), /Invalid or incomplete build\.json/)

    // Complete build.json WITHOUT live preview.meta.json MUST be rejected (B02)
    const distDir = path.join(serveState, 'dist')
    fs.writeFileSync(
      path.join(serveState, 'build.json'),
      JSON.stringify({ repo: DEFAULT_REPO, outDir: distDir, port: 4199, supabaseUrl: 'https://stagingref.supabase.co' }),
    )
    assert.throws(() => assertTrustedBase('http://localhost:4199', { expectedProjectRef: 'stagingref' }), /No verified live serve-branch\.sh preview/)

    // Missing creationDate in preview.meta.json MUST be rejected (B02/B04)
    fs.writeFileSync(
      path.join(serveState, 'preview.meta.json'),
      JSON.stringify({ pid: process.pid, port: 4199, outDir: distDir }),
    )
    assert.throws(() => assertTrustedBase('http://localhost:4199', { expectedProjectRef: 'stagingref' }), /No verified live serve-branch\.sh preview/)

    // Non-listening PID (process.pid) with fictitious creationDate MUST be rejected by B02 live listener check!
    fs.writeFileSync(
      path.join(serveState, 'preview.meta.json'),
      JSON.stringify({ pid: process.pid, port: 4199, outDir: distDir, creationDate: '2001-01-01T00:00:00.000Z' }),
    )
    assert.throws(() => assertTrustedBase('http://localhost:4199', { expectedProjectRef: 'stagingref' }), /No verified live serve-branch\.sh preview listener/)

    // With verified live listener probe matching pid + creationDate + vite preview command, passes on matching projectRef and fails on mismatch!
    const validProbe = () => ({
      pid: process.pid,
      creationDate: '2001-01-01T00:00:00.000Z',
      commandLine: `node vite.js preview --outDir "${distDir}" --port 4199 --strictPort --host 127.0.0.1`,
    })
    assert.equal(assertTrustedBase('http://localhost:4199', { expectedProjectRef: 'stagingref', _probeListener: validProbe }), 'http://localhost:4199')
    assert.throws(() => assertTrustedBase('http://localhost:4199', { expectedProjectRef: 'prodref', _probeListener: validProbe }), /Preview backend mismatch/)

    // G1: EBOOK_ALLOW_UNVERIFIED_LOOPBACK=1 allows missing metadata, but MUST NOT bypass a KNOWN backend mismatch!
    process.env.EBOOK_ALLOW_UNVERIFIED_LOOPBACK = '1'
    assert.throws(() => assertTrustedBase('http://localhost:4199', { expectedProjectRef: 'prodref' }), /Preview backend mismatch/)
    assert.equal(assertTrustedBase('http://localhost:4199', { expectedProjectRef: 'stagingref' }), 'http://localhost:4199')
    delete process.env.SERVE_STATE
    assert.equal(assertTrustedBase('http://localhost:4999', { expectedProjectRef: 'stagingref' }), 'http://localhost:4999')
    delete process.env.EBOOK_ALLOW_UNVERIFIED_LOOPBACK
    assert.equal(sanitizeUrlForLog('https://x.supabase.co/auth?token=secret123&apikey=abc'), 'https://x.supabase.co/auth')
    assert.match(redactText('Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig'), /\[REDACTED\]/)

    // B02 subprocess check: defaults.baseUrl omitted from defaults.allowedOrigins MUST NOT be implicitly trusted!
    const customCfg = path.join(tmpRoot, 'custom-origins-books.json')
    const baseCfg = JSON.parse(fs.readFileSync(synthCfg, 'utf8'))
    baseCfg.defaults = {
      ...(baseCfg.defaults ?? {}),
      baseUrl: 'https://memox-learning.vercel.app',
      allowedOrigins: ['https://staging-only.example.com'],
    }
    fs.writeFileSync(customCfg, JSON.stringify(baseCfg, null, 2))
    const originCheck = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `import { assertTrustedBase } from './browser.mjs';
let rejected = false;
try { assertTrustedBase('https://memox-learning.vercel.app') } catch (e) { rejected = /Untrusted login origin/.test(e.message) }
if (!rejected) process.exit(1);
if (assertTrustedBase('https://staging-only.example.com') !== 'https://staging-only.example.com') process.exit(2);`,
      ],
      { cwd: here, encoding: 'utf8', env: { ...process.env, EBOOK_BOOKS_JSON: customCfg, EBOOK_WORKSPACE: tmpRoot, EBOOK_ALLOWED_ORIGINS: '' } },
    )
    assert.equal(originCheck.status, 0, originCheck.stderr + originCheck.stdout)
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

  await t('R5 strict integer parsing rejects fractions and trailing text', () => {
    assert.equal(parseStrictPositiveInt('08', '--chapter', { min: 1, max: 23 }), 8)
    assert.throws(() => parseStrictPositiveInt('1.5', '--chapter', { min: 1, max: 23 }), /not a valid integer/)
    assert.throws(() => parseStrictPositiveInt('2abc', '--chapter', { min: 1, max: 23 }), /not a valid integer/)
    assert.throws(() => parseStrictPositiveInt('0', '--chapter', { min: 1, max: 23 }), /out of range/)
    const audioFrac = spawnSync(process.execPath, [path.join(here, 'upload-and-attach-audio.mjs'), '--book', '7', '--chapter', '1.5', '--steps', 'check'], {
      encoding: 'utf8',
      env: process.env,
    })
    assert.notEqual(audioFrac.status, 0)
    const gridBadPages = spawnSync(process.execPath, [path.join(here, 'grid-ebook.mjs'), '--book', '7', '--chapter', '1', '--pages', ','], {
      encoding: 'utf8',
      env: process.env,
    })
    assert.equal(gridBadPages.status, 2)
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

  await t('B09 validateAudioManifestRows enforces explicit labels and exact cue-set parity', () => {
    assert.deepEqual(validateAudioManifestRows([{ trackKey: 'cd1-track-01', label: 'CD1 TRACK 01' }], new Set(['cd1-track-01'])), [
      { trackKey: 'cd1-track-01', label: 'CD1 TRACK 01' },
    ])
    assert.throws(() => validateAudioManifestRows([{ trackKey: 'cd1-track-01' }], new Set(['cd1-track-01'])), /expected "CD1 TRACK 01"/)
    assert.throws(() => validateAudioManifestRows([{ trackKey: 'cd1-track-02', label: 'CD1 TRACK 02' }], new Set()), /AUDIO_MANIFEST_UNUSED_TRACK/)
    assert.throws(() => validateAudioManifestRows([], new Set(['cd1-track-01'])), /AUDIO_MANIFEST_MISSING_TRACK/)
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

  await t('B18/R1/B35 remapDocumentMedia & collectExpectedImageRefs match extractMediaAssetIds including passage avatars & nested cues', () => {
    const U = (c) => `${c.repeat(8)}-${c.repeat(4)}-4${c.repeat(3)}-8${c.repeat(3)}-${c.repeat(12)}`
    const map = {
      'b4-u01-a': U('a'),
      'b4-u01-b': U('b'),
      'b3-u05-c': U('c'),
      'b4-cast-d': U('d'),
      'b4-cast-e': U('e'),
      'b4-u01-f': U('f'),
      'b4-u01-g': U('1'),
      'b4-u01-h': U('2'),
    }
    const doc = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-4',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '17',
          side: 'right',
          pageKind: 'reading',
          blocks: [
            { blockId: 'blk-1', kind: 'dialogue', payload: { speakers: [{ speakerId: 's1', name: 'A', avatarAssetId: 'b4-cast-d' }], lines: [{ lineId: 'l1', speakerId: 's1', text: '가' }] } },
            { blockId: 'blk-2', kind: 'speaking-drill', payload: { modelAssetId: 'b4-cast-e', modelLines: [{ lineId: 'ml1', text: '나', audioCue: { cueId: 'c-ml1', trackKey: 'cd1-track-01', assetId: 'b4-u01-g', transcriptFallback: '나' } }] } },
            { blockId: 'blk-3', kind: 'reading-passage', payload: { paragraphs: [{ lineId: 'rp1', text: '다', avatarAssetId: 'b4-u01-f' }] } },
            { blockId: 'blk-4', kind: 'illustration', payload: { assetId: 'b4-u01-a', alt: 'a' } },
            { blockId: 'blk-5', kind: 'exercise-write', exerciseVersion: 1, payload: { items: [{ itemId: 'wi1', prompt: '쓰기', audioCue: { cueId: 'c-wi1', trackKey: 'cd1-track-01', assetId: 'b4-u01-h', transcriptFallback: '쓰기' } }] } },
            { blockId: 'blk-6', kind: 'exercise-choice', exerciseVersion: 1, payload: { items: [{ itemId: 'i1', prompt: '선택', options: [{ optionId: 'o1', label: '①', assetIds: ['b4-u01-b', 'b3-u05-c'] }, { optionId: 'o2', label: '②' }], correctOptionIds: ['o1'] }] } },
          ],
        },
      ],
    }
    const parsed = kitSchema.ebookChapterDocumentSchema.safeParse(doc)
    assert.equal(parsed.success, true, JSON.stringify(parsed.error?.issues))
    const imgRefs = collectExpectedImageRefs(doc)
    // 6 image refs (dialogue avatar, speaking modelAssetId, passage paragraph avatarAssetId, illustration assetId, 2x choice assetIds); excludes the 2 audioCue.assetIds!
    assert.equal(imgRefs.total, 6)
    assert.deepEqual(imgRefs.byBlock.get('blk-3'), ['b4-u01-f'])

    const remapped = remapDocumentMedia(doc, (s) => map[s])
    const kitIds = kitSchema.extractMediaAssetIds(doc).map((x) => x.toLowerCase()).sort()
    assert.deepEqual(remapped, kitIds)
    assert.equal(doc.pages[0].blocks[2].payload.paragraphs[0].avatarAssetId, U('f'))
    assert.throws(() => remapDocument({ pages: [{ blocks: [{ kind: 'illustration', payload: { assetId: 'b4-u01-zz' } }] }] }, () => undefined), /slot "b4-u01-zz"/)
  })

  await t('B20/R2/R3 diffExerciseSemantics (previous/next keys + resolved UUIDs) & checkNoReusedDeletedIds argument order', () => {
    const U = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const makeDoc = (assetRef) => ({
      schemaVersion: 1,
      templateKey: 'korean-general/book-3',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '17',
          side: 'right',
          pageKind: 'reading',
          blocks: [
            {
              blockId: 'ex-set-1',
              kind: 'exercise-set',
              exerciseVersion: 1,
              payload: {
                assetId: assetRef,
                parts: [
                  { partId: 'pa', kind: 'exercise-choice', payload: { items: [{ itemId: 'c1', prompt: '가', options: [{ optionId: 'o1', label: 'O' }, { optionId: 'o2', label: 'X' }], correctOptionIds: ['o1'] }] } },
                  { partId: 'pb', kind: 'exercise-write', payload: { items: [{ itemId: 'w1', prompt: '나' }] } },
                ],
              },
            },
            {
              blockId: 'ex-tr-1',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: { surface: 'translation', items: [{ itemId: 'tr1', translationSource: { languageCode: 'vi' } }] },
            },
          ],
        },
      ],
    })
    const prevDoc = makeDoc(U)
    const nextResolvedDoc = makeDoc(U)
    // R3: unchanged resolved UUID produces 0 false options_changed violations
    const vSame = kitSchema.diffExerciseSemantics(prevDoc, nextResolvedDoc, {
      previous: { vi: { 'translationSource:ex-tr-1:tr1': 'Câu gốc' } },
      next: { vi: { 'translationSource:ex-tr-1:tr1': 'Câu gốc' } },
    })
    assert.deepEqual(vSame, [])
    // B20: changed translationSource with { previous, next } produces 1 violation!
    const vChanged = kitSchema.diffExerciseSemantics(prevDoc, nextResolvedDoc, {
      previous: { vi: { 'translationSource:ex-tr-1:tr1': 'Câu gốc cũ' } },
      next: { vi: { 'translationSource:ex-tr-1:tr1': 'Câu gốc mới' } },
    })
    assert.equal(vChanged.length, 1)
    assert.equal(vChanged[0].blockId, 'ex-tr-1')
    // R2: checkNoReusedDeletedIds(Set, doc) does not crash on clean IDs and detects reused retired IDs!
    assert.deepEqual(kitSchema.checkNoReusedDeletedIds(new Set(['old-retired-id']), nextResolvedDoc), [])
    assert.deepEqual(kitSchema.checkNoReusedDeletedIds(new Set(['c1', 'old-retired-id']), nextResolvedDoc), ['c1'])
  })

  await t('candidate hash is order independent for media ids and keys', () => {
    const a = computeCandidateHash({ schemaVersion: 1, minTemplateVersion: '1', document: { b: 1, a: 2 }, translations: {}, mediaAssetIds: ['y', 'x'] })
    const b = computeCandidateHash({ schemaVersion: 1, minTemplateVersion: '1', document: { a: 2, b: 1 }, translations: {}, mediaAssetIds: ['x', 'y'] })
    assert.equal(a, b)
  })

  await t('B15/B16 planAssets & resolveReferencedCacheOnlySlots enforce hash verification and publish unpublished cached-only assets', () => {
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
    assert.deepEqual(plan([{ slotKey: 'b1-old', sha256: 'whatever' }]), [['b1-old', 'upload', true, null]])
    assert.deepEqual(plan([{ slotKey: 'b1-old', sha256: 'whatever' }], { trustLegacyCache: true }), [['b1-old', 'reuse', true, 'id-b1']])

    // B15: cached-only referenced slot with published: false surfaces in needPublish!
    const co = resolveReferencedCacheOnlySlots(b4, new Set(['b4-u01-u']), new Set(), cache)
    assert.equal(co.resolved['b4-u01-u'], 'id-u')
    assert.equal(co.needPublish.length, 1)
    assert.equal(co.needPublish[0].assetId, 'id-u')
    // B16: unhashed legacy cached-only slot rejected unless trustLegacyCache!
    assert.throws(() => resolveReferencedCacheOnlySlots(b4, new Set(['b1-old']), new Set(), cache), /Unverified legacy slot/)
    assert.equal(resolveReferencedCacheOnlySlots(b4, new Set(['b1-old']), new Set(), cache, { trustLegacyCache: true }).resolved['b1-old'], 'id-b1')

    // B16: declared owner Book 3 missing record MUST NOT fall back to consuming Book 7's cache!
    const foreignInBook7 = structuredClone(cache)
    foreignInBook7.records[7]['b3-u09-only-in-b7'] = { assetId: 'id-stolen', sha256: 'h-stolen', published: true, legacy: false }
    assert.throws(
      () => resolveReferencedCacheOnlySlots(b7, new Set(['b3-u09-only-in-b7']), new Set(), foreignInBook7),
      /owner book 3/,
    )
  })

  await t('B09/B30/B31/B36/R4/R6 interaction cues: all nested cue owners including no-transcriptFallback cues & doc-only replayOf', () => {
    const mkCue = (id, tKey = 'cd1-track-04', label = 'CD1 TRACK 04') => ({ cueId: id, trackKey: tKey, label, transcriptFallback: id })
    const doc = {
      pages: [
        {
          pageId: 'p1',
          studyGuideMode: 'worked-example',
          blocks: [
            { blockId: 'u1-l', kind: 'exercise-choice', exerciseVersion: 1, payload: { audioCue: mkCue('c-a'), items: [] } },
            { blockId: 'u1-w', kind: 'exercise-write', exerciseVersion: 1, payload: { replayOf: { blockId: 'u1-l' }, items: [] } },
            { blockId: 'u1-w-item', kind: 'exercise-write', exerciseVersion: 1, payload: { items: [{ itemId: 'wi1', audioCue: { cueId: 'c-wi1', trackKey: 'cd1-track-04', label: 'CD1 TRACK 04' } }] } },
            { blockId: 'u1-m-item', kind: 'exercise-match', exerciseVersion: 1, payload: { leftItems: [{ itemId: 'ml1', audioCue: mkCue('c-ml1') }], rightOptions: [], pairs: [] } },
            { blockId: 'u1-sp', kind: 'speaking-drill', payload: { modelLines: [{ lineId: 'sl1', audioCue: mkCue('c-sl1') }] } },
            { blockId: 'u1-tr', kind: 'custom', payload: { customTypeId: 'topik/topik-2-recipe:listening-transcript', payloadVersion: 1, data: { lines: [{ lineId: 'tl1', audioCue: mkCue('c-tl1') }] } } },
          ],
        },
        {
          pageId: 'p2',
          studyGuideMode: 'after-check',
          blocks: [{ blockId: 'u1-l2', kind: 'exercise-choice', exerciseVersion: 1, payload: { audioCue: mkCue('c-b'), items: [] } }],
        },
      ],
    }
    const cueEntries = collectCueEntries(doc)
    const blocks = indexBlocks(doc)
    // R4: all 6 cues collected (choice block, write item, match leftItem, speaking modelLine, custom transcript line, choice p2)!
    assert.deepEqual(
      cueEntries.map((e) => e.cue.cueId),
      ['c-a', 'c-wi1', 'c-ml1', 'c-sl1', 'c-tl1', 'c-b'],
    )
    // R6: resolver derives expectedReplayOf ONLY from doc (ignoring any wrong DOM attribute)
    const rReplay = resolveButtonCue({ blocks, cueEntries, hostBlockId: 'u1-w', label: 'Nghe lại — Nghe' })
    assert.equal(rReplay.expectedReplayOf, 'u1-l')
    assert.equal(rReplay.cue.cueId, 'c-a')
    assert.equal(rReplay.lockedBeforeCheck, false)
    const rLocked = resolveButtonCue({ blocks, cueEntries, hostBlockId: 'u1-l2', cueIndexInBlock: 0, label: 'CD1 TRACK 04 — Nghe' })
    assert.equal(rLocked.cue.cueId, 'c-b')
    assert.equal(rLocked.lockedBeforeCheck, true)
    assert.equal(collectCues(doc).length, 6)
    const inv = buildExpectedInventory(doc)
    assert.equal(inv.expectedCues.length, 7) // 6 cues + 1 replayOf
  })

  await t('B32 gradePlanOf covers order, multi-select, graded table, fill-choice, ALL graded set parts & BookCheckToggle selector', () => {
    const ord = gradePlanOf('exercise-order', {
      items: [{ itemId: 'o1', tokens: [{ optionId: 't1', text: '가' }, { optionId: 't2', text: '나' }], correctOrders: [['t2', 't1']] }],
    })
    assert.deepEqual(ord.graded, { mode: 'order', part: undefined, itemId: 'o1', itemIndex: 0, right: ['나', '가'], wrong: ['가', '나'] })

    const multi = gradePlanOf('exercise-choice', {
      items: [{ itemId: 'm1', multiple: true, options: [{ optionId: 'a' }, { optionId: 'b' }, { optionId: 'c' }], correctOptionIds: ['a', 'c'] }],
    })
    assert.deepEqual(multi.graded, { mode: 'multi-click', part: undefined, itemId: 'm1', right: [0, 2], wrong: [1] })

    const tbl = gradePlanOf('exercise-table', {
      rows: [{ rowId: 'r1', cells: [{ kind: 'static', text: 'A' }, { kind: 'input', itemId: 'ti1', acceptedAnswers: ['정답'] }, { kind: 'check', itemId: 'tc1' }] }],
    })
    assert.deepEqual(tbl.graded, { mode: 'type', part: undefined, itemId: 'ti1', input: 0, right: '정답', wrong: '테스트' })
    assert.deepEqual(tbl.ungraded, [{ mode: 'table-check', part: undefined, itemId: 'tc1', checkIndex: 0 }])

    // Multi-part exercise-set retains ALL graded parts in gradedParts (B32)!
    const set = gradePlanOf('exercise-set', {
      parts: [
        { partId: 'p1', kind: 'exercise-choice', payload: { items: [{ itemId: 'q1', options: [{ optionId: 'a' }, { optionId: 'b' }], correctOptionIds: ['a'] }] } },
        { partId: 'p2', kind: 'exercise-fill', payload: { items: [{ itemId: 'f1', acceptedAnswers: ['답'] }] } },
      ],
    })
    assert.equal(set.gradedParts.length, 2)
    assert.equal(set.gradedParts[0].part, 'p1')
    assert.equal(set.gradedParts[1].part, 'p2')
    assert.equal(sampleText('A: 네.\nB: **좋아요**.'), sampleText('A:네.B:좋아요.'))

    // verify-interactions.mjs uses actual BookCheckToggle DOM selector button[data-table-check]
    const viSrc = fs.readFileSync(new URL('./verify-interactions.mjs', import.meta.url), 'utf8')
    assert.match(viSrc, /button\[data-table-check\]/)
  })

  await t('B33/B34 progressState treats dirty shared book resume pointer on another chapter as dirty', async () => {
    const mockSb = ({ chRows, bkRows, ansRows, err = null }) => ({
      from(table) {
        const res = () => {
          if (err && table === err.table) return Promise.resolve({ data: null, error: { message: err.message } })
          if (table === 'user_ebook_chapter_progress') return Promise.resolve({ data: chRows, error: null })
          if (table === 'user_ebook_book_progress') return Promise.resolve({ data: bkRows, error: null })
          if (table === 'user_ebook_answers') return Promise.resolve({ data: ansRows.filter((r) => r.deleted_at === null), error: null })
          return Promise.resolve({ data: [], error: null })
        }
        const chain = { select: () => chain, eq: () => chain, in: () => chain, is: () => chain, then: (ok, fail) => res().then(ok, fail) }
        return chain
      },
    })
    const cleanRow = { chapter_id: 'c1', revision_id: null, page_id: null, block_id: null, char_offset: 0, block_position: 0, completion_pct: 0 }
    // B33: dirty book resume pointer pointing at c2 MUST fail a c1-scoped clean check!
    const sOtherBookPtr = await progressState(
      mockSb({ chRows: [cleanRow], bkRows: [{ chapter_id: 'c2', page_id: 'p1', block_id: 'b1' }], ansRows: [] }),
      'u1',
      'eb1',
      { chapterId: 'c1' },
    )
    assert.equal(sOtherBookPtr.ok, false)
    assert.equal(sOtherBookPtr.dirtyBook.length, 1)

    const sLive = await progressState(
      mockSb({ chRows: [cleanRow], bkRows: [], ansRows: [{ chapter_id: 'c1', block_id: 'b1', item_id: 'i1', exercise_version: 1, deleted_at: null }] }),
      'u1',
      'eb1',
    )
    assert.equal(sLive.ok, false)
    const sTomb = await progressState(
      mockSb({ chRows: [cleanRow], bkRows: [], ansRows: [{ chapter_id: 'c1', block_id: 'b1', item_id: 'i1', exercise_version: 1, deleted_at: '2026-12-20T00:00:00Z' }] }),
      'u1',
      'eb1',
    )
    assert.equal(sTomb.ok, true)
    const sOffset = await progressState(mockSb({ chRows: [{ ...cleanRow, char_offset: 42 }], bkRows: [], ansRows: [] }), 'u1', 'eb1')
    assert.equal(sOffset.ok, false)
  })

  await t('B22/R7 verifyAudioTrackParity (bidirectional + strict owner) & compare-deploy-payload unit guard', () => {
    // Single-chapter track in book 3 unit-07: cd1-track-25 belongs exclusively to ch7 -> chapter_id MUST be ch7 (NOT null!)
    assert.deepEqual(
      verifyAudioTrackParity([{ trackKey: 'cd1-track-25', label: 'CD1 TRACK 25' }], [{ track_key: 'cd1-track-25', label: 'CD1 TRACK 25', chapter_id: 'ch7' }], 'ch7', b3),
      [],
    )
    // Shared ownership (chapter_id: null) MUST be rejected for a single-chapter track!
    const badShared = verifyAudioTrackParity(
      [{ trackKey: 'cd1-track-25', label: 'CD1 TRACK 25' }],
      [{ track_key: 'cd1-track-25', label: 'CD1 TRACK 25', chapter_id: null }],
      'ch7',
      b3,
    )
    assert.equal(badShared.length, 1)
    assert.match(badShared[0], /owner:cd1-track-25/)

    // Extra undeclared chapter-owned DB track MUST be rejected!
    const badExtra = verifyAudioTrackParity(
      [{ trackKey: 'cd1-track-25', label: 'CD1 TRACK 25' }],
      [
        { track_key: 'cd1-track-25', label: 'CD1 TRACK 25', chapter_id: 'ch7' },
        { track_key: 'cd1-track-26', label: 'CD1 TRACK 26', chapter_id: 'ch7' },
      ],
      'ch7',
      b3,
    )
    assert.equal(badExtra.length, 1)
    assert.match(badExtra[0], /extra-db-chapter-track:cd1-track-26/)

    // Multi-unit shared track DOES allow chapter_id: null
    const sharedBook = {
      units: {
        'unit-01': { tracks: [{ cd: 1, from: 1, to: 1 }] },
        'unit-02': { tracks: [{ cd: 1, from: 1, to: 1 }] },
      },
    }
    assert.deepEqual(
      verifyAudioTrackParity([{ trackKey: 'cd1-track-01', label: 'CD1 TRACK 01' }], [{ track_key: 'cd1-track-01', label: 'CD1 TRACK 01', chapter_id: null }], 'ch1', sharedBook),
      [],
    )

    const fakePayload = path.join(tmpRoot, 'u01-dry-run.json')
    fs.writeFileSync(
      fakePayload,
      JSON.stringify({ mode: 'dry-run', provisionalMedia: false, book: 7, unit: 'unit-01', chapterArgs: { chapterNumber: 1 } }),
    )
    const cmp = spawnSync(
      process.execPath,
      [path.join(here, 'compare-deploy-payload.mjs'), '--book', '7', '--unit', 'unit-02', '--payload', fakePayload],
      { encoding: 'utf8', env: process.env },
    )
    assert.notEqual(cmp.status, 0)
    assert.match(cmp.stderr, /payload is for "unit-01", but CLI requested --unit "unit-02"/)
  })

  await t('B12/B13/B21/B22 mock-DB integration: preflight zero-RPCs, hash-match skip, pending conflict, partial --publish-book refusal & compare-deploy extra/owner checks', () => {
    const mockWs = path.join(tmpRoot, 'mock-deploy-ws')
    const u01Dir = path.join(mockWs, 'book-7', 'unit-01')
    fs.mkdirSync(u01Dir, { recursive: true })
    const mockBooksJson = path.join(mockWs, 'books.json')
    fs.copyFileSync(synthCfg, mockBooksJson)
    const mockAdminEnv = path.join(mockWs, 'admin-test.env')
    fs.writeFileSync(mockAdminEnv, 'ADMIN_TEST_EMAIL=admin@example.com\nADMIN_TEST_PASSWORD=secret\n')
    const mockSupaEnv = path.join(mockWs, 'staging.env')
    fs.writeFileSync(mockSupaEnv, 'VITE_SUPABASE_URL=https://mockref.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=pk_mock\n')

    const cleanDoc = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'p014',
          pageOrder: 1,
          pageLabel: '14',
          side: 'right',
          pageKind: 'chapter-opener',
          blocks: [{ blockId: 'u01-h1', kind: 'section-heading', payload: { level: 1, title: '문법·어휘' } }],
        },
      ],
    }
    const unresolvedDoc = structuredClone(cleanDoc)
    unresolvedDoc.pages[0].blocks.push({ blockId: 'u01-img', kind: 'illustration', payload: { assetId: 'tr-c01-missing-slot', alt: 'missing' } })

    const viMap = { 'block:u01-h1': 'Ngữ pháp và từ vựng' }
    const expectedHash = computeCandidateHash({
      schemaVersion: 1,
      minTemplateVersion: '3',
      document: cleanDoc,
      translations: { 2: viMap },
      mediaAssetIds: [],
    })

    // Preload script that intercepts @supabase/supabase-js via Module._load and records EVERY RPC call to MOCK_RPC_LOG.
    const preloadPath = path.join(tmpRoot, 'mock-supabase-preload.mjs')
    fs.writeFileSync(
      preloadPath,
      `import fs from 'node:fs'
import Module from 'node:module'
const origLoad = Module._load
Module._load = function (request, parent, isMain) {
  if (request !== '@supabase/supabase-js') return origLoad.apply(this, arguments)
  return {
    createClient() {
      const state = JSON.parse(fs.readFileSync(process.env.MOCK_DB_STATE, 'utf8'))
      const logRpc = (name, params) => {
        const log = fs.existsSync(process.env.MOCK_RPC_LOG) ? JSON.parse(fs.readFileSync(process.env.MOCK_RPC_LOG, 'utf8')) : []
        log.push({ name, params })
        fs.writeFileSync(process.env.MOCK_RPC_LOG, JSON.stringify(log))
      }
      const makeQuery = (table) => {
        const filters = []
        const exec = (mode) => {
          let rows = [...(state[table] ?? [])]
          for (const [col, val] of filters) rows = rows.filter((r) => (val === null ? r[col] === null : r[col] === val))
          if (mode === 'single') return Promise.resolve(rows[0] ? { data: rows[0], error: null } : { data: null, error: { message: 'not found in ' + table } })
          if (mode === 'maybeSingle') return Promise.resolve({ data: rows[0] ?? null, error: null })
          return Promise.resolve({ data: rows, error: null })
        }
        const q = {
          select: () => q,
          eq: (c, v) => { filters.push([c, v]); return q },
          is: (c, v) => { filters.push([c, v]); return q },
          single: () => exec('single'),
          maybeSingle: () => exec('maybeSingle'),
          then: (ok, fail) => exec('all').then(ok, fail),
        }
        return q
      }
      return {
        auth: { signInWithPassword: async () => ({ data: { user: { id: 'admin-1', app_metadata: { role: 'admin' } } }, error: null }) },
        from: makeQuery,
        functions: {
          invoke: async (fn, { body }) => {
            logRpc('fn:' + fn, body)
            if (body?.action === 'publish-batch') {
              return { data: { summary: { published: (body.ids ?? []).length }, results: (body.ids ?? []).map((id) => ({ id, status: 'published' })) }, error: null }
            }
            if (body?.action === 'read-url') {
              return { data: { url: 'data:text/plain,ok' }, error: null }
            }
            return { data: { summary: {}, results: [] }, error: null }
          },
        },
        rpc: async (name, params) => {
          logRpc(name, params)
          if (name === 'fc_ebooks_upsert_chapter') return { data: 'ch-1', error: null }
          if (name === 'fc_ebooks_publish_chapter_revision') return { data: 'rev-new', error: null }
          return { data: null, error: null }
        },
      }
    },
  }
}
`,
    )

    const baseDbState = {
      languages: [{ id: 1, code: 'ko', name: 'Korean' }, { id: 2, code: 'vi', name: 'Vietnamese' }],
      ebooks: [{ id: 'eb-7', series_id: 'ser-1', slug: 'topik-2-recipe', title: 'TOPIK II 합격 레시피', level: 'TOPIK II', template_key: 'topik/topik-2-recipe', fidelity_tier: 'crafted', source_language_id: 1, cover_media_id: 'cov-1', access_mode: 'public_authenticated', status: 'draft', deleted_at: null }],
      ebook_translation_languages: [{ ebook_id: 'eb-7', language_id: 2, status: 'published', position: 1 }],
      ebook_chapters: [{ id: 'ch-1', ebook_id: 'eb-7', chapter_number: 1, title: 'U1', page_label_range: '14–42', status: 'published', is_visible: false, published_revision_id: 'rev-1', estimated_size_bytes: 120, deleted_at: null }],
      ebook_chapter_revisions: [{ id: 'rev-1', chapter_id: 'ch-1', ebook_id: 'eb-7', revision_number: 1, template_key: 'topik/topik-2-recipe', schema_version: 1, min_template_version: '3', document_json: cleanDoc, media_asset_ids: [], content_hash: expectedHash, idempotency_key: 'k1', published_at: '2026-12-20T00:00:00Z' }],
      ebook_chapter_translation_revisions: [{ revision_id: 'rev-1', language_id: 2, translations_json: viMap }],
      ebook_audio_tracks: [],
    }

    const runWithMock = (scriptName, extraArgs, dbState) => {
      const stateFile = path.join(tmpRoot, `db-${Date.now()}-${Math.random().toString(16).slice(2)}.json`)
      const logFile = path.join(tmpRoot, `rpc-${Date.now()}-${Math.random().toString(16).slice(2)}.json`)
      fs.writeFileSync(stateFile, JSON.stringify(dbState))
      const res = spawnSync(
        process.execPath,
        ['--import', new URL(`file:///${preloadPath.replace(/\\/g, '/')}`).href, path.join(here, scriptName), ...extraArgs],
        {
          encoding: 'utf8',
          env: {
            ...process.env,
            EBOOK_WORKSPACE: mockWs,
            EBOOK_BOOKS_JSON: mockBooksJson,
            EBOOK_ADMIN_ENV: mockAdminEnv,
            EBOOK_SUPABASE_ENV: mockSupaEnv,
            EBOOK_TARGET_PROJECT: 'mockref',
            MOCK_DB_STATE: stateFile,
            MOCK_RPC_LOG: logFile,
          },
        },
      )
      const rpcs = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, 'utf8')) : []
      return { res, rpcs }
    }

    // 1. B13: Unresolved media slot MUST fail BEFORE fc_ebooks_upsert_chapter (0 RPCs)!
    fs.writeFileSync(path.join(u01Dir, 'unit-01.document.json'), JSON.stringify(unresolvedDoc))
    fs.writeFileSync(path.join(u01Dir, 'unit-01.vi.translations.json'), JSON.stringify(viMap))
    fs.writeFileSync(path.join(u01Dir, 'unit-01.audio-tracks.json'), '[]')
    const rB13 = runWithMock('deploy-chapter.mjs', ['--book', '7', '--unit', 'unit-01'], baseDbState)
    assert.notEqual(rB13.res.status, 0)
    assert.match(rB13.res.stderr, /Unresolved media slot "tr-c01-missing-slot"/)
    assert.equal(rB13.rpcs.length, 0, `Expected 0 RPCs on unresolved slot, got ${JSON.stringify(rB13.rpcs)}`)

    // 2. B21: Matching content_hash + unchanged metadata MUST skip ALL write RPCs (upsert/draft/publish) and still pass readback!
    fs.writeFileSync(path.join(u01Dir, 'unit-01.document.json'), JSON.stringify(cleanDoc))
    const rB21 = runWithMock('deploy-chapter.mjs', ['--book', '7', '--unit', 'unit-01'], baseDbState)
    assert.equal(rB21.res.status, 0, rB21.res.stderr + rB21.res.stdout)
    assert.equal(rB21.rpcs.length, 0, `Expected 0 write RPCs on already-applied candidate, got ${JSON.stringify(rB21.rpcs)}`)

    // 3. B21b: Moved active pointer while deploy-pending.json exists with different hash MUST refuse silently minting a new retry key (0 RPCs)!
    const staleHashDb = structuredClone(baseDbState)
    staleHashDb.ebook_chapter_revisions[0].content_hash = 'other-concurrent-hash'
    fs.writeFileSync(
      path.join(u01Dir, 'deploy-pending.json'),
      JSON.stringify({ projectRef: 'mockref', chapterId: 'ch-1', expectedPubRevId: 'rev-0', candidateHash: expectedHash, idempotencyKey: 'old-key' }),
    )
    const rB21Conflict = runWithMock('deploy-chapter.mjs', ['--book', '7', '--unit', 'unit-01'], staleHashDb)
    assert.notEqual(rB21Conflict.res.status, 0)
    assert.match(rB21Conflict.res.stderr, /Pending publish conflict/)
    assert.equal(rB21Conflict.rpcs.length, 0)
    fs.unlinkSync(path.join(u01Dir, 'deploy-pending.json'))

    // 4. B12: Combined --unit unit-01 --publish-book with only 1/23 chapters MUST refuse fc_ebooks_upsert_book!
    const rB12 = runWithMock('deploy-chapter.mjs', ['--book', '7', '--unit', 'unit-01', '--publish-book'], baseDbState)
    assert.notEqual(rB12.res.status, 0)
    assert.match(rB12.res.stderr, /configured chapter set 1\.\.23 is incomplete/)
    assert.equal(rB12.rpcs.filter((x) => x.name === 'fc_ebooks_upsert_book').length, 0)

    // 4b. B12: Standalone --publish-book with 23 rows [1, 3..24] (missing 2!) MUST refuse fc_ebooks_upsert_book!
    const gapDb = structuredClone(baseDbState)
    gapDb.ebook_chapters = [1, ...Array.from({ length: 22 }, (_, i) => i + 3)].map((num) => ({
      id: `ch-${num}`,
      ebook_id: 'eb-7',
      chapter_number: num,
      title: `U${num}`,
      page_label_range: '1–2',
      status: 'published',
      is_visible: false,
      published_revision_id: `rev-${num}`,
      deleted_at: null,
    }))
    const rB12Gap = runWithMock('deploy-chapter.mjs', ['--book', '7', '--publish-book'], gapDb)
    assert.notEqual(rB12Gap.res.status, 0)
    assert.match(rB12Gap.res.stderr, /missing: \[2\]/)
    assert.equal(rB12Gap.rpcs.filter((x) => x.name === 'fc_ebooks_upsert_book').length, 0)

    // 4c. B12: Chapters 1..23 ALL published, but required audio slot cd1-track-18 unattached -> MUST refuse; when attached -> SUCCEEDS!
    const fullChDb = structuredClone(baseDbState)
    fullChDb.ebook_chapters = Array.from({ length: 23 }, (_, i) => ({
      id: `ch-${i + 1}`,
      ebook_id: 'eb-7',
      chapter_number: i + 1,
      title: `U${i + 1}`,
      page_label_range: '1–2',
      status: 'published',
      is_visible: false,
      published_revision_id: `rev-${i + 1}`,
      deleted_at: null,
    }))
    fullChDb.ebook_audio_tracks = [{ ebook_id: 'eb-7', chapter_id: 'ch-7', track_key: 'cd1-track-18', label: 'CD1 TRACK 18', media_asset_id: null, status: 'pending' }]
    const rB12Unattached = runWithMock('deploy-chapter.mjs', ['--book', '7', '--publish-book'], fullChDb)
    assert.notEqual(rB12Unattached.res.status, 0)
    assert.match(rB12Unattached.res.stderr, /cd1-track-18/)
    assert.equal(rB12Unattached.rpcs.filter((x) => x.name === 'fc_ebooks_upsert_book').length, 0)
    fullChDb.ebook_audio_tracks[0].media_asset_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    fullChDb.ebook_audio_tracks[0].status = 'published'
    const rB12Ready = runWithMock('deploy-chapter.mjs', ['--book', '7', '--publish-book'], fullChDb)
    assert.equal(rB12Ready.res.status, 0, rB12Ready.res.stderr + rB12Ready.res.stdout)
    assert.equal(rB12Ready.rpcs.filter((x) => x.name === 'fc_ebooks_upsert_book' && x.params.p_status === 'published').length, 1)

    // 5. B09: Valid cue WITHOUT transcriptFallback MUST fail on empty audio-tracks.json (0 write RPCs)!
    const noTrDoc = structuredClone(cleanDoc)
    noTrDoc.pages[0].blocks.push({
      blockId: 'u01-w1',
      kind: 'exercise-write',
      exerciseVersion: 1,
      payload: { items: [{ itemId: 'wi1', prompt: '듣고 쓰기', audioCue: { cueId: 'c-nt', trackKey: 'cd1-track-18', label: 'CD1 TRACK 18' } }] },
    })
    fs.writeFileSync(path.join(u01Dir, 'unit-01.document.json'), JSON.stringify(noTrDoc))
    fs.writeFileSync(path.join(u01Dir, 'unit-01.audio-tracks.json'), '[]')
    const rB09 = runWithMock('deploy-chapter.mjs', ['--book', '7', '--unit', 'unit-01'], baseDbState)
    assert.notEqual(rB09.res.status, 0)
    assert.match(rB09.res.stderr, /AUDIO_MANIFEST_MISSING_TRACK/)
    assert.equal(rB09.rpcs.length, 0)
    fs.writeFileSync(path.join(u01Dir, 'unit-01.document.json'), JSON.stringify(cleanDoc))

    // 6. G3 + B22: Archived chapter with matching content_hash MUST NOT skip publish, and compare-deploy-payload MUST fail on archived status!
    const archivedDb = structuredClone(baseDbState)
    archivedDb.ebook_chapters[0].status = 'archived'
    const rG3 = runWithMock('deploy-chapter.mjs', ['--book', '7', '--unit', 'unit-01'], archivedDb)
    assert.notEqual(rG3.res.status, 0) // mock doesn't mutate status to 'published', so post-publish readback catches non-published status too!
    assert.ok(rG3.rpcs.some((x) => x.name === 'fc_ebooks_publish_chapter_revision'), 'Expected publish RPC on archived chapter with same hash')

    const dryOut = path.join(tmpRoot, 'mock-u01-dry.json')
    const rDry = runWithMock('deploy-chapter.mjs', ['--book', '7', '--unit', 'unit-01', '--dry-run', '--out', dryOut], baseDbState)
    assert.equal(rDry.res.status, 0, rDry.res.stderr + rDry.res.stdout)
    const rCmpArchived = runWithMock('compare-deploy-payload.mjs', ['--book', '7', '--unit', 'unit-01', '--payload', dryOut], archivedDb)
    assert.notEqual(rCmpArchived.res.status, 0)
    assert.match(rCmpArchived.res.stdout + rCmpArchived.res.stderr, /DIFF chapter status = published/)

    const extraTrackDb = structuredClone(baseDbState)
    extraTrackDb.ebook_audio_tracks = [{ ebook_id: 'eb-7', chapter_id: 'ch-1', track_key: 'cd1-track-99', label: 'CD1 TRACK 99' }]
    const rCmpExtra = runWithMock('compare-deploy-payload.mjs', ['--book', '7', '--unit', 'unit-01', '--payload', dryOut], extraTrackDb)
    assert.notEqual(rCmpExtra.res.status, 0)
    assert.match(rCmpExtra.res.stdout + rCmpExtra.res.stderr, /extra-db-chapter-track:cd1-track-99/)

    // 7. G2: Cached-only legacy promotion with --trust-legacy-cache MUST NOT inherit another project's sha256 digest!
    const legUuid = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    const otherUuid = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    const legDoc = structuredClone(cleanDoc)
    legDoc.pages[0].blocks.push({ blockId: 'u01-img-leg', kind: 'illustration', payload: { assetId: 'tr-c01-leg', alt: 'leg' } })
    fs.writeFileSync(path.join(u01Dir, 'unit-01.document.json'), JSON.stringify(legDoc))
    const book7CachePath = path.join(mockWs, 'book-7', 'book-7-r2-cache.json')
    const book7LegacyMapPath = path.join(mockWs, 'book-7', 'book-7-r2-assets.json')
    fs.writeFileSync(
      book7CachePath,
      JSON.stringify({ 'tr-c01-leg': { assetId: otherUuid, sha256: 'other-proj-digest', projectRef: 'otherref', published: true } }),
    )
    fs.writeFileSync(book7LegacyMapPath, JSON.stringify({ 'tr-c01-leg': legUuid }))
    // Run with --trust-legacy-cache (publish-batch succeeds, cache record rewritten; deploy may exit on mock readback after publish-batch, which is fine — we inspect cache!)
    runWithMock('deploy-chapter.mjs', ['--book', '7', '--unit', 'unit-01', '--trust-legacy-cache'], baseDbState)
    const updatedCache = JSON.parse(fs.readFileSync(book7CachePath, 'utf8'))
    assert.equal(updatedCache['tr-c01-leg'].assetId, legUuid)
    assert.equal(updatedCache['tr-c01-leg'].projectRef, 'mockref')
    assert.equal(updatedCache['tr-c01-leg'].sha256, null)
    // Next dry-run WITHOUT --trust-legacy-cache MUST STILL REJECT it (digest was NOT inherited)!
    const rG2Next = runWithMock('deploy-chapter.mjs', ['--book', '7', '--unit', 'unit-01', '--dry-run'], baseDbState)
    assert.notEqual(rG2Next.res.status, 0)
    assert.match(rG2Next.res.stderr, /Unverified legacy slot "tr-c01-leg"/)
  })

  await t('B32/B33/G4 verify-interactions stub probe: exercises ALL exercise-set blocks, cleans interrupted autosaves, and refuses whole-block reset on concurrent answers', () => {
    const stubWs = path.join(tmpRoot, 'vi-stub-ws')
    fs.mkdirSync(path.join(stubWs, 'book-7'), { recursive: true })
    const stubBooks = path.join(stubWs, 'books.json')
    const cfgObj = JSON.parse(fs.readFileSync(synthCfg, 'utf8'))
    cfgObj.defaults.allowedOrigins = ['https://trusted.invalid']
    fs.writeFileSync(stubBooks, JSON.stringify(cfgObj, null, 2))
    fs.writeFileSync(path.join(stubWs, 'book-7', 'track-map.json'), JSON.stringify({ tracks: [] }))
    const stubAdmin = path.join(stubWs, 'admin.env')
    fs.writeFileSync(stubAdmin, 'ADMIN_TEST_EMAIL=a@example.com\nADMIN_TEST_PASSWORD=secret\n')
    const stubSupa = path.join(stubWs, 'supa.env')
    fs.writeFileSync(stubSupa, 'VITE_SUPABASE_URL=https://stubref.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=pk_stub\n')

    const makeChoicePart = (partId, itemId) => ({
      partId,
      kind: 'exercise-choice',
      payload: {
        items: [{ itemId, prompt: itemId, options: [{ optionId: 'o1', label: 'A' }, { optionId: 'o2', label: 'B' }], correctOptionIds: ['o1'] }],
      },
    })
    const twoSetsDoc = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '14',
          side: 'right',
          pageKind: 'reading',
          blocks: [
            { blockId: 'set-a', kind: 'exercise-set', exerciseVersion: 1, payload: { parts: [makeChoicePart('a1', 'ia1'), makeChoicePart('a2', 'ia2')] } },
            { blockId: 'set-b', kind: 'exercise-set', exerciseVersion: 1, payload: { parts: [makeChoicePart('b1', 'ib1'), makeChoicePart('b2', 'ib2')] } },
          ],
        },
      ],
    }

    const viPreload = path.join(tmpRoot, 'vi-stub-preload.mjs')
    fs.writeFileSync(
      viPreload,
      `import fs from 'node:fs'
import Module from 'node:module'
const origLoad = Module._load
const cfg = JSON.parse(fs.readFileSync(process.env.VI_STUB_CFG, 'utf8'))
const answers = []
const events = []
let activeItem = null
let activeBlock = null
let activeChoiceIdx = 0

function makeLoc(ctx) {
  const loc = {
    locator: (sel) => {
      const mBlk = /\\[data-block="([^"]+)"\\]/.exec(sel)
      const mPart = /\\[data-exercise-part="([^"]+)"\\]/.exec(sel)
      return makeLoc({ ...ctx, blockId: mBlk ? mBlk[1] : ctx.blockId, partId: mPart ? mPart[1] : ctx.partId, sel })
    },
    getByRole: (_role, opts) => makeLoc({ ...ctx, roleName: opts?.name }),
    nth: (idx) => makeLoc({ ...ctx, nth: idx }),
    first: () => loc,
    all: async () => [],
    count: async () => (ctx.sel === '[data-audio-status]' ? 0 : 1),
    scrollIntoViewIfNeeded: async () => {},
    screenshot: async () => {},
    evaluate: async (fn) => {
      if (String(fn).includes('data-answered-target') && String(fn).includes('data-grade-status')) {
        return [activeChoiceIdx === 0 ? 'correct' : 'incorrect']
      }
      return undefined
    },
    evaluateAll: async () => [],
    click: async () => {
      if (ctx.roleName === 'Kiểm tra') {
        if (cfg.failOnCheck) throw new Error('injected check failure')
        const row = answers.find((r) => r.block_id === activeBlock && r.item_id === activeItem && r.deleted_at === null)
        if (row) row.is_checked = true
        if (cfg.injectConcurrentBeforeReset && !answers.some((r) => r.item_id === 'concurrent-other')) {
          answers.push({ user_id: 'u-1', ebook_id: 'eb-7', chapter_id: 'ch-1', revision_id: 'rev-1', block_id: activeBlock, item_id: 'concurrent-other', exercise_version: 1, answer_json: {}, is_checked: false, deleted_at: null })
        }
        return
      }
      if (ctx.roleName === 'Làm lại') {
        events.push('clicked-reset:' + ctx.blockId)
        return
      }
      if (ctx.roleName === 'Đặt lại') {
        for (const r of answers) if (r.block_id === ctx.blockId) r.deleted_at = new Date().toISOString()
        return
      }
      if (ctx.sel?.includes('button[aria-pressed]')) {
        activeBlock = ctx.blockId
        const blk = cfg.doc.pages[0].blocks.find((b) => b.blockId === ctx.blockId)
        const part = blk?.payload?.parts?.find((p) => p.partId === ctx.partId)
        activeItem = part ? part.payload.items[0].itemId : blk?.payload?.items?.[0]?.itemId
        activeChoiceIdx = ctx.nth ?? 0
        answers.push({ user_id: 'u-1', ebook_id: 'eb-7', chapter_id: 'ch-1', revision_id: 'rev-1', block_id: activeBlock, item_id: activeItem, exercise_version: 1, answer_json: { kind: 'choice', optionIds: ['o1'] }, is_checked: false, deleted_at: null })
      }
    },
    fill: async () => {},
    pressSequentially: async () => {},
    inputValue: async () => (ctx.sel?.includes('email') ? 'a@example.com' : 'secret'),
    isEnabled: async () => true,
  }
  return loc
}

Module._load = function (request) {
  if (request === '@playwright/test') {
    let currentUrl = 'https://trusted.invalid/login'
    const page = {
      on: () => {},
      context: () => ({ setOffline: async () => {}, route: async () => {}, addInitScript: async () => {} }),
      goto: async (u) => { currentUrl = u },
      url: () => currentUrl,
      waitForURL: async () => { currentUrl = 'https://trusted.invalid/' },
      waitForSelector: async () => {},
      waitForTimeout: async () => {},
      screenshot: async () => {},
      locator: (sel) => makeLoc({}).locator(sel),
      evaluate: async () => [],
    }
    return {
      chromium: {
        launch: async () => ({
          newContext: async () => ({ addInitScript: async () => {}, newPage: async () => page, setOffline: async () => {}, route: async () => {} }),
          close: async () => {},
        }),
      },
    }
  }
  if (request === '@supabase/supabase-js') {
    return {
      createClient: () => ({
        auth: { signInWithPassword: async () => ({ data: { user: { id: 'u-1', app_metadata: { role: 'admin' } } }, error: null }) },
        from: (table) => {
          const filters = []
          const exec = (mode) => {
            let rows = []
            if (table === 'ebooks') rows = [{ id: 'eb-7', slug: 'topik-2-recipe', deleted_at: null }]
            else if (table === 'ebook_chapters') rows = [{ id: 'ch-1', ebook_id: 'eb-7', chapter_number: 1, published_revision_id: 'rev-1', deleted_at: null }]
            else if (table === 'ebook_chapter_revisions') rows = [{ id: 'rev-1', document_json: cfg.doc }]
            else if (table === 'user_ebook_answers') rows = [...answers]
            for (const [col, val, op] of filters) {
              if (op === 'in') rows = rows.filter((r) => val.includes(r[col]))
              else rows = rows.filter((r) => (val === null ? r[col] === null : r[col] === val))
            }
            if (mode === 'single') return Promise.resolve(rows[0] ? { data: rows[0], error: null } : { data: null, error: { message: 'missing ' + table } })
            if (mode === 'maybeSingle') return Promise.resolve({ data: rows[0] ?? null, error: null })
            return Promise.resolve({ data: rows, error: null })
          }
          const q = {
            select: () => q,
            update: () => q,
            eq: (c, v) => { filters.push([c, v, 'eq']); return q },
            in: (c, v) => { filters.push([c, v, 'in']); return q },
            is: (c, v) => { filters.push([c, v, 'is']); return q },
            single: () => exec('single'),
            maybeSingle: () => exec('maybeSingle'),
            then: (ok, fail) => exec('all').then(ok, fail),
          }
          return q
        },
        rpc: async (name, params) => {
          if (name === 'fc_ebooks_record_answer_event' && params.p_deleted_at) {
            for (const r of answers) {
              if (r.block_id === params.p_block_id && r.item_id === params.p_item_id && r.deleted_at === null) {
                r.deleted_at = params.p_deleted_at
              }
            }
          }
          return { data: null, error: null }
        },
      }),
    }
  }
  return origLoad.apply(this, arguments)
}
process.on('exit', () => {
  fs.writeFileSync(process.env.VI_STUB_OUT, JSON.stringify({ answers, events }))
})
`,
    )

    const runViStub = (stubCfg) => {
      const cfgFile = path.join(tmpRoot, `vi-cfg-${Date.now()}-${Math.random().toString(16).slice(2)}.json`)
      const outFile = path.join(tmpRoot, `vi-out-${Date.now()}-${Math.random().toString(16).slice(2)}.json`)
      const repDir = path.join(tmpRoot, `vi-rep-${Date.now()}-${Math.random().toString(16).slice(2)}`)
      fs.writeFileSync(cfgFile, JSON.stringify(stubCfg))
      const res = spawnSync(
        process.execPath,
        ['--import', new URL(`file:///${viPreload.replace(/\\/g, '/')}`).href, path.join(here, 'verify-interactions.mjs'), '--book', '7', '--chapters', '1', '--base-url', 'https://trusted.invalid', '--out-dir', repDir],
        {
          encoding: 'utf8',
          env: {
            ...process.env,
            EBOOK_WORKSPACE: stubWs,
            EBOOK_BOOKS_JSON: stubBooks,
            EBOOK_ADMIN_ENV: stubAdmin,
            EBOOK_SUPABASE_ENV: stubSupa,
            EBOOK_TARGET_PROJECT: 'stubref',
            VI_STUB_CFG: cfgFile,
            VI_STUB_OUT: outFile,
          },
        },
      )
      const stubOut = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : null
      const reportFile = path.join(repDir, 'live-interactions-unit-01.json')
      const reportJson = fs.existsSync(reportFile) ? JSON.parse(fs.readFileSync(reportFile, 'utf8')) : null
      return { res, stubOut, reportJson }
    }

    // B32: TWO exercise-sets -> ALL 4 graded parts (ia1, ia2, ib1, ib2) MUST execute and pass!
    const rB32 = runViStub({ doc: twoSetsDoc })
    assert.equal(rB32.res.status, 0, rB32.res.stderr + rB32.res.stdout)
    const gradedItemIds = rB32.reportJson.grading.filter((g) => g.mode === 'check').map((g) => g.itemId).sort()
    assert.deepEqual(gradedItemIds, ['ia1', 'ia2', 'ib1', 'ib2'])

    // G4: Interrupted right after autosave (before waitForExactAnswer) -> finally MUST still tombstone that answer!
    const rG4 = runViStub({ doc: twoSetsDoc, failOnCheck: true })
    assert.notEqual(rG4.res.status, 0)
    assert.equal(rG4.reportJson.cleanup.ansCleanup.cleared, 1)
    assert.equal(rG4.reportJson.cleanup.ansCleanup.skippedUntested, 0)
    assert.equal(rG4.reportJson.cleanup.afterState.ok, true)

    // B33: Concurrent untested answer in same block -> MUST refuse whole-block UI reset AND leave concurrent answer untouched!
    const rB33 = runViStub({ doc: twoSetsDoc, injectConcurrentBeforeReset: true })
    assert.notEqual(rB33.res.status, 0)
    assert.match(rB33.res.stderr, /Refusing whole-block UI reset/)
    assert.deepEqual(rB33.stubOut.events, [])
    assert.equal(rB33.reportJson.cleanup.ansCleanup.skippedUntested, 1)
    const concurrentRow = rB33.stubOut.answers.find((r) => r.item_id === 'concurrent-other')
    assert.equal(concurrentRow.deleted_at, null)
  })

  await t('B01/B05/B06/B07/B08 shell scripts: syntax, gate-chapter 1,,2 rejection, serve-branch env injection & unmarked dist refusal', () => {
    const gitBash = process.platform === 'win32' && fs.existsSync('C:\\Program Files\\Git\\bin\\bash.exe')
      ? 'C:\\Program Files\\Git\\bin\\bash.exe'
      : 'bash'
    const probeBash = spawnSync(gitBash, ['--version'], { encoding: 'utf8' })
    if (probeBash.error?.code === 'ENOENT' || probeBash.status !== 0) {
      console.log('  (skip bash checks: bash not available)')
      return
    }
    assert.equal(spawnSync(gitBash, ['-n', './gate-chapter.sh'], { encoding: 'utf8', cwd: here }).status, 0)
    assert.equal(spawnSync(gitBash, ['-n', './serve-branch.sh'], { encoding: 'utf8', cwd: here }).status, 0)

    const spacedWs = path.join(tmpRoot, 'ws with spaces')
    fs.mkdirSync(path.join(spacedWs, 'book-3'), { recursive: true })
    fs.copyFileSync(path.join(here, 'fixtures', 'synthetic-books.json'), path.join(spacedWs, 'books.json'))
    const env = { ...process.env, EBOOK_WORKSPACE: spacedWs, EBOOK_BOOKS_JSON: path.join(spacedWs, 'books.json') }

    // B07: adjacent commas 1,,2 rejected!
    assert.notEqual(spawnSync(gitBash, ['./gate-chapter.sh', '--book', '3', '--chapters', ','], { encoding: 'utf8', cwd: here, env }).status, 0)
    const badAdj = spawnSync(gitBash, ['./gate-chapter.sh', '--book', '3', '--chapters', '1,,2'], { encoding: 'utf8', cwd: here, env })
    assert.notEqual(badAdj.status, 0)
    assert.match(badAdj.stderr, /empty chapter item/)

    // B08: --dry-run refuses live
    const badDry = spawnSync(gitBash, ['./gate-chapter.sh', '--book', '3', '--chapters', '08', '--dry-run', '--steps', 'live'], { encoding: 'utf8', cwd: here, env })
    assert.notEqual(badDry.status, 0)
    assert.match(badDry.stderr, /--dry-run refuses mutating steps/)

    // B01 + B05: simulate serve-branch.sh build with a fake repo & fake vite shim
    const fakeRepo = path.join(tmpRoot, 'fake-repo')
    const fakeWeb = path.join(fakeRepo, 'apps', 'web')
    const fakeViteDir = path.join(fakeWeb, 'node_modules', 'vite', 'bin')
    fs.mkdirSync(fakeViteDir, { recursive: true })
    spawnSync('git', ['init', '-q'], { cwd: fakeRepo })
    spawnSync('git', ['config', 'user.email', 'test@example.com'], { cwd: fakeRepo })
    spawnSync('git', ['config', 'user.name', 'Test'], { cwd: fakeRepo })
    fs.writeFileSync(path.join(fakeWeb, '.env.local'), 'VITE_SUPABASE_URL=https://wrong-default.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=pk_default\n')
    // Fake vite shim handles both "build" (records effective VITE_SUPABASE_URL) and "preview" (real local HTTP server for B04 start/status/stop)!
    fs.writeFileSync(
      path.join(fakeViteDir, 'vite.js'),
      `const fs = require('fs'), path = require('path'), http = require('http');
const cmd = process.argv[2];
const getArg = (flag) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : null; };
if (cmd === 'build') {
  const outDir = getArg('--outDir');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), process.env.VITE_SUPABASE_URL || 'UNSET');
} else if (cmd === 'preview') {
  const port = Number(getArg('--port') || 4195);
  const host = getArg('--host') || '127.0.0.1';
  const srv = http.createServer((req, res) => { res.writeHead(200); res.end('ok'); });
  srv.listen(port, host);
}
`,
    )
    spawnSync('git', ['add', '.'], { cwd: fakeRepo })
    spawnSync('git', ['commit', '-q', '-m', 'init'], { cwd: fakeRepo })

    const stagingEnv = path.join(tmpRoot, 'staging-profile.env')
    fs.writeFileSync(stagingEnv, 'VITE_SUPABASE_URL=https://expected-staging.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=pk_staging\n')
    const serveState = path.join(tmpRoot, 'serve-test-state')

    // B05: external junction/symlink pointing INTO fakeRepo MUST be refused with zero files written into fakeRepo!
    const repoTrap = path.join(fakeRepo, 'trap-target')
    fs.mkdirSync(repoTrap, { recursive: true })
    const juncState = path.join(tmpRoot, 'serve-junc-state')
    fs.mkdirSync(juncState, { recursive: true })
    const distJunc = path.join(juncState, 'dist')
    fs.symlinkSync(repoTrap, distJunc, process.platform === 'win32' ? 'junction' : 'dir')
    const juncRes = spawnSync(gitBash, ['./serve-branch.sh', 'build'], {
      encoding: 'utf8',
      cwd: here,
      env: { ...process.env, SERVE_REPO: fakeRepo, SERVE_STATE: juncState, SERVE_PORT: '4195', EBOOK_SUPABASE_ENV: stagingEnv, EBOOK_TARGET_PROJECT: 'expected-staging' },
    })
    assert.notEqual(juncRes.status, 0)
    assert.equal(fs.existsSync(path.join(repoTrap, 'index.html')), false)
    fs.unlinkSync(distJunc)

    // B05: unmarked non-empty dist MUST be refused!
    fs.mkdirSync(path.join(serveState, 'dist'), { recursive: true })
    fs.writeFileSync(path.join(serveState, 'dist', 'keep.txt'), 'keep')
    const unmarkedRes = spawnSync(gitBash, ['./serve-branch.sh', 'build'], {
      encoding: 'utf8',
      cwd: here,
      env: { ...process.env, SERVE_REPO: fakeRepo, SERVE_STATE: serveState, SERVE_PORT: '4195', EBOOK_SUPABASE_ENV: stagingEnv, EBOOK_TARGET_PROJECT: 'expected-staging' },
    })
    assert.notEqual(unmarkedRes.status, 0)
    assert.ok(fs.existsSync(path.join(serveState, 'dist', 'keep.txt')))

    // Clean state builds with EBOOK_SUPABASE_ENV actually injected into Vite's process.env (B01)!
    fs.rmSync(serveState, { recursive: true, force: true })
    const serveEnv = { ...process.env, SERVE_REPO: fakeRepo, SERVE_STATE: serveState, SERVE_PORT: '4195', EBOOK_SUPABASE_ENV: stagingEnv, EBOOK_TARGET_PROJECT: 'expected-staging' }
    const buildRes = spawnSync(gitBash, ['./serve-branch.sh', 'build'], { encoding: 'utf8', cwd: here, env: serveEnv })
    assert.equal(buildRes.status, 0, buildRes.stderr + buildRes.stdout)
    assert.equal(fs.readFileSync(path.join(serveState, 'dist', 'index.html'), 'utf8'), 'https://expected-staging.supabase.co')
    const buildMeta = JSON.parse(fs.readFileSync(path.join(serveState, 'build.json'), 'utf8'))
    assert.equal(buildMeta.supabaseUrl, 'https://expected-staging.supabase.co')
    assert.equal(buildMeta.projectRef, 'expected-staging')
    assert.ok(fs.existsSync(path.join(serveState, 'dist', '.memox-ebook-serve-dist')))

    // B04 + B02 live round-trip: start -> status -> assertTrustedBase PASS -> tampered creationDate REJECTED -> missing creationDate stop REFUSED -> restore & stop -> assertTrustedBase FAIL!
    let previewPid = null
    try {
      const startRes = spawnSync(gitBash, ['./serve-branch.sh', 'start'], { encoding: 'utf8', cwd: here, env: serveEnv })
      assert.equal(startRes.status, 0, startRes.stderr + startRes.stdout)
      const metaPath = path.join(serveState, 'preview.meta.json')
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'))
      previewPid = meta.pid
      assert.ok(Number.isInteger(meta.pid) && meta.pid > 0)
      assert.equal(meta.port, 4195)
      assert.ok(typeof meta.creationDate === 'string' && meta.creationDate.length > 0)
      const statusRes = spawnSync(gitBash, ['./serve-branch.sh', 'status'], { encoding: 'utf8', cwd: here, env: serveEnv })
      assert.equal(statusRes.status, 0, statusRes.stderr + statusRes.stdout)
      process.env.SERVE_STATE = serveState
      assert.equal(assertTrustedBase('http://localhost:4195', { expectedProjectRef: 'expected-staging' }), 'http://localhost:4195')

      // B02: tampered creationDate in preview.meta.json MUST be rejected even while server is live!
      fs.writeFileSync(metaPath, JSON.stringify({ ...meta, creationDate: '2001-01-01T00:00:00.000Z' }))
      assert.throws(() => assertTrustedBase('http://localhost:4195', { expectedProjectRef: 'expected-staging' }), /No verified live serve-branch\.sh preview listener/)

      // B04: legacy preview.meta.json missing creationDate MUST refuse termination (exit != 0, process stays alive)!
      fs.writeFileSync(metaPath, JSON.stringify({ pid: meta.pid, startedAt: meta.startedAt }))
      const badStopRes = spawnSync(gitBash, ['./serve-branch.sh', 'stop'], { encoding: 'utf8', cwd: here, env: serveEnv })
      assert.notEqual(badStopRes.status, 0)
      assert.match(badStopRes.stderr, /missing creationDate/)
      process.kill(meta.pid, 0) // still alive!

      // Restore valid meta and cleanly stop!
      fs.writeFileSync(metaPath, JSON.stringify(meta))
      const stopRes = spawnSync(gitBash, ['./serve-branch.sh', 'stop'], { encoding: 'utf8', cwd: here, env: serveEnv })
      assert.equal(stopRes.status, 0, stopRes.stderr + stopRes.stdout)
      previewPid = null
      assert.throws(() => assertTrustedBase('http://localhost:4195', { expectedProjectRef: 'expected-staging' }), /No verified live serve-branch\.sh preview/)
    } finally {
      delete process.env.SERVE_STATE
      if (previewPid) {
        try { process.kill(previewPid, 'SIGKILL') } catch {}
      }
    }
  })

  await t('verify-live skips .sr-only boxes when measuring clipping', () => {
    const src = fs.readFileSync(new URL('./verify-live.mjs', import.meta.url), 'utf8')
    const loop = src.slice(src.indexOf('const clipped = []'), src.indexOf('const rowOverlap = []'))
    assert.match(loop, /if \(el\.closest\('\.sr-only'\)\) continue/)
  })

  await t('KGIU track-NNN format, {from, to} without cd, expectedTrackLabel, and multi-lang helpers', () => {
    assert.equal(expectedTrackLabel('cd1-track-01'), 'CD1 TRACK 01')
    assert.equal(expectedTrackLabel('track-001'), 'Track 01')
    assert.equal(expectedTrackLabel('track-099'), 'Track 99')
    assert.equal(expectedTrackLabel('track-100'), 'Track 100')
    assert.equal(expectedTrackLabel('track-226'), 'Track 226')
    assert.equal(expectedTrackLabel('track-000'), null)
    assert.equal(expectedTrackLabel('track-01'), null)
    assert.equal(formatTrackKey(undefined, 7), 'track-007')
    assert.equal(formatTrackKey(null, 100), 'track-100')
    assert.equal(formatTrackKey(2, 5), 'cd2-track-05')
    assert.equal(formatTrackRange({ from: 74, to: 77 }), 'track-074..077')
    assert.equal(formatTrackRange({ cd: 1, from: 1, to: 4 }), 'cd1-track-01..04')
    assert.deepEqual(bookTranslationLanguages({ translationLanguages: ['en', 'vi'] }), ['en', 'vi'])
    assert.deepEqual(bookTranslationLanguages({}), ['vi'])

    const kgiuBook = {
      number: 9,
      chapterCount: 2,
      audio: { fileNaming: 'track-map', fileRegex: '^\\d{3}\\.mp3$' },
      audioPath: '/virtual/audio',
      chapterRanges: [[13, 24], [25, 36]],
      units: { 'unit-01': { accent: 'primary', tracks: [{ from: 1, to: 2 }, { from: 100, to: 100 }] } },
    }
    assert.deepEqual(
      unitSpec(kgiuBook, 'unit-01').trackKeys,
      ['track-001', 'track-002', 'track-100'],
    )
    assert.deepEqual(
      validateAudioManifestRows(
        [
          { trackKey: 'track-001', label: 'Track 01' },
          { trackKey: 'track-100', label: 'Track 100' },
        ],
        new Set(['track-001', 'track-100']),
      ),
      [
        { trackKey: 'track-001', label: 'Track 01' },
        { trackKey: 'track-100', label: 'Track 100' },
      ],
    )
    assert.throws(() => validateAudioManifestRows([{ trackKey: 'track-000', label: 'Track 00' }], new Set(['track-000'])), /invalid trackKey/)
    assert.throws(() => validateAudioManifestRows([{ trackKey: 'track-001', label: 'Track 1' }], new Set(['track-001'])), /expected "Track 01"/)

    const tmRes = checkTrackMap(
      kgiuBook,
      {
        tracks: [
          { trackKey: 'track-001', label: 'Track 01', chapter: 1, dur_ms: 1000, file: '001.mp3' },
          { trackKey: 'track-100', label: 'Track 100', chapter: 1, dur_ms: 2000, file: '100.mp3' },
        ],
      },
      ['001.mp3', '100.mp3'],
    )
    assert.deepEqual(tmRes.problems, [])

    const ctRes = checkTracks(
      kgiuBook,
      [
        { trackKey: 'track-001', label: 'Track 01', dur_ms: 1000, file: '001.mp3' },
        { trackKey: 'track-100', label: 'Track 100', dur_ms: 1000, file: '100.mp3' },
      ],
      { resolveFile: (_d, f) => `/virtual/${f}`, probe: () => 1000 },
    )
    assert.deepEqual(ctRes.problems, [])

    const parity = verifyAudioTrackParity(
      [{ trackKey: 'track-001', label: 'Track 01' }],
      [{ track_key: 'track-001', label: 'Track 01', chapter_id: 'ch-1' }],
      'ch-1',
      kgiuBook,
    )
    assert.deepEqual(parity, [])
  })

  await t('KGIU cross-walker media parity: extractMediaAssetIds matches remapDocumentMedia on every new media field (C3, C4, C10)', () => {
    const doc = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '14',
          side: 'left',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'h-1',
              kind: 'section-heading',
              payload: {
                title: '문법',
                level: 2,
                audioCue: { cueId: 'cue-h1', trackKey: 'track-001', assetId: 'aud-h1', label: 'Track 01', transcriptFallback: '가' },
              },
            },
            {
              blockId: 'd-1',
              kind: 'dialogue',
              payload: {
                speakers: [{ speakerId: 's1', name: '민수', avatarAssetId: 'img-avatar-1' }],
                lines: [
                  {
                    lineId: 'dl-1',
                    speakerId: 's1',
                    text: '안녕하세요.',
                    assetId: 'img-dl-1',
                    alt: '인사 그림',
                    audioCue: { cueId: 'cue-dl1', trackKey: 'track-002', assetId: 'aud-dl1', label: 'Track 02', transcriptFallback: '안녕하세요' },
                  },
                ],
              },
            },
            {
              blockId: 'ex-1',
              kind: 'example-box',
              payload: {
                lines: [
                  {
                    lineId: 'el-1',
                    text: '학교에 가요.',
                    assetId: 'img-el-1',
                    alt: '학교 그림',
                    audioCue: { cueId: 'cue-el1', trackKey: 'track-003', assetId: 'aud-el1', label: 'Track 03', transcriptFallback: '학교' },
                  },
                ],
              },
            },
            {
              blockId: 'tbl-1',
              kind: 'cue-table',
              payload: {
                audioCue: { cueId: 'cue-tbl1', trackKey: 'track-004', assetId: 'aud-tbl1', label: 'Track 04', transcriptFallback: '표' },
                headers: ['A', 'B'],
                headerCells: [
                  {
                    cellId: 'hc-1',
                    text: 'A',
                    assetId: 'img-hc-1',
                    alt: '헤더 그림',
                    audioCue: { cueId: 'cue-hc1', trackKey: 'track-005', assetId: 'aud-hc1', label: 'Track 05', transcriptFallback: '에이' },
                    lines: [{ lineId: 'hcl-1', text: '보조', assetId: 'img-hcl-1', alt: '헤더 줄 그림' }],
                  },
                  { cellId: 'hc-2', text: 'B' },
                ],
                rows: [
                  {
                    lineId: 'r-1',
                    cells: [
                      {
                        cellId: 'c-1',
                        text: '가다',
                        assetId: 'img-c-1',
                        alt: '셀 그림',
                        audioCue: { cueId: 'cue-c1', trackKey: 'track-006', assetId: 'aud-c1', label: 'Track 06', transcriptFallback: '가다' },
                      },
                      {
                        cellId: 'c-2',
                        text: '',
                        lines: [{ lineId: 'cl-1', text: '가요', assetId: 'img-cl-1', alt: '셀 줄 그림' }],
                      },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'ill-1',
              kind: 'illustration',
              payload: { assetId: 'img-ill-1', alt: '단독 그림' },
            },
          ],
        },
      ],
    }

    const parsed = kitSchema.ebookChapterDocumentSchema.safeParse(doc)
    assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues))

    const slotToUuid = new Map()
    let seq = 1
    const resolveSlot = (slot) => {
      if (!slotToUuid.has(slot)) {
        slotToUuid.set(slot, `00000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`)
      }
      return slotToUuid.get(slot)
    }

    const schemaIds = kitSchema.extractMediaAssetIds(parsed.data)
    const cloned = structuredClone(parsed.data)
    const remappedIds = remapDocumentMedia(cloned, resolveSlot)
    const schemaIdsAfterRemap = kitSchema.extractMediaAssetIds(cloned)

    assert.equal(schemaIds.length, 14)
    assert.deepEqual(remappedIds, schemaIdsAfterRemap)
    assert.deepEqual(schemaIds, [
      'aud-c1',
      'aud-dl1',
      'aud-el1',
      'aud-h1',
      'aud-hc1',
      'aud-tbl1',
      'img-avatar-1',
      'img-c-1',
      'img-cl-1',
      'img-dl-1',
      'img-el-1',
      'img-hc-1',
      'img-hcl-1',
      'img-ill-1',
    ])
    assert.equal(schemaIds.includes('aud-h1'), true)
    assert.equal(schemaIds.includes('img-dl-1'), true)
    assert.equal(schemaIds.includes('img-el-1'), true)
    assert.equal(schemaIds.includes('aud-tbl1'), true)
    assert.equal(schemaIds.includes('img-hc-1'), true)
    assert.equal(schemaIds.includes('img-hcl-1'), true)
    assert.equal(schemaIds.includes('img-c-1'), true)
    assert.equal(schemaIds.includes('img-cl-1'), true)

    const expectedImages = collectExpectedImageRefs(parsed.data)
    assert.equal(expectedImages.total, 8)
    const cueEntries = collectCueEntries(parsed.data)
    assert.deepEqual(
      cueEntries.map((e) => e.cue.cueId),
      ['cue-h1', 'cue-dl1', 'cue-el1', 'cue-tbl1', 'cue-hc1', 'cue-c1'],
    )
  })

  await t('KGIU interaction-cues skips given items and plans exercise-fill lines without shifting indices', () => {
    const choice = gradePlanOf('exercise-choice', {
      items: [
        {
          itemId: 'c-ex',
          given: true,
          options: [{ optionId: 'o1', label: 'A' }, { optionId: 'o2', label: 'B' }],
          correctOptionIds: ['o1'],
        },
        {
          itemId: 'c-real',
          options: [{ optionId: 'o3', label: 'C' }, { optionId: 'o4', label: 'D' }],
          correctOptionIds: ['o4'],
        },
      ],
    })
    assert.deepEqual(choice.graded, { mode: 'click', part: undefined, itemId: 'c-real', right: 1, wrong: 0 })

    const match = gradePlanOf('exercise-match', {
      leftItems: [
        { itemId: 'm-ex', label: '보기', given: true },
        { itemId: 'm-real', label: '질문' },
      ],
      rightOptions: [{ optionId: 'r1', label: 'ⓐ' }, { optionId: 'r2', label: 'ⓑ' }],
      pairs: [{ itemId: 'm-ex', optionId: 'r1' }, { itemId: 'm-real', optionId: 'r2' }],
    })
    assert.deepEqual(match.graded, { mode: 'click', part: undefined, itemId: 'm-real', right: 1, wrong: 0 })

    const fill = gradePlanOf('exercise-fill', {
      items: [
        {
          itemId: 'f-ex',
          lines: [
            {
              lineId: 'fl-1',
              segments: [{ kind: 'blank', blankId: 'b-ex', acceptedAnswers: ['가요'], given: true }],
            },
          ],
        },
        {
          itemId: 'f-real',
          lines: [
            {
              lineId: 'fl-2',
              segments: [
                { kind: 'text', text: '책을 ' },
                { kind: 'blank', blankId: 'b-real', acceptedAnswers: ['읽어요'] },
              ],
            },
          ],
        },
      ],
    })
    assert.deepEqual(fill.graded, { mode: 'type', part: undefined, itemId: 'b-real', input: 0, right: '읽어요', wrong: '테스트' })
  })

  await t('UI-10 Phase 1: sentence & contents-2 appearances, K41-K44 schema fields, K45 promptless exercise, and visible-text extractor', async () => {
    const { collectExpectedPrintedStrings, findMissingVisibleStrings } = await import('./check-visible-text.mjs')
    const sampleDoc = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '14',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 't-sent',
              kind: 'cue-table',
              appearance: 'sentence',
              payload: {
                headers: ['A', 'B'],
                headerHidden: true,
                widthPercent: 70,
                translationPlacement: 'beside',
                rows: [{ lineId: 'r1', cells: [{ text: '저는' }, { text: '학생이에요.' }] }],
              },
            },
            {
              blockId: 't-toc2',
              kind: 'cue-table',
              appearance: 'contents-2',
              payload: {
                headers: ['No.', 'Title'],
                headerHidden: true,
                rows: [{ lineId: 'r2', cells: [{ text: '03' }, { cellId: 'c3', text: '' }] }],
              },
            },
            {
              blockId: 'n1',
              kind: 'page-note',
              appearance: 'prose',
              payload: { tone: 'info', title: '중요한 제목', body: '설명 내용' },
            },
            {
              blockId: 'f1',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              frame: { frameId: 'fr1', kind: 'exercise', continued: true },
              payload: {
                prompt: '보여야 하는 지시문',
                items: [
                  {
                    itemId: 'i1',
                    segments: [
                      { kind: 'text', text: '문장 ' },
                      { kind: 'blank', blankId: 'b1', label: '(1)', labelPlacement: 'sentence', acceptedAnswers: ['네'] },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'f2',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                continuedPrompt: true,
                prompt: '숨겨지는 반복 지시문',
                items: [{ itemId: 'i2', segments: [{ kind: 'blank', blankId: 'b2', acceptedAnswers: ['예'] }] }],
              },
            },
          ],
        },
      ],
    }
    const res = validateStrictDocument(sampleDoc, kitSchema)
    assert.equal(res.ok, true, `expected UI-10 Phase 1 doc to pass strict guard: ${res.errors.join('; ')}`)

    const expected = collectExpectedPrintedStrings(sampleDoc, { 'cell:t-toc2:c3': 'Numbers' })
    const texts = expected.map((e) => e.text)
    assert.ok(texts.includes('중요한 제목'), 'UO2-2 note title must be audited')
    assert.ok(texts.includes('Numbers'), 'UO2-3 empty-source contents EN cell must be audited')
    assert.ok(texts.includes('보여야 하는 지시문'), 'UO2-1 prompt without continuedPrompt must be audited')
    assert.ok(!texts.includes('숨겨지는 반복 지시문'), 'K41 prompt with continuedPrompt=true is allowlisted')

    const missing = findMissingVisibleStrings(expected, { p1: '저는 학생이에요. 03 설명 내용 문장 (1)' }, 'vi')
    const missingTexts = missing.map((m) => m.text)
    assert.ok(missingTexts.includes('중요한 제목'))
    assert.ok(!missingTexts.includes('Numbers'), 'ADR 0013: an empty cell asks for the picked language only')
    const missingInEnglish = findMissingVisibleStrings(expected, { p1: '저는 학생이에요. 03 설명 내용 문장 (1)' }, 'en').map((m) => m.text)
    assert.ok(missingInEnglish.includes('Numbers'))
    assert.ok(missingTexts.includes('보여야 하는 지시문'))

    // K56: the label sits inside the preceding sentence, so that is the string to look for
    const targetDoc = {
      pages: [
        {
          pageId: 'p1',
          blocks: [
            {
              blockId: 'f1',
              kind: 'exercise-fill',
              payload: {
                items: [
                  { itemId: 'i1', segments: [{ kind: 'text', text: '__하나__ 둘 __셋__ →' }, { kind: 'blank', blankId: 'b', label: '①', labelPlacement: 'target', acceptedAnswers: ['넷'] }] },
                ],
              },
            },
          ],
        },
      ],
    }
    const targetTexts = collectExpectedPrintedStrings(targetDoc, {}).map((x) => x.text)
    assert.ok(targetTexts.includes('하나 둘 ①셋 →'), targetTexts.join(' | '))

    // Lead bugs #1-4 on check-visible-text.mjs: strip ==a:...== & ==[c:...]==, handle ({{blank}}), and CLI parseArgs(argv)
    const { stripInlineMarkup } = await import('./check-visible-text.mjs')
    assert.equal(stripInlineMarkup('==a:강조== 와 ==[c:파랑]=='), '강조 와 [파랑]')
    const blankDoc = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-b',
          pageOrder: 1,
          pageLabel: '42',
          pageKind: 'chapter-test',
          blocks: [
            {
              blockId: 'c-b',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '빈칸에 들어갈 말을 고르세요.',
                items: [
                  {
                    itemId: 'q-b',
                    prompt: '오늘은 ({{blank}}) 좋습니다.',
                    options: [{ optionId: 'o1', label: '날씨가' }],
                    correctOptionIds: ['o1'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }
    const blankExp = collectExpectedPrintedStrings(blankDoc, {})
    assert.equal(findMissingVisibleStrings(blankExp, { 'p-b': '빈칸에 들어갈 말을 고르세요. 오늘은 ( ) 좋습니다. 날씨가' }, 'en').length, 0)

    const cliRun = spawnSync(process.execPath, [path.join(here, 'check-visible-text.mjs')], {
      encoding: 'utf8',
      env: { ...process.env, EBOOK_WORKSPACE: synthWs, EBOOK_BOOKS_JSON: synthCfg },
    })
    assert.notEqual(cliRun.status, 0)
    assert.match(cliRun.stderr + cliRun.stdout, /Pass --targets/)

    // SC 254 / CC 55: exercise-match labelHidden skipped for both left & right, wordBank audited
    const matchDoc = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-m',
          pageOrder: 1,
          pageLabel: '254',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'm-1',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                prompt: '그림을 연결하세요.',
                wordBank: ['기쁘다', '슬프다'],
                leftItems: [
                  { itemId: 'ml1', label: '숨긴 왼쪽', labelHidden: true, assetId: 'img-l1' },
                  { itemId: 'ml2', label: '보이는 왼쪽' },
                ],
                rightOptions: [
                  { optionId: 'mr1', label: '숨긴 오른쪽', labelHidden: true, assetId: 'img-r1' },
                  { optionId: 'mr2', label: '보이는 오른쪽' },
                ],
                pairs: [
                  { itemId: 'ml1', optionId: 'mr1' },
                  { itemId: 'ml2', optionId: 'mr2' },
                ],
              },
            },
          ],
        },
      ],
    }
    const matchExp = collectExpectedPrintedStrings(matchDoc, {})
    const matchTexts = matchExp.map((e) => e.text)
    assert.ok(matchTexts.includes('기쁘다'), 'exercise-match wordBank must be audited')
    assert.ok(matchTexts.includes('보이는 왼쪽') && matchTexts.includes('보이는 오른쪽'))
    assert.ok(!matchTexts.includes('숨긴 왼쪽'), 'left labelHidden must be allowlisted')
    assert.ok(!matchTexts.includes('숨긴 오른쪽'), 'right labelHidden must be allowlisted')
  })

  await t('KGIU translation rule expects every sentence translation that says more than its blanks; reading mode compares word by word', async () => {
    const { extractSentenceTranslations } = await import('./translation-checks.mjs')
    const item = (itemId, ...texts) => ({ itemId, segments: [...texts.map((text) => ({ kind: 'text', text })), { kind: 'blank', blankId: `${itemId}-b` }] })
    const set = { kind: 'exercise-set', payload: { children: [{ blockId: 'x2', kind: 'exercise-fill', payload: { groups: [{ items: [item('g1', '산')] }] } }] } }
    const doc = { pages: [{ pageId: 'p', blocks: [{ blockId: 'x1', kind: 'exercise-fill', payload: { items: [item('a', '산이 '), item('b', '('), item('c', 'Seoul '), item('d', '강'), { itemId: 'e', lines: [] }] } }, set] }] }
    const found = extractSentenceTranslations(doc, {
      'item:a': 'The mountain {{blank}}.', 'item:b': '({{blank:1}}).', 'item:c': 'Seoul {{blank}}', 'item:e': 'Lines have their own keys', 'item:g1': 'Mountain',
    })
    const { findMissingVisibleStrings } = await import('./check-visible-text.mjs')
    const printed = [{ pageId: 'p', text: '. ②제가 →' }, { pageId: 'p', text: '. (크다)' }]
    const onPage = { p: '했다. 제가 → ② . (–아/어요) (작다)' }
    assert.equal(findMissingVisibleStrings(printed, onPage, 'vi').length, 2)
    assert.deepEqual(findMissingVisibleStrings(printed, onPage, 'vi', { anyOrder: true }).map((m) => m.text), ['. (크다)'])
    assert.deepEqual(found.map(({ blockId, itemId, words }) => [blockId, itemId, words]), [['x1', 'a', 'Themountain'], ['x2', 'g1', 'Mountain']])
  })

  console.log(`selftest: ${n} groups passed`)
} finally {
  try {
    fs.rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  } catch (cleanupErr) {
    console.error('selftest cleanup warning:', cleanupErr.message)
  }
}
