// Runs verify-chapter.ts on all synthetic fixtures (generated into a temporary workspace)
// plus checks PendingValueError, strict-warnings, TOPIK custom payload & foreign cNN slot guards,
// missing --book usage, and make-fixtures.py unmarked-directory safety — always cleaning temp dir in finally.
// Usage: node tools/ebook-pipeline/fixtures/run-fixtures.mjs
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const verifier = join(here, '..', 'verify-chapter.ts')
const tmp = mkdtempSync(join(os.tmpdir(), 'memox-ebook-fixtures-'))

try {
  const workspace = join(tmp, 'workspace')
  mkdirSync(join(workspace, 'book-3'), { recursive: true })
  mkdirSync(join(workspace, 'book-7'), { recursive: true })
  mkdirSync(join(workspace, 'book-8'), { recursive: true })
  const synthBooks = JSON.parse(readFileSync(join(here, 'synthetic-books.json'), 'utf8'))
  synthBooks.books['8'] = {
    slug: 'kgiu-synth',
    seriesSlug: 'korean-grammar-in-use',
    templateKey: 'korean-grammar-in-use/beginner',
    title: 'KGIU Synthetic Test Book',
    level: 'Beginner',
    sourceLanguageCode: 'ko',
    fidelityTier: 'crafted',
    accessMode: 'public_authenticated',
    translationLanguages: ['en', 'vi'],
    forbidEvidenceHighlight: true,
    chapterCount: 2,
    workDir: 'book-8',
    scansDir: 'book-8/scans',
    slotPrefix: 'ks-',
    slotGrammar: '^ks-(?:cover|p\\d{3})-[a-z0-9]+(?:-[a-z0-9]+)*$',
    audio: { dir: 'book-8/audio', fileNaming: 'track-map', fileRegex: '^\\d{3}\\.mp3$' },
    pageFileOffset: 0,
    chapterRanges: [[13, 14], [15, 16]],
    chapterTitles: ['Synthetic Unit 1', 'Synthetic Unit 2'],
    reservedOwners: {},
    units: {
      'unit-01': {
        accent: 'primary',
        tracks: [{ from: 1, to: 1 }, { from: 100, to: 100 }],
      },
    },
  }
  writeFileSync(join(workspace, 'books.json'), JSON.stringify(synthBooks, null, 2))
  copyFileSync(join(here, 'synthetic-track-map.json'), join(workspace, 'book-3', 'track-map.json'))
  writeFileSync(
    join(workspace, 'book-7', 'track-map.json'),
    JSON.stringify({ tracks: [{ trackKey: 'cd1-track-18', label: 'CD1 TRACK 18', chapter: 7, page: 126, dur_ms: 1000, file: '18.mp3' }] }),
  )
  writeFileSync(
    join(workspace, 'book-8', 'track-map.json'),
    JSON.stringify({
      tracks: [
        { trackKey: 'track-001', label: 'Track 01', chapter: 1, page: 13, dur_ms: 1000, file: '001.mp3' },
        { trackKey: 'track-100', label: 'Track 100', chapter: 1, page: 14, dur_ms: 1000, file: '100.mp3' },
      ],
    }),
  )

  const py = process.platform === 'win32' ? 'python' : 'python3'
  let failed = 0

  // B42 guard: make-fixtures.py MUST refuse a non-empty unmarked directory and leave preexisting files untouched.
  const unmarkedDir = join(tmp, 'unmarked-dir')
  mkdirSync(unmarkedDir, { recursive: true })
  const sentinel = join(unmarkedDir, 'keep.txt')
  writeFileSync(sentinel, 'do-not-delete\n')
  const refused = spawnSync(py, [join(here, 'make-fixtures.py'), '--out', unmarkedDir], { encoding: 'utf8' })
  const refusedOk = refused.status !== 0 && existsSync(sentinel) && readFileSync(sentinel, 'utf8') === 'do-not-delete\n'
  if (!refusedOk) failed += 1
  console.log(`${(refusedOk ? 'PASS' : 'FAIL').padEnd(8)} ${'b42-unmarked-dir-refused'.padEnd(36)} exit=${refused.status}`)

  const fixtureOut = join(tmp, 'cases')
  const gen = spawnSync(py, [join(here, 'make-fixtures.py'), '--out', fixtureOut], { encoding: 'utf8' })
  if (gen.status !== 0) {
    console.error('make-fixtures.py failed:\n', gen.stdout, gen.stderr)
    process.exitCode = 1
  } else {
    const env = { ...process.env, EBOOK_WORKSPACE: workspace, EBOOK_BOOKS_JSON: join(workspace, 'books.json') }
    const expected = JSON.parse(readFileSync(join(fixtureOut, 'expected.json'), 'utf8'))
    const ALWAYS = new Set(['ERRORS', 'SCHEMA', 'WARNINGS'])

    for (const [name, { expect, tolerate = [], warningOnly = false }] of Object.entries(expected)) {
      const run = spawnSync(
        process.execPath,
        [
          '--experimental-strip-types',
          '--no-warnings',
          verifier,
          '--book',
          '3',
          '--unit',
          'unit-01',
          '--unit-dir',
          join(fixtureOut, name, 'unit-01'),
          '--skip-asset-check',
        ],
        { encoding: 'utf8', env },
      )
      const out = `${run.stdout}\n${run.stderr}`
      const codes = new Set([...out.matchAll(/^([A-Z][A-Z0-9_]{3,})[(:]/gm)].map((m) => m[1]))
      const extra = [...codes].filter((c) => !expect.includes(c) && !ALWAYS.has(c) && !tolerate.includes(c))
      let ok
      if (expect.length === 0) ok = run.status === 0 && codes.size === 0
      else ok = (warningOnly ? run.status === 0 : run.status !== 0) && expect.every((c) => codes.has(c)) && extra.length === 0
      if (!ok) failed += 1
      console.log(
        `${(ok ? 'PASS' : 'FAIL').padEnd(8)} ${name.padEnd(36)} expect=[${expect.join(', ')}] exit=${run.status} codes=[${[...codes].sort().join(', ')}]${extra.length ? ` unexpected=[${extra.join(', ')}]` : ''}`,
      )
    }

    // B09: --strict-warnings turns warning-only fixtures into exit 1.
    const strictWarn = spawnSync(
      process.execPath,
      [
        '--experimental-strip-types',
        '--no-warnings',
        verifier,
        '--book',
        '3',
        '--unit',
        'unit-01',
        '--unit-dir',
        join(fixtureOut, 'long-prompt', 'unit-01'),
        '--skip-asset-check',
        '--strict-warnings',
      ],
      { encoding: 'utf8', env },
    )
    const strictWarnOk = strictWarn.status !== 0
    if (!strictWarnOk) failed += 1
    console.log(`${(strictWarnOk ? 'PASS' : 'FAIL').padEnd(8)} ${'b09-strict-warnings-fails'.padEnd(36)} expect=[exit 1] exit=${strictWarn.status}`)

    // Helper for Book 7 (TOPIK) synthetic unit-07 fixtures (12 pages: 126..137).
    const writeTopikUnit = (dirName, mutate) => {
      const uDir = join(tmp, dirName, 'unit-07')
      mkdirSync(uDir, { recursive: true })
      const pages = []
      const vi = {}
      for (let i = 0; i < 12; i++) {
        const pNo = 126 + i
        const headId = `u07-p${pNo}-h`
        const blocks = [{ blockId: headId, kind: 'section-heading', payload: { title: '제목', level: i === 0 ? 1 : 2 } }]
        vi[`block:${headId}`] = 'tiêu đề'
        if (i === 0) {
          vi['prompt:u07-p126-ex'] = 'câu hỏi'
          vi['itemPrompt:u07-p126-ex:u07-q1'] = 'câu hỏi'
          blocks.push({
            blockId: 'u07-p126-ex',
            kind: 'exercise-choice',
            exerciseVersion: 1,
            payload: {
              prompt: '문제',
              audioCue: { cueId: 'u07-cue-18', trackKey: 'cd1-track-18', assetId: null, label: 'CD1 TRACK 18', transcriptFallback: '가 나' },
              items: [{ itemId: 'u07-q1', prompt: '보기', options: [{ optionId: 'o1', label: '① 가' }, { optionId: 'o2', label: '② 나' }], correctOptionIds: ['o1'] }],
            },
          })
        }
        pages.push({ pageId: `u07-p${pNo}`, pageOrder: i + 1, pageLabel: String(pNo), side: pNo % 2 ? 'right' : 'left', pageKind: i === 0 ? 'chapter-opener' : 'reading', blocks })
      }
      const doc = { schemaVersion: 1, templateKey: 'topik/topik-2-recipe', chapterAccent: 'primary', pages }
      const audio = [{ trackKey: 'cd1-track-18', label: 'CD1 TRACK 18', bookPage: 126, cueIds: ['u07-cue-18'], mediaAssetId: null, status: 'pending' }]
      mutate(doc, vi, audio)
      writeFileSync(join(uDir, 'unit-07.document.json'), JSON.stringify(doc, null, 1))
      writeFileSync(join(uDir, 'unit-07.vi.translations.json'), JSON.stringify(vi, null, 1))
      writeFileSync(join(uDir, 'unit-07.audio-tracks.json'), JSON.stringify(audio, null, 1))
      return uDir
    }

    const runTopik = (uDir, name, expectCode) => {
      const r = spawnSync(
        process.execPath,
        ['--experimental-strip-types', '--no-warnings', verifier, '--book', '7', '--unit', 'unit-07', '--unit-dir', uDir, '--skip-asset-check'],
        { encoding: 'utf8', env },
      )
      const out = `${r.stdout}\n${r.stderr}`
      const ok = expectCode ? r.status !== 0 && out.includes(expectCode) : r.status === 0
      if (!ok) {
        failed += 1
        console.error(`--- ${name} output ---\n${out.trim()}`)
      }
      console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(8)} ${name.padEnd(36)} expect=[${expectCode ?? 'PASS'}] exit=${r.status}`)
    }

    // Valid Book 7 covering ALL 4 registered TOPIK custom block types & title VI keys (B17, B41)
    const topikValid = writeTopikUnit('topik-valid', (doc, vi) => {
      doc.pages[0].blocks.push(
        {
          blockId: 'u07-p126-lvl',
          kind: 'custom',
          payload: {
            customTypeId: 'topik/topik-2-recipe:level-opener',
            payloadVersion: 1,
            fallbackText: '3급 목표',
            data: { levelNumber: '3', levelUnit: '급', scoreLabel: '목표 점수', scoreValue: '120점', groups: [{ groupId: 'g1', rows: [{ nodes: [{ label: '문법·어휘' }] }] }] },
          },
        },
        {
          blockId: 'u07-p126-rec',
          kind: 'custom',
          payload: {
            customTypeId: 'topik/topik-2-recipe:recipe-pattern',
            payloadVersion: 1,
            fallbackText: '합격 공식',
            data: { variant: 'formula', lead: '핵심 전략', formula: 'A + B', steps: ['1단계 확인'] },
          },
        },
        {
          blockId: 'u07-p126-q53',
          kind: 'custom',
          payload: {
            customTypeId: 'topik/topik-2-recipe:q53-infographic',
            payloadVersion: 1,
            fallbackText: '조사 결과',
            data: { layout: 'rounded', panels: [{ kind: 'bullets', title: '원인', items: ['항목 1'] }] },
          },
        },
        {
          blockId: 'u07-p126-tr',
          kind: 'custom',
          payload: {
            customTypeId: 'topik/topik-2-recipe:listening-transcript',
            payloadVersion: 1,
            fallbackText: '듣기 대본은 정답을 확인한 후에 볼 수 있습니다.',
            data: { title: '듣기 대본', speakers: [{ speakerId: 'w', name: '여자' }], lines: [{ lineId: 'u07-tr-l1', speakerId: 'w', text: '가 나' }] },
          },
        },
      )
      vi['custom:u07-p126-tr:title'] = 'Kịch bản nghe'
      vi['line:u07-tr-l1'] = 'dòng thoại'
    })
    runTopik(topikValid, 'b17-topik-valid-all-4-custom', null)

    // B17: invalid custom payload rejected
    const topikBadCustom = writeTopikUnit('topik-bad-custom', (doc) => {
      doc.pages[0].blocks.push({
        blockId: 'u07-p126-tr',
        kind: 'custom',
        payload: {
          customTypeId: 'topik/topik-2-recipe:listening-transcript',
          payloadVersion: 1,
          fallbackText: 'fallback',
          data: { title: '듣기 대본', speakers: [], lines: [] },
        },
      })
    })
    runTopik(topikBadCustom, 'b17-topik-invalid-custom-payload', 'INVALID_CUSTOM_PAYLOAD')

    // B26: missing custom:<id>:title VI key rejected
    const topikMissingCustomVi = writeTopikUnit('topik-missing-custom-vi', (doc, vi) => {
      doc.pages[0].blocks.push({
        blockId: 'u07-p126-tr',
        kind: 'custom',
        payload: {
          customTypeId: 'topik/topik-2-recipe:listening-transcript',
          payloadVersion: 1,
          fallbackText: 'fallback',
          data: { title: '듣기 대본', speakers: [{ speakerId: 'w', name: '여자' }], lines: [{ lineId: 'u07-tr-l1', speakerId: 'w', text: '가 나' }] },
        },
      })
      vi['line:u07-tr-l1'] = 'dòng thoại'
    })
    runTopik(topikMissingCustomVi, 'b26-topik-missing-custom-title-vi', 'custom:u07-p126-tr:title')

    // B28: foreign c02 slot referenced from unit-07 rejected
    const topikForeignSlot = writeTopikUnit('topik-foreign-slot', (doc) => {
      doc.pages[0].blocks.push({
        blockId: 'u07-p126-ill',
        kind: 'illustration',
        payload: { assetId: 'tr-c02-foreign-pic', alt: '그림' },
      })
    })
    runTopik(topikForeignSlot, 'b28-topik-foreign-cnn-slot', 'FOREIGN_UNIT_SLOT')

    // B17: strict-schema-guard.mjs (shared preflight used by C2 and deploy-chapter.mjs) must match verify-chapter.ts!
    const guardPath = join(here, '..', 'strict-schema-guard.mjs')
    const guardValid = spawnSync(process.execPath, [guardPath, join(topikValid, 'unit-07.document.json')], { encoding: 'utf8', env })
    const guardValidOk = guardValid.status === 0
    if (!guardValidOk) failed += 1
    console.log(`${(guardValidOk ? 'PASS' : 'FAIL').padEnd(8)} ${'b17-guard-valid-all-4-custom'.padEnd(36)} expect=[exit 0] exit=${guardValid.status}`)

    const guardBad = spawnSync(process.execPath, [guardPath, join(topikBadCustom, 'unit-07.document.json')], { encoding: 'utf8', env })
    const guardBadOk = guardBad.status !== 0 && `${guardBad.stdout}\n${guardBad.stderr}`.includes('INVALID_CUSTOM_PAYLOAD')
    if (!guardBadOk) failed += 1
    console.log(`${(guardBadOk ? 'PASS' : 'FAIL').padEnd(8)} ${'b17-guard-invalid-custom-payload'.padEnd(36)} expect=[INVALID_CUSTOM_PAYLOAD] exit=${guardBad.status}`)

    const topikCrossVol = writeTopikUnit('topik-cross-vol', (doc) => {
      doc.pages[0].blocks.push({
        blockId: 'u07-p126-xvol',
        kind: 'custom',
        payload: {
          customTypeId: 'korean-general/book-3:foreign-block',
          payloadVersion: 1,
          fallbackText: 'fallback',
          data: {},
        },
      })
    })
    const guardXvol = spawnSync(process.execPath, [guardPath, join(topikCrossVol, 'unit-07.document.json')], { encoding: 'utf8', env })
    const guardXvolOk = guardXvol.status !== 0 && `${guardXvol.stdout}\n${guardXvol.stderr}`.includes('CROSS_VOLUME_CUSTOM_TYPE')
    if (!guardXvolOk) failed += 1
    console.log(`${(guardXvolOk ? 'PASS' : 'FAIL').padEnd(8)} ${'b17-guard-cross-volume-custom'.padEnd(36)} expect=[CROSS_VOLUME_CUSTOM_TYPE] exit=${guardXvol.status}`)

    // PendingValueError & missing book arg
    const pending = spawnSync(
      process.execPath,
      ['--experimental-strip-types', '--no-warnings', verifier, '--book', '4', '--unit', 'unit-01', '--unit-dir', join(fixtureOut, 'valid', 'unit-01'), '--skip-asset-check'],
      { encoding: 'utf8', env },
    )
    const pendingOk = pending.status === 2 && /^PENDING: .*"units"/m.test(pending.stderr)
    if (!pendingOk) failed += 1
    console.log(`${(pendingOk ? 'PASS' : 'FAIL').padEnd(8)} ${'book-4-pending-units'.padEnd(36)} expect=[PENDING exit 2] exit=${pending.status}`)

    const usage = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', verifier, '--unit', 'unit-01'], { encoding: 'utf8', env })
    const usageOk = usage.status === 1 && /Usage: verify-chapter\.ts --book/.test(usage.stderr)
    if (!usageOk) failed += 1
    console.log(`${(usageOk ? 'PASS' : 'FAIL').padEnd(8)} ${'missing-book-arg'.padEnd(36)} expect=[usage exit 1] exit=${usage.status}`)

    // KGIU Book 8 fixtures: track-NNN, multi-lang parity, D11 == guard, cellId row rule, promptless speaking-drill
    const writeKgiuUnit = (dirName, mutate) => {
      const uDir = join(tmp, dirName, 'unit-01')
      mkdirSync(uDir, { recursive: true })
      const doc = {
        schemaVersion: 1,
        templateKey: 'korean-grammar-in-use/beginner',
        chapterAccent: 'primary',
        pages: [
          {
            pageId: 'u01-p13',
            pageOrder: 1,
            pageLabel: '13',
            side: 'right',
            pageKind: 'chapter-opener',
            blocks: [
              {
                blockId: 'u01-p13-h1',
                kind: 'section-heading',
                payload: {
                  title: '명사',
                  level: 1,
                  audioCue: { cueId: 'u01-cue-001', trackKey: 'track-001', assetId: null, label: 'Track 01', transcriptFallback: '명사' },
                },
              },
              {
                blockId: 'u01-p13-tbl',
                kind: 'cue-table',
                payload: {
                  headers: ['기본형', '변화'],
                  rows: [
                    { lineId: 'u01-r-cell', cells: [{ cellId: 'c1', text: '==가다==' }, { cellId: 'c2', text: '가요' }] },
                    { lineId: 'u01-r-plain', cells: ['오다', '와요'] },
                  ],
                },
              },
              {
                blockId: 'u01-p13-sd',
                kind: 'speaking-drill',
                payload: {
                  modelLines: [{ lineId: 'u01-ml-1', text: '학교에 가요.' }],
                  cuePairs: [{ itemId: 'u01-cp-1', chips: ['도서관'] }],
                },
              },
            ],
          },
          {
            pageId: 'u01-p14',
            pageOrder: 2,
            pageLabel: '14',
            side: 'left',
            pageKind: 'practice',
            blocks: [
              {
                blockId: 'u01-p14-h1',
                kind: 'section-heading',
                payload: {
                  title: '연습',
                  level: 2,
                  audioCue: { cueId: 'u01-cue-100', trackKey: 'track-100', assetId: null, label: 'Track 100', transcriptFallback: '연습' },
                },
              },
              {
                blockId: 'u01-p14-ex',
                kind: 'exercise-fill',
                exerciseVersion: 1,
                payload: {
                  prompt: '빈칸을 채우세요.',
                  items: [
                    {
                      itemId: 'u01-f-ex',
                      lines: [{ lineId: 'u01-fl-ex', speaker: '가', segments: [{ kind: 'blank', blankId: 'u01-b-ex', acceptedAnswers: ['가요'], given: true }] }],
                    },
                    {
                      itemId: 'u01-f-1',
                      lines: [{ lineId: 'u01-fl-1', speaker: '나', segments: [{ kind: 'blank', blankId: 'u01-b-1', acceptedAnswers: ['와요'] }] }],
                    },
                  ],
                },
              },
            ],
          },
        ],
      }
      const en = {
        'block:u01-p13-h1': 'Nouns',
        'block:u01-p14-h1': 'Practice',
        'cell:u01-p13-tbl:c1': 'go',
        'cell:u01-p13-tbl:c2': 'goes',
        'line:u01-r-plain': 'come / comes',
        'line:u01-ml-1': 'I go to school.',
        'line:u01-fl-ex': 'Go.',
        'line:u01-fl-1': 'Come.',
        'prompt:u01-p14-ex': 'Fill in the blank.',
      }
      const vi = {
        'block:u01-p13-h1': 'Danh từ',
        'block:u01-p14-h1': 'Luyện tập',
        'cell:u01-p13-tbl:c1': 'đi',
        'cell:u01-p13-tbl:c2': 'đi (lịch sự)',
        'line:u01-r-plain': 'đến',
        'line:u01-ml-1': 'Tôi đến trường.',
        'line:u01-fl-ex': 'Đi.',
        'line:u01-fl-1': 'Đến.',
        'prompt:u01-p14-ex': 'Hãy điền vào chỗ trống.',
      }
      const audio = [
        { trackKey: 'track-001', label: 'Track 01' },
        { trackKey: 'track-100', label: 'Track 100' },
      ]
      mutate(doc, en, vi, audio)
      writeFileSync(join(uDir, 'unit-01.document.json'), JSON.stringify(doc, null, 1))
      writeFileSync(join(uDir, 'unit-01.en.translations.json'), JSON.stringify(en, null, 1))
      writeFileSync(join(uDir, 'unit-01.vi.translations.json'), JSON.stringify(vi, null, 1))
      writeFileSync(join(uDir, 'unit-01.audio-tracks.json'), JSON.stringify(audio, null, 1))
      return uDir
    }

    const runKgiu = (uDir, name, expectCodes) => {
      const r = spawnSync(
        process.execPath,
        ['--experimental-strip-types', '--no-warnings', verifier, '--book', '8', '--unit', 'unit-01', '--unit-dir', uDir, '--skip-asset-check'],
        { encoding: 'utf8', env },
      )
      const out = `${r.stdout}\n${r.stderr}`
      const ok = expectCodes.length === 0 ? r.status === 0 : r.status !== 0 && expectCodes.every((c) => out.includes(c))
      if (!ok) {
        failed += 1
        console.error(`--- ${name} output ---\n${out.trim()}`)
      }
      console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(8)} ${name.padEnd(36)} expect=[${expectCodes.length ? expectCodes.join(', ') : 'PASS'}] exit=${r.status}`)
    }

    runKgiu(writeKgiuUnit('kgiu-valid', () => {}), 'kgiu-valid-multilang-track-nnn', [])

    runKgiu(
      writeKgiuUnit('kgiu-parity', (_doc, _en, vi) => {
        delete vi['prompt:u01-p14-ex']
      }),
      'kgiu-translation-key-parity-drift',
      ['TRANSLATION_KEY_PARITY(vi)'],
    )

    runKgiu(
      writeKgiuUnit('kgiu-row-cell-conflict', (_doc, en, vi) => {
        en['line:u01-r-cell'] = 'dup en'
        vi['line:u01-r-cell'] = 'dup vi'
      }),
      'kgiu-cue-table-row-and-cell',
      ['CUE_TABLE_ROW_AND_CELL_TRANSLATION(en)', 'CUE_TABLE_ROW_AND_CELL_TRANSLATION(u01-p13-tbl)'],
    )

    runKgiu(
      writeKgiuUnit('kgiu-d11-forbidden', (doc, en, vi) => {
        doc.pages[0].blocks.push(
          {
            blockId: 'u01-p13-dlg',
            kind: 'dialogue',
            payload: {
              speakers: [{ speakerId: 's1', name: '가' }],
              lines: [{ lineId: 'u01-dl-1', speakerId: 's1', text: '==안녕==' }],
            },
          },
          {
            blockId: 'u01-p13-note',
            kind: 'page-note',
            payload: { tone: 'info', body: '==참고==' },
          },
          {
            blockId: 'u01-p13-rp',
            kind: 'reading-passage',
            payload: { paragraphs: [{ lineId: 'u01-rp-1', text: '==읽기==' }] },
          },
          {
            blockId: 'u01-p13-wr',
            kind: 'exercise-write',
            exerciseVersion: 1,
            payload: { prompt: '쓰기', items: [{ itemId: 'u01-w-1', sampleAnswer: '==예시==' }] },
          },
        )
        en['line:u01-dl-1'] = 'Hi'
        vi['line:u01-dl-1'] = 'Chào'
        en['line:u01-rp-1'] = 'Read'
        vi['line:u01-rp-1'] = 'Đọc'
      }),
      'kgiu-d11-forbidden-evidence-all-4',
      [
        'FORBIDDEN_EVIDENCE_MARKUP(u01-p13-dlg)',
        'FORBIDDEN_EVIDENCE_MARKUP(u01-p13-note)',
        'FORBIDDEN_EVIDENCE_MARKUP(u01-p13-rp)',
        'FORBIDDEN_EVIDENCE_MARKUP(u01-p13-wr)',
      ],
    )

    // TOPIK (Book 7, forbidEvidenceHighlight unset) still allows == in dialogue/page-note/reading-passage
    const topikEvidenceOk = writeTopikUnit('topik-evidence-ok', (doc, vi) => {
      doc.pages[0].blocks.push(
        {
          blockId: 'u07-p126-note',
          kind: 'page-note',
          payload: { tone: 'info', body: '==근거==' },
        },
        {
          blockId: 'u07-p126-rp',
          kind: 'reading-passage',
          payload: { paragraphs: [{ lineId: 'u07-rp-1', text: '==문장==' }] },
        },
      )
      vi['line:u07-rp-1'] = 'câu văn'
    })
    runTopik(topikEvidenceOk, 'topik-d11-evidence-still-allowed', null)

    const total = Object.keys(expected).length + 16
    console.log(failed === 0 ? `fixtures OK (${total} cases)` : `${failed} fixture(s) failed`)
    process.exitCode = failed === 0 ? 0 : 1
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
