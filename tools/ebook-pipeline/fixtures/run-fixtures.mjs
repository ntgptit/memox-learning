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
  copyFileSync(join(here, 'synthetic-books.json'), join(workspace, 'books.json'))
  copyFileSync(join(here, 'synthetic-track-map.json'), join(workspace, 'book-3', 'track-map.json'))
  writeFileSync(
    join(workspace, 'book-7', 'track-map.json'),
    JSON.stringify({ tracks: [{ trackKey: 'cd1-track-18', label: 'CD1 TRACK 18', chapter: 7, page: 126, dur_ms: 1000, file: '18.mp3' }] }),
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

    const total = Object.keys(expected).length + 11
    console.log(failed === 0 ? `fixtures OK (${total} cases)` : `${failed} fixture(s) failed`)
    process.exitCode = failed === 0 ? 0 : 1
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
