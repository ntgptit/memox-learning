import assert from 'node:assert/strict'
import { test } from 'node:test'
import { supportAnswer } from './support-rpc-fixture.mjs'
import { clickPath, collectOverflow, fakeSession, fixtureAnswer, PRIMARY_BUTTON_SELECTOR, planTasks, planUnits, rowWarnings, shotName, viewportFor, formatRoute, formatTable, examSeed, inboxSeed, librarySeed, supportSeed, mapPool, parseArgs, rowFailures, systemGlyphs, treeSeed, FIRST_RUN_HINT_KEYS, seenHintKeys } from './verify-screen.mjs'
import { readdirSync, readFileSync } from 'node:fs'

test('parseArgs needs a route that starts with a slash', () => {
  assert.throws(() => parseArgs([]), /--route/)
  assert.throws(() => parseArgs(['--route', 'decks']), /--route/)
  assert.deepEqual(parseArgs(['--route', '/a', '--base', 'http://x/']).base, 'http://x')
})

test('parseArgs rejects unknown options and missing values', () => {
  assert.throws(() => parseArgs(['--route', '/a', '--nope', '1']), /Unknown option/)
  assert.throws(() => parseArgs(['--route']), /Missing value/)
})

test('systemGlyphs counts only fonts that are not web fonts', () => {
  assert.equal(systemGlyphs([{ isCustomFont: true, glyphCount: 30 }, { isCustomFont: false, glyphCount: 4 }]), 4)
  assert.equal(systemGlyphs([{ isCustomFont: true, glyphCount: 30 }]), 0)
})

test('rowFailures lists every problem of a row', () => {
  const clean = { width: 390, mode: 'light', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0 }
  assert.deepEqual(rowFailures(clean), [])
  const bad = { ...clean, xScroll: true, sticksOut: 2, axe: 1, consoleErrors: 1, systemGlyphs: 3 }
  assert.equal(rowFailures(bad).length, 5)
})

test('formatTable prints one line per row plus a header', () => {
  const row = { width: 360, mode: 'dark', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0, diff: '0 px (0.00%)' }
  const lines = formatTable([row]).split('\n')
  assert.equal(lines.length, 2)
  assert.match(lines[1], /360\s+dark\s+no/)
})

test('parseArgs takes the signed-in and seed options', () => {
  const options = parseArgs(['--route', '/decks', '--signed-in', 'yes', '--seed', 'library'])
  assert.equal(options['signed-in'], 'yes')
  assert.equal(options.seed, 'library')
})

test('--rpc-fail fails only the named RPCs of the fixture; the others still answer (a read error beside data)', () => {
  const options = parseArgs(['--route', '/admin/content/media', '--signed-in', 'yes', '--admin', 'yes', '--rpc', 'admin', '--rpc-fail', 'fc_media_get_media_rules'])
  assert.deepEqual(options.rpcFailList, ['fc_media_get_media_rules'])
  assert.equal(fixtureAnswer(options, 'fc_media_get_media_rules', {}, 'data'), undefined)
  assert.ok(fixtureAnswer(options, 'fc_media_list_media_page', { p_limit: 20, p_offset: 0 }, 'data') !== undefined)
  assert.ok(fixtureAnswer(parseArgs(['--route', '/admin/content/media', '--signed-in', 'yes', '--rpc', 'admin']), 'fc_media_get_media_rules', {}, 'data') !== undefined)
  assert.equal(fixtureAnswer(parseArgs(['--route', '/a']), 'fc_media_get_media_rules', {}, 'data'), undefined)
})

test('--rpc-fail needs --rpc and takes only RPCs its fixture answers', () => {
  assert.throws(() => parseArgs(['--route', '/a', '--signed-in', 'yes', '--rpc-fail', 'fc_media_get_media_rules']), /--rpc-fail/)
  assert.throws(() => parseArgs(['--route', '/a', '--signed-in', 'yes', '--rpc', 'admin', '--rpc-fail', 'fc_no_such_rpc']), /fc_no_such_rpc/)
})

test('the fake session is the e2e one: a JWT-shaped token that expires in an hour', () => {
  const session = fakeSession(1_700_000_000_000)
  assert.equal(session.access_token.split('.').length, 3)
  assert.equal(session.expires_at, 1_700_003_600)
  assert.equal(session.user.email, 'offline@example.com')
})

test('the library seed lists the reference rows before the decks and the cards of every deck', () => {
  const statements = librarySeed()
  const order = statements.map(([sql]) => sql.split(' ')[2])
  assert.ok(order.indexOf('languages') < order.indexOf('decks'))
  assert.ok(order.indexOf('srs_boxes') < order.indexOf('card_progress'))
  assert.equal(statements.filter(([sql]) => sql.includes('INTO decks')).length, 4)
  assert.equal(statements.filter(([sql]) => sql.includes('INTO cards')).length, 8)
})

test('the tree seed makes a root three levels deep, an empty root and a hidden sub-deck, with every card in a leaf', () => {
  const statements = treeSeed()
  const decks = statements.filter(([sql]) => sql.includes('INTO decks'))
  assert.equal(decks.length, 8)
  const parentOf = new Map(decks.map(([, values]) => [values[0], values[2]]))
  const cardDecks = new Set(statements.filter(([sql]) => sql.includes('INTO cards')).map(([, values]) => values[2]))
  const hasChildren = new Set([...parentOf.values()].filter((parent) => parent !== null))
  for (const id of cardDecks) assert.ok(!hasChildren.has(id), `${id} holds cards and sub-decks`)
  const depth = (id) => (parentOf.get(id) === null ? 0 : 1 + depth(parentOf.get(id)))
  assert.equal(Math.max(...[...parentOf.keys()].map(depth)), 2)
  assert.equal(decks.filter(([, values]) => values[5] === 1).length, 1)
})

test('parseArgs takes --click, the name of the button to press before measuring', () => {
  assert.equal(parseArgs(['--route', '/decks', '--click', 'Tuỳ chọn danh sách']).click, 'Tuỳ chọn danh sách')
  assert.equal(parseArgs(['--route', '/decks']).click, '')
})

test('parseArgs takes several routes and de-duplicates them', () => {
  const options = parseArgs(['--route', '/a', '--routes', '/b,/a,/c'])
  assert.deepEqual(options.routeList, ['/a', '/b', '/c'])
  assert.equal(options.route, '/a')
  assert.throws(() => parseArgs(['--routes', '/a,b']), /--route/)
})

test('parseArgs defaults keep the full run: the widths 360 and 1440, 1920 for overflow only, both modes, every screenshot, three at a time', () => {
  const options = parseArgs(['--route', '/a'])
  assert.deepEqual(options.widthList, [360, 1440])
  assert.deepEqual(options.overflowWidthList, [1920])
  assert.deepEqual(options.modeList, ['light', 'dark'])
  assert.equal(options.shotsMode, 'all')
  assert.equal(options.parallelism, 3)
  assert.equal(options.compact, false)
})

test('--quick keeps 360 and 1440 with screenshots only on failure; explicit options win', () => {
  const quick = parseArgs(['--route', '/a', '--quick', 'yes'])
  assert.deepEqual(quick.widthList, [360, 1440])
  assert.equal(quick.shotsMode, 'fail')
  assert.equal(quick.compact, true)
  const custom = parseArgs(['--route', '/a', '--quick', 'yes', '--widths', '390', '--modes', 'dark', '--shots', 'none', '--parallel', '5'])
  assert.deepEqual(custom.widthList, [390])
  assert.deepEqual(custom.overflowWidthList, [], 'explicit widths are checked in full and nothing more')
  assert.deepEqual(custom.modeList, ['dark'])
  assert.equal(custom.shotsMode, 'none')
  assert.equal(custom.parallelism, 5)
})

test('parseArgs rejects bad widths, modes, shots and parallel values', () => {
  assert.throws(() => parseArgs(['--route', '/a', '--widths', 'wide']), /--widths/)
  assert.throws(() => parseArgs(['--route', '/a', '--modes', 'sepia']), /--modes/)
  assert.throws(() => parseArgs(['--route', '/a', '--shots', 'some']), /--shots/)
  assert.throws(() => parseArgs(['--route', '/a', '--parallel', '0']), /--parallel/)
})

test('mapPool keeps the order of the items and never runs more than the limit at once', async () => {
  let running = 0
  let peak = 0
  const results = await mapPool([30, 5, 20, 1, 10], 2, async (delay, index) => {
    running += 1
    peak = Math.max(peak, running)
    await new Promise((resolve) => setTimeout(resolve, delay))
    running -= 1
    return index
  })
  assert.deepEqual(results, [0, 1, 2, 3, 4])
  assert.equal(peak, 2)
})

test('formatRoute is one line for a clean route in compact mode and lists only the failing rows otherwise', () => {
  const clean = { width: 390, mode: 'light', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0 }
  const bad = { ...clean, width: 1920, xScroll: true }
  assert.equal(formatRoute('/a', [clean, clean], { compact: true }), 'OK /a (2 rows clean)')
  const text = formatRoute('/a', [clean, bad], { compact: true })
  assert.match(text, /1920\s+light\s+YES/)
  assert.doesNotMatch(text, /390\s+light/)
  assert.match(text, /RESULT: 1 problem/)
  assert.match(formatRoute('/a', [clean], {}), /RESULT: clean/)
})

test('the inbox seed has five rows of the signed-in person: one waiting for an action, one more unread, three read', () => {
  const statements = inboxSeed()
  assert.equal(statements.length, 5)
  for (const [sql, values] of statements) {
    assert.ok(sql.includes('INTO notifications'))
    assert.equal(values[1], '00000000-0000-4000-8000-000000000001')
    assert.doesNotThrow(() => JSON.parse(values[6]))
  }
  const read = statements.filter(([, values]) => values[12] !== null).length
  assert.equal(read, 3)
  assert.equal(statements.filter(([, values]) => values[4] === 1).length, 1)
})

test('the exams seed has one format, two open exams and the asked number of running attempts, the first with 8 answers', () => {
  const count = (statements, table) => statements.filter(([sql]) => sql.includes(`INTO ${table} `)).length
  const one = examSeed()
  assert.equal(count(one, 'exam_formats'), 1)
  assert.equal(count(one, 'exam_versions'), 2)
  assert.equal(count(one, 'exam_scoring_bands'), 4)
  assert.equal(count(one, 'exam_attempts'), 1)
  assert.equal(count(one, 'exam_attempt_answers'), 8)
  for (const [sql, values] of one.filter(([sql]) => sql.includes('INTO exam_versions '))) assert.doesNotThrow(() => JSON.parse(values[values.length - 2]), sql)
  const three = examSeed({ open: 3 })
  assert.equal(count(three, 'exam_attempts'), 3)
  const ids = three.map(([, values]) => values[0])
  assert.equal(new Set(ids).size, ids.length)
})

test('--seed-at needs a route and a seed', () => {
  assert.throws(() => parseArgs(['--route', '/exams', '--seed-at', '/exams']), /needs --seed/)
  assert.equal(parseArgs(['--route', '/exams/attempts/a', '--seed', 'exam-design', '--seed-at', '/exams'])['seed-at'], '/exams')
})

test('the exam-design seed answers with a choice number and grades every closed attempt', async () => {
  const { examDesignSeed, EXAM_DESIGN_IDS } = await import('./exam-design-seed.mjs')
  const statements = examDesignSeed('user', Date.UTC(2026, 11, 2, 11, 41))
  const answers = statements.filter(([sql]) => sql.startsWith('INSERT INTO exam_attempt_answers'))
  assert.ok(answers.every(([, values]) => typeof JSON.parse(values[4]) === 'number'))
  const results = statements.filter(([sql]) => sql.startsWith('INSERT INTO exam_results')).map(([, values]) => [values[0], values[3]])
  assert.deepEqual(results.filter(([id]) => id !== '00000000-0000-4000-8000-0000000e0410'), [[EXAM_DESIGN_IDS.old, 2], [EXAM_DESIGN_IDS.whole, 12], [EXAM_DESIGN_IDS.expired, 4]])
})

test('the exams seed stores an answer as the schema reads it (a choice number, not an object)', () => {
  const answers = examSeed({ open: 1 }).filter(([sql]) => sql.startsWith('INSERT INTO exam_attempt_answers'))
  assert.ok(answers.length > 0)
  assert.ok(answers.every(([, values]) => typeof JSON.parse(values[4]) === 'number'))
})

test('a viewport has the reference height of its width: 360 × 800 phone, 1440 × 900 and 1920 × 1080 desktop, 900 for any other width', () => {
  assert.deepEqual(viewportFor(360), { width: 360, height: 800 })
  assert.deepEqual(viewportFor(1440), { width: 1440, height: 900 })
  assert.deepEqual(viewportFor(1920), { width: 1920, height: 1080 })
  assert.deepEqual(viewportFor(1280), { width: 1280, height: 900 })
})

test('a lab route (/dev/...) is refused: it is not evidence of a real screen', () => {
  assert.throws(() => parseArgs(['--route', '/dev/workbench']), /showcase-coverage/)
  assert.throws(() => parseArgs(['--routes', '/study,/dev/frame']), /showcase-coverage/)
})

test('with a seed the run covers the data and the empty state; --states, --click and --seed-at narrow it to data', () => {
  assert.deepEqual(parseArgs(['--route', '/decks']).stateList, [''])
  assert.deepEqual(parseArgs(['--route', '/decks', '--signed-in', 'yes', '--seed', 'library']).stateList, ['data', 'empty'])
  assert.deepEqual(parseArgs(['--route', '/decks', '--signed-in', 'yes', '--seed', 'library', '--click', 'Menu']).stateList, ['data'])
  assert.deepEqual(parseArgs(['--route', '/exams/attempts/a', '--signed-in', 'yes', '--seed', 'exams', '--seed-at', '/exams']).stateList, ['data'])
  assert.deepEqual(parseArgs(['--route', '/decks', '--signed-in', 'yes', '--seed', 'library', '--states', 'data']).stateList, ['data'])
  assert.throws(() => parseArgs(['--route', '/decks', '--states', 'data,empty']), /--states needs --signed-in yes and --seed/)
  assert.throws(() => parseArgs(['--route', '/decks', '--signed-in', 'yes', '--seed', 'library', '--states', 'full']), /--states must be/)
})

test('a row of a state names it in the table, the problems and the screenshot', () => {
  const clean = { width: 360, mode: 'light', state: 'empty', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0 }
  assert.match(formatTable([clean]).split('\n')[1], /360\s+light\s+empty\s+no/)
  assert.deepEqual(rowFailures({ ...clean, xScroll: true }), ['360 light empty: horizontal scroll'])
  assert.equal(shotName(clean), '360-light-empty.png')
  assert.equal(shotName({ ...clean, state: '' }), '360-light.png')
  assert.doesNotMatch(formatTable([{ ...clean, state: '' }]).split('\n')[0], /state/)
})

test('nearMisses flags siblings whose edges almost line up (1.5 to 8 px apart), never exact or clearly different ones', async () => {
  const { nearMisses } = await import('./verify-screen-geometry.mjs')
  const box = (left, top, width, height, surface = true, label = 'x') => ({ left, top, right: left + width, bottom: top + height, surface, label })
  // Two cards of one row: tops equal, bottoms 4 px apart → one near miss.
  const row = { label: 'grid', children: [box(0, 0, 300, 200, true, 'a'), box(320, 0, 300, 204, true, 'b')] }
  assert.deepEqual(nearMisses([row]).map((miss) => [miss.edge, miss.delta]), [['bottom', 4]])
  // Exact match, or a clear difference (an intended offset), is not a near miss.
  assert.deepEqual(nearMisses([{ label: 'grid', children: [box(0, 0, 300, 200), box(320, 0, 300, 200)] }]), [])
  assert.deepEqual(nearMisses([{ label: 'grid', children: [box(0, 0, 300, 200), box(320, 0, 300, 120)] }]), [])
  // Stacked blocks: a left edge 3 px off is a near miss; a 24 px indent is not.
  const stack = { label: 'column', children: [box(16, 0, 400, 40, false, 'title'), box(19, 48, 400, 40, false, 'text'), box(40, 96, 400, 40, false, 'indent')] }
  assert.deepEqual(nearMisses([stack]).map((miss) => [miss.edge, miss.delta, miss.a, miss.b]), [['left', 3, 'title', 'text']])
  // Text side by side (an icon beside a label) is centred, not edge-aligned: tops and bottoms of non-surfaces in a row are not compared.
  assert.deepEqual(nearMisses([{ label: 'row', children: [box(0, 2, 16, 16, false), box(24, 0, 100, 20, false)] }]), [])
})

test('longLines lists wrapped text whose lines run past the readable measure, and only at desktop widths', async () => {
  const { longLines, MAX_LINE_CHARS } = await import('./verify-screen-geometry.mjs')
  const blocks = [{ label: 'intro', chars: 420, lines: 3 }, { label: 'note', chars: 160, lines: 2 }, { label: 'title', chars: 140, lines: 1 }]
  assert.ok(MAX_LINE_CHARS >= 90)
  assert.deepEqual(longLines(blocks, 1920).map((block) => block.label), ['intro'])
  assert.deepEqual(longLines(blocks, 360), [])
})

test('rowFailures reports near misses and long lines with where they are', () => {
  const row = { width: 1920, mode: 'light', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0,
    nearMisses: [{ group: 'grid', edge: 'bottom', delta: 4, a: 'Card A', b: 'Card B' }], longLines: [{ label: 'Intro', chars: 420, lines: 3 }] }
  const failures = rowFailures(row)
  assert.equal(failures.length, 2)
  assert.match(failures[0], /1 edge\(s\) almost aligned.*bottom 4 px: Card A \/ Card B/)
  assert.match(failures[1], /1 text block\(s\) past .* characters a line.*Intro \(140\)/)
  const [header, line] = formatTable([row]).split('\n')
  assert.match(header, /near miss\s+long lines\s+grid/)
  assert.match(line, /\s1\s+1\s+-\s+-\s+-\s+-\s+-\s+-\s+-\s*$/, "near miss, long lines, grid, covered, error, then the three warning columns and vs main")
})

test('nearMisses: centred siblings are aligned on their centre, and two centred surfaces of a row compare their heights once', async () => {
  const { nearMisses } = await import('./verify-screen-geometry.mjs')
  const box = (left, top, width, height, surface = false, label = 'x') => ({ left, top, right: left + width, bottom: top + height, surface, label })
  // An icon centred above its label (a tab bar item): lefts differ, centres match → no near miss.
  assert.deepEqual(nearMisses([{ label: 'tab', children: [box(42, 0, 24, 24, false, 'icon'), box(36.4, 28, 35.2, 16, false, 'label')] }]), [])
  // Two buttons of one row, centred on the same line, 4 px apart in height → one "height" near miss, not a top and a bottom one.
  const buttons = { label: 'actions', children: [box(0, 0, 120, 44, true, 'primary'), box(130, 2, 120, 40, true, 'secondary')] }
  assert.deepEqual(nearMisses([buttons]).map((miss) => [miss.edge, miss.delta]), [['height', 4]])
})

test('planTasks checks every asked width in full and adds 1920 for overflow only', () => {
  const tasks = planTasks(parseArgs(['--route', '/a', '--modes', 'light']))
  assert.deepEqual(tasks.map(({ width, overflowOnly }) => [width, overflowOnly]), [[360, false], [1440, false], [1920, true]])
  assert.deepEqual(planTasks(parseArgs(['--route', '/a', '--modes', 'light', '--widths', '390'])).map(({ width }) => width), [390])
})

test('an overflow-only row fails only on overflow and prints dashes for what it did not measure', () => {
  const row = { width: 1920, mode: 'light', overflowOnly: true, xScroll: false, sticksOut: 0 }
  assert.deepEqual(rowFailures(row), [])
  assert.deepEqual(rowWarnings(row), [])
  assert.deepEqual(rowFailures({ ...row, xScroll: true }), ['1920 light: horizontal scroll'])
  assert.match(formatTable([row]), /1920\s+light\s+no\s+0\s+-\s+-\s+-/)
})

test('rowWarnings: more than one primary button, text under 14 px, boxes in the first view; warnings never fail a row', () => {
  const row = { width: 360, mode: 'dark', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0, primaries: 2, smallText: 3, smallTextSample: '12px "T2"', boxes: 5 }
  assert.deepEqual(rowFailures(row), [])
  const warnings = rowWarnings(row)
  assert.equal(warnings.length, 3)
  assert.match(warnings[0], /^360 dark: 2 primary buttons/)
  assert.match(warnings[1], /3 text element\(s\) under 14 px/)
  assert.match(warnings[2], /5 box\(es\) with a border or shadow/)
  assert.deepEqual(rowWarnings({ ...row, primaries: 1, smallText: 0, boxes: 0 }), [])
  const text = formatRoute('/a', [row], {})
  assert.match(text, /RESULT: clean/)
  assert.match(text, /WARNINGS \(not failures\): 3/)
  assert.equal(formatRoute('/a', [row], { compact: true }), 'OK /a (1 rows clean, 3 warning(s))')
})

test('the primary button count reads the shadcn Button of components/ui, not an Astryx class (M24, ADR 0006)', () => {
  assert.match(PRIMARY_BUTTON_SELECTOR, /\[data-slot="button"\]\[data-variant="default"\]/)
  assert.doesNotMatch(PRIMARY_BUTTON_SELECTOR, /astryx/)
})

// M24 (24.1t): the fix-loop preset and the full run.
test('--loop yes: 360 and 1440 light, the data state only, no 1920, axe at 360, fonts once a route, viewport shots of failing rows only', () => {
  const loop = parseArgs(['--route', '/decks', '--signed-in', 'yes', '--seed', 'library', '--loop', 'yes'])
  assert.deepEqual(loop.widthList, [360, 1440])
  assert.deepEqual(loop.modeList, ['light'])
  assert.deepEqual(loop.stateList, ['data'])
  assert.deepEqual(loop.overflowWidthList, [])
  assert.deepEqual(loop.axeWidthList, [360])
  assert.equal(loop.fontOncePerRoute, true)
  assert.deepEqual([loop.shotsMode, loop.shotScope, loop.compact], ['fail', 'viewport', true])
})

test('--final yes is the full run, the same as no preset: every width, mode and state, axe and fonts on every full row, full-page shots', () => {
  for (const argv of [['--final', 'yes'], []]) {
    const final = parseArgs(['--route', '/decks', '--signed-in', 'yes', '--seed', 'library', ...argv])
    assert.deepEqual([final.widthList, final.modeList, final.stateList, final.overflowWidthList], [[360, 1440], ['light', 'dark'], ['data', 'empty'], [1920]])
    assert.deepEqual(final.axeWidthList, [360, 1440])
    assert.equal(final.fontOncePerRoute, false)
    assert.deepEqual([final.shotsMode, final.shotScope], ['all', 'full'])
  }
  assert.throws(() => parseArgs(['--route', '/a', '--loop', 'yes', '--final', 'yes']), /--loop or --final/)
})

test('planUnits: one browser context per kind of device and state, each walking its routes, widths and modes on one page', () => {
  const units = planUnits(parseArgs(['--routes', '/a,/b', '--signed-in', 'yes', '--seed', 'library']))
  assert.deepEqual(units.map((unit) => `${unit.device} ${unit.state}`), ['phone data', 'phone empty', 'desktop data', 'desktop empty'])
  const desktopData = units[2]
  assert.deepEqual(desktopData.routes.map((item) => item.route), ['/a', '/b'])
  assert.deepEqual(desktopData.routes[0].rows.map((row) => `${row.width} ${row.mode}${row.overflowOnly ? ' overflow' : ''}`), ['1440 light', '1440 dark', '1920 light overflow', '1920 dark overflow'])
  assert.deepEqual(units[3].routes[0].rows.map((row) => `${row.width} ${row.mode}`), ['1440 light', '1440 dark'], 'overflow rows only in the first state')
  assert.ok(units[0].routes[0].rows.every((row) => row.phone && row.axe && row.fontCheck))
  assert.ok(desktopData.routes[0].rows.filter((row) => row.width === 1440).every((row) => !row.phone && row.axe && row.fontCheck))
})

test('planUnits for --loop: two contexts, axe on the phone row, the font check on the first row of each route only', () => {
  const units = planUnits(parseArgs(['--routes', '/a,/b', '--signed-in', 'yes', '--seed', 'library', '--loop', 'yes']))
  assert.deepEqual(units.map((unit) => `${unit.device} ${unit.state}`), ['phone data', 'desktop data'])
  const flags = (row) => `${row.width} ${row.mode} axe:${row.axe} font:${row.fontCheck} phone:${row.phone}`
  assert.deepEqual(units[0].routes.map((item) => item.rows.map(flags)), [['360 light axe:true font:true phone:true'], ['360 light axe:true font:true phone:true']])
  assert.deepEqual(units[1].routes.map((item) => item.rows.map(flags)), [['1440 light axe:false font:false phone:false'], ['1440 light axe:false font:false phone:false']])
})

test('SC32 at 360: small tap targets and more than four type sizes fail the row; a desktop row has neither', () => {
  const row = { width: 360, mode: 'light', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0, smallTargets: [{ label: 'Đóng', width: 32, height: 32 }], typeSizes: [12, 14, 15, 17, 22] }
  const failures = rowFailures(row)
  assert.equal(failures.length, 2)
  assert.match(failures[0], /^360 light: 1 tap target\(s\) under 44×44 px/)
  assert.match(failures[1], /5 type sizes on the phone/)
  const [header, line] = formatTable([row]).split('\n')
  assert.match(header, /system glyphs\s+tap<44\s+sizes\s+near miss/)
  assert.match(line, /\s0\s+1\s+5\s+-\s+-/)
})

test('clickPath reads --click as one name or a path "button > menu item"', () => {
  assert.deepEqual(clickPath('Tạo đề'), ['Tạo đề'])
  assert.deepEqual(clickPath('Thao tác > Ghép media'), ['Thao tác', 'Ghép media'])
  assert.deepEqual(clickPath(''), [])
})

test('parseArgs takes --rpc teach-exams, classes or admin only with a signed-in run', () => {
  assert.equal(parseArgs(['--route', '/admin', '--signed-in', 'yes', '--admin', 'yes', '--rpc', 'admin']).rpc, 'admin')
  assert.equal(parseArgs(['--route', '/teach/exams', '--signed-in', 'yes', '--rpc', 'teach-exams']).rpc, 'teach-exams')
  assert.equal(parseArgs(['--route', '/classes', '--signed-in', 'yes', '--rpc', 'classes']).rpc, 'classes')
  assert.equal(parseArgs(['--route', '/curated', '--signed-in', 'yes', '--rpc', 'curated']).rpc, 'curated')
  assert.throws(() => parseArgs(['--route', '/classes', '--rpc', 'classes']), /--rpc/)
  assert.throws(() => parseArgs(['--route', '/teach/exams', '--rpc', 'teach-exams']), /--rpc/)
  assert.throws(() => parseArgs(['--route', '/teach/exams', '--signed-in', 'yes', '--rpc', 'other']), /--rpc/)
})

test('the admin fixture answers the dashboard and the accounts reads, and nothing else', async () => {
  const { ADMIN_RPCS, adminAnswer } = await import('./admin-rpc-fixture.mjs')
  const { CONTENT_ANSWERS } = await import('./admin-content-fixture.mjs')
  const { EBOOK_ANSWERS } = await import('./admin-ebooks-fixture.mjs')
  const { STORY_ANSWERS } = await import('./admin-stories-fixture.mjs')
  assert.deepEqual([...ADMIN_RPCS].sort(), [...Object.keys(CONTENT_ANSWERS), ...Object.keys(EBOOK_ANSWERS), ...Object.keys(STORY_ANSWERS),
    'fc_accounts_check_super_admin', 'fc_accounts_get_user', 'fc_accounts_list_role_holders', 'fc_accounts_list_role_permissions', 'fc_accounts_list_roles', 'fc_accounts_list_users', 'fc_admin_get_client_logs_histogram', 'fc_admin_get_dashboard_stats', 'fc_admin_list_audit_logs',
    'fc_admin_list_client_log_accounts', 'fc_admin_list_client_log_issues', 'fc_admin_list_client_logs', 'fc_admin_list_settings', 'fc_admin_set_client_log_issue_status', 'fc_exams_get_authoring', 'fc_exams_get_exam', 'fc_exams_get_exam_report', 'fc_exams_get_exam_version', 'fc_exams_get_my_attempt',
    'fc_exams_get_my_result', 'fc_exams_list_exam_catalogue', 'fc_exams_list_exams_page', 'fc_exams_list_frames_manage', 'fc_exams_list_group_templates', 'fc_exams_list_group_templates_manage', 'fc_exams_list_template_frames', 'fc_exams_list_trials', 'fc_exams_preview_exam', 'fc_organizations_get_org', 'fc_organizations_list_organizations', 'fc_reference_list_catalogue', 'fc_support_list_conversations',
    'fc_support_list_messages', 'fc_support_mark_read', 'fc_wallet_get_user_wallet', 'fc_wallet_list_coin_plans_admin', 'fc_wallet_list_coin_transactions',
  ].sort())
  assert.equal(adminAnswer('fc_wallet_get_user_wallet')[0].balance, 1250)
  const catalogue = adminAnswer('fc_reference_list_catalogue')
  assert.ok(catalogue.languages.some((row) => row.text_direction === 'rtl') && catalogue.languages.some((row) => !row.is_active))
  assert.equal(catalogue.genders.length, 9)
  assert.equal(catalogue.study_games.length, 5)
  assert.ok(catalogue.media_rules.some((rule) => rule.usage === 0) && catalogue.media_rules.some((rule) => rule.usage > 0))
  assert.deepEqual(adminAnswer('fc_reference_list_catalogue', {}, 'empty'), { languages: [], parts_of_speech: [], genders: [], study_games: [], media_rules: [] })
  assert.equal(adminAnswer('fc_wallet_list_coin_transactions', {}, 'empty').length, 0)
  assert.equal(adminAnswer('fc_admin_list_users'), undefined)
  const stats = adminAnswer('fc_admin_get_dashboard_stats')
  assert.equal(stats.daily.length, 30)
  assert.equal(stats.daily.at(-1).day, '2026-12-09')
  const page = adminAnswer('fc_accounts_list_users', { p_offset: 0, p_limit: 20 })
  assert.equal(page[0].total, 132)
  assert.ok(page.some((row) => row.status === 'deactivated') && page.some((row) => row.is_super_admin))
  assert.equal(adminAnswer('fc_accounts_get_user', { p_user: page[0].id })[0].deck_count, 12)
})

test('the admin fixture pages the system exams by search, state and kind, and reads one of them as a system exam (24.2o)', async () => {
  const { ADMIN_EXAM_ID, adminAnswer } = await import('./admin-rpc-fixture.mjs')
  const all = adminAnswer('fc_exams_list_exams_page', { p_offset: 0, p_limit: 20 })
  // Without a state the deleted exam is not listed; the total counts the whole result.
  assert.ok(all.length > 0 && all.every((row) => row.deleted_at === null && row.total === all.length))
  assert.ok(all.some((row) => row.live_version !== null && row.status === 'draft'))
  assert.equal(adminAnswer('fc_exams_list_exams_page', { p_state: 'deleted' }).length, 1)
  assert.ok(adminAnswer('fc_exams_list_exams_page', { p_kind: 'test' }).every((row) => row.kind === 'test'))
  assert.deepEqual(adminAnswer('fc_exams_list_exams_page', { p_search: 'không có đề này' }), [])
  const authoring = adminAnswer('fc_exams_get_authoring', { p_id: ADMIN_EXAM_ID })
  assert.equal(authoring.exam.id, ADMIN_EXAM_ID)
  assert.equal(authoring.exam.personal, false)
  // Its groups come from the frame's templates (the step-by-step flow of SCR-A-QUESTION-GROUP).
  assert.ok(authoring.groups.every((group) => group.template !== undefined && group.template.label !== ''))
  assert.equal(adminAnswer('fc_exams_get_exam', { p_id: ADMIN_EXAM_ID }).exam.id, ADMIN_EXAM_ID)
  // Its report has a live version with answers; another exam has none (the empty report).
  assert.ok(adminAnswer('fc_exams_get_exam_report', { p_exam: ADMIN_EXAM_ID })[0].finished > 0)
  assert.deepEqual(adminAnswer('fc_exams_get_exam_report', { p_exam: 'other' }), [])
  // The report's versions are the exam's versions (same ids), as in real data.
  assert.deepEqual(adminAnswer('fc_exams_get_exam', { p_id: ADMIN_EXAM_ID }).versions.map((one) => one.id), adminAnswer('fc_exams_get_exam_report', { p_exam: ADMIN_EXAM_ID }).map((one) => one.version_id))
  // Its trials, and none for another exam (the empty trials page).
  assert.ok(adminAnswer('fc_exams_list_trials', { p_exam: ADMIN_EXAM_ID }).length > 0)
  assert.deepEqual(adminAnswer('fc_exams_list_trials', { p_exam: 'other' }), [])
})

test('the admin fixture has an exam with no group, a reading group with its passage and picture, and an empty template list (24.2q)', async () => {
  const { ADMIN_EXAM_ID, EMPTY_EXAM_ID, READING_EXAM_ID, adminAnswer } = await import('./admin-rpc-fixture.mjs')
  // SCR-A-EXAM, state empty: an exam created empty is listed and opens with no group; its check counts nothing.
  const empty = adminAnswer('fc_exams_get_authoring', { p_id: EMPTY_EXAM_ID })
  assert.equal(empty.exam.id, EMPTY_EXAM_ID)
  assert.deepEqual(empty.groups, [])
  assert.ok(adminAnswer('fc_exams_list_exams_page', {}).some((row) => row.id === EMPTY_EXAM_ID && row.group_count === 0))
  const emptyDetail = adminAnswer('fc_exams_get_exam', { p_id: EMPTY_EXAM_ID })
  assert.equal(emptyDetail.exam.id, EMPTY_EXAM_ID)
  assert.equal(emptyDetail.check.sections[0].actual_count, 0)
  // A reading group made from a template with a passage and a picture: both filled, one answer missing (so ?write=true opens it).
  const reading = adminAnswer('fc_exams_get_authoring', { p_id: READING_EXAM_ID })
  assert.equal(reading.frame.skill, 'reading')
  const [group] = reading.groups
  assert.ok(group.template.has_passage && group.template.has_passage_image)
  assert.ok(group.body.length > 0 && group.media.kind === 'image')
  assert.ok(group.questions.some((question) => question.correct === null))
  assert.ok(adminAnswer('fc_exams_list_group_templates_manage', {}).some((template) => template.has_passage && template.has_passage_image))
  // The listening exam keeps its groups and versions.
  assert.ok(adminAnswer('fc_exams_get_authoring', { p_id: ADMIN_EXAM_ID }).groups.length > 1)
  assert.ok(adminAnswer('fc_exams_get_exam', { p_id: ADMIN_EXAM_ID }).versions.length > 0)
  // SCR-A-GROUP-TEMPLATES, state empty: no template group; the frames stay (a frame is a record, not the list).
  assert.ok(adminAnswer('fc_exams_list_group_templates_manage', {}, 'data').length > 0)
  assert.deepEqual(adminAnswer('fc_exams_list_group_templates_manage', {}, 'empty'), [])
  assert.ok(adminAnswer('fc_exams_list_template_frames', {}, 'empty').length > 0)
})

test('the profile fixture answers the profile and the picture of Tài khoản, a saved profile in data and none in empty (24.2q)', async () => {
  const { profileAnswer } = await import('./profile-rpc-fixture.mjs')
  assert.equal(profileAnswer('fc_accounts_get_my_profile', {}, 'data').display_name, 'Nguyễn Thị Lan')
  assert.equal(profileAnswer('fc_accounts_get_my_profile', {}, 'empty'), null)
  assert.equal(profileAnswer('fc_accounts_get_my_avatar'), null)
  assert.equal(profileAnswer('fc_accounts_save_my_profile'), undefined)
})

test('--upload puts a file into the open form and checks the data state only', () => {
  const options = parseArgs(['--route', '/admin/content/decks', '--signed-in', 'yes', '--admin', 'yes', '--rpc', 'admin', '--click', 'Nhập bộ thẻ', '--upload', 'scripts/fixtures/tree-import-mixed.csv'])
  assert.equal(options.upload, 'scripts/fixtures/tree-import-mixed.csv')
  assert.deepEqual(options.stateList, ['data'])
})

test('--rpc admin checks the data and the empty state; the admin fixture answers every list empty in the empty state and keeps one record', async () => {
  assert.deepEqual(parseArgs(['--route', '/admin/content/tags', '--signed-in', 'yes', '--admin', 'yes', '--rpc', 'admin']).stateList, ['data', 'empty'])
  assert.deepEqual(parseArgs(['--route', '/admin/content/tags', '--signed-in', 'yes', '--admin', 'yes', '--rpc', 'admin', '--states', 'empty']).stateList, ['empty'])
  assert.deepEqual(parseArgs(['--route', '/teach/exams', '--signed-in', 'yes', '--rpc', 'teach-exams']).stateList, [''])
  const { adminAnswer } = await import('./admin-rpc-fixture.mjs')
  for (const name of ['fc_content_list_content_tags_page', 'fc_content_list_content_sources_page', 'fc_accounts_list_users', 'fc_organizations_list_organizations']) {
    assert.ok(adminAnswer(name, {}, 'data').length > 0, name)
    assert.deepEqual(adminAnswer(name, {}, 'empty'), [], name)
  }
  assert.equal(adminAnswer('fc_admin_get_dashboard_stats', {}, 'empty').daily.length, 30)
})

test('the admin fixture serves the library: tags of every kind and sources of every licence, one archived of each, each row with the total', async () => {
  const { adminAnswer } = await import('./admin-rpc-fixture.mjs')
  const tags = adminAnswer('fc_content_list_content_tags_page', { p_offset: 0, p_limit: 20 })
  assert.deepEqual([...new Set(tags.map((row) => row.kind))].sort(), ['exam', 'level', 'skill', 'topic'])
  assert.ok(tags.some((row) => row.archived) && tags.every((row) => row.total === tags.length))
  const sources = adminAnswer('fc_content_list_content_sources_page', { p_offset: 0, p_limit: 20 })
  assert.deepEqual([...new Set(sources.map((row) => row.license))].sort(), ['licensed', 'self_authored', 'unknown'])
  assert.ok(sources.some((row) => row.archived))
  const media = adminAnswer('fc_media_list_media_page', { p_offset: 0, p_limit: 20 })
  assert.deepEqual([...new Set(media.map((row) => row.kind))].sort(), ['audio', 'document', 'image', 'video'])
  assert.deepEqual([...new Set(media.map((row) => row.status))].sort(), ['draft', 'published'])
  assert.ok(adminAnswer('fc_media_get_media_rules').every((rule) => rule.max_bytes > 0))
  assert.deepEqual(adminAnswer('fc_media_list_media_page', {}, 'empty'), [])
  const { CURATED_DECK_ID, CURATED_ROOT_ID } = await import('./admin-content-fixture.mjs')
  const roots = adminAnswer('fc_content_list_curated_decks_page', { p_offset: 0, p_limit: 20 })
  assert.deepEqual([...new Set(roots.map((row) => row.status))].sort(), ['archived', 'draft', 'published', 'review'])
  const sub = adminAnswer('fc_content_get_curated_deck', { p_id: CURATED_DECK_ID })
  assert.equal(sub.root_id, CURATED_ROOT_ID)
  assert.ok(sub.cards.length > 0)
  assert.deepEqual(adminAnswer('fc_content_get_curated_deck', { p_id: CURATED_DECK_ID }, 'empty').cards, [])
  assert.ok(adminAnswer('table:languages').length >= 2)
})

test('the admin fixture serves the stories: every status and a learnable story with chapters and decks; empty is no story, a story without chapters', async () => {
  const { adminAnswer } = await import('./admin-rpc-fixture.mjs')
  const { STORY_ID } = await import('./admin-stories-fixture.mjs')
  const list = adminAnswer('fc_stories_list_stories_editor', { p_offset: 0, p_limit: 20 })
  assert.deepEqual([...new Set(list.items.map((row) => row.status))].sort(), ['draft', 'hidden', 'published'])
  assert.equal(list.total, list.items.length)
  assert.deepEqual(adminAnswer('fc_stories_list_stories_editor', {}, 'empty'), { total: 0, items: [] })
  const story = adminAnswer('fc_stories_get_story_editor', { p_id: STORY_ID })
  assert.ok(story.chapters.length > 0 && story.decks.length > 0 && story.story.is_learnable)
  assert.deepEqual(adminAnswer('fc_stories_get_story_editor', { p_id: STORY_ID }, 'empty').chapters, [])
  const reports = adminAnswer('fc_stories_list_comment_reports', {})
  assert.ok(reports.some((row) => row.status === 'auto_hidden') && reports.some((row) => row.author_id === null) && reports.some((row) => row.author_banned_until === 'infinity'))
  assert.deepEqual(adminAnswer('fc_stories_list_comment_reports', {}, 'empty'), [])
  const chapter = adminAnswer('fc_stories_get_chapter_editor', { p_id: story.chapters[2].id })
  assert.deepEqual([...new Set(chapter.blocks.map((row) => row.kind))].sort(), ['divider', 'heading', 'image', 'quote', 'text'])
  assert.ok(chapter.blocks.some((row) => row.terms?.some((term) => term.needs_review)))
  assert.deepEqual(adminAnswer('fc_stories_get_chapter_editor', { p_id: story.chapters[2].id }, 'empty').blocks, [])
})

test('the teach-exams fixture answers the reads of the teacher exam screens, one draft exam by its id, and nothing else', async () => {
  const { TEACH_EXAM_ID, TEACH_EXAM_RPCS, teachExamAnswer } = await import('./teach-exam-rpc-fixture.mjs')
  assert.deepEqual([...TEACH_EXAM_RPCS].sort(), [
    'fc_accounts_get_my_capabilities',
    'fc_exams_get_arena_standings',
    'fc_exams_get_authoring',
    'fc_exams_get_exam',
    'fc_exams_get_exam_version',
    'fc_exams_get_my_attempt',
    'fc_exams_get_my_result',
    'fc_exams_list_arena_events',
    'fc_exams_list_my_exams',
    'fc_exams_list_my_writing_submissions',
    'fc_exams_list_trials',
    'fc_exams_list_writing_prompts',
    'fc_exams_preview_exam',
  ])
  assert.equal(teachExamAnswer('fc_exams_publish_exam'), undefined)
  assert.equal(teachExamAnswer('fc_exams_list_my_exams')[0].id, TEACH_EXAM_ID)
  assert.equal(teachExamAnswer('fc_exams_list_writing_prompts').length, 2)
  assert.deepEqual(teachExamAnswer('fc_exams_list_writing_prompts', {}, 'empty'), [])
  assert.equal(teachExamAnswer('fc_exams_list_arena_events').length, 2)
  assert.deepEqual(teachExamAnswer('fc_exams_list_arena_events', {}, 'empty'), [])
  const authoring = teachExamAnswer('fc_exams_get_authoring')
  assert.equal(authoring.exam.personal, true)
  // Numbers run on across the groups, as the server numbers them.
  assert.deepEqual(authoring.groups.flatMap((group) => group.questions.map((question) => question.number)), [1, 2, 3, 4])
  assert.ok(teachExamAnswer('fc_exams_get_exam').check.issues.some((issue) => issue.code === 'answer_missing'))
})

test('the teach-exams fixture gives the trial attempts: the running one with its saved answer, the submitted one graded as the trials list says', async () => {
  const { TEACH_TRIAL_IDS, teachExamAnswer } = await import('./teach-exam-rpc-fixture.mjs')
  const running = teachExamAnswer('fc_exams_get_my_attempt', { p_attempt: TEACH_TRIAL_IDS.running })
  assert.equal(running.attempt.status, 'in_progress')
  assert.equal(running.attempt.trial, true)
  assert.equal(running.answers.length, 1)
  const result = teachExamAnswer('fc_exams_get_my_result', { p_attempt: TEACH_TRIAL_IDS.submitted })
  const listed = teachExamAnswer('fc_exams_list_trials').find((row) => row.attempt_id === TEACH_TRIAL_IDS.submitted)
  assert.equal(result.result.total_score, listed.total_score)
  assert.equal(result.result.correct_count, listed.correct_count)
  assert.equal(result.questions.length, result.result.question_count)
})

test('the support seed has the signed-in person\'s conversation and four messages of it, team and own in turn, all read', () => {
  const [conversation, ...messages] = supportSeed()
  assert.ok(conversation[0].includes('INTO support_conversations'))
  const [conversationId, userId] = conversation[1]
  assert.equal(messages.length, 4)
  assert.deepEqual(messages.map(([, values]) => values[3]), ['agent', 'user', 'agent', 'user'])
  for (const [sql, values] of messages) {
    assert.ok(sql.includes('INTO support_messages'))
    assert.equal(values[1], conversationId)
    assert.equal(values[2], userId)
  }
  const times = messages.map(([, values]) => values[6])
  assert.deepEqual([...times].sort(), times)
  // Both read marks reach the last message: no unread answer, the own message reads "Đã xem".
  assert.equal(conversation[1][5], times.at(-1))
  assert.equal(conversation[1][6], times.at(-1))
})

test('parseArgs takes --rpc support with a signed-in run; the fixture switches the support chat on and answers nothing else', () => {
  assert.equal(parseArgs(['--route', '/help/chat', '--signed-in', 'yes', '--rpc', 'support']).rpc, 'support')
  assert.equal(parseArgs(['--route', '/settings/account', '--signed-in', 'yes', '--seed', 'library', '--rpc', 'profile']).rpc, 'profile')
  assert.throws(() => parseArgs(['--route', '/help/chat', '--rpc', 'support']), /--rpc/)
  assert.throws(() => parseArgs(['--route', '/help/chat', '--signed-in', 'yes', '--rpc', 'nope']), /--rpc/)
  assert.deepEqual(supportAnswer('fc_admin_get_public_settings'), { 'support.enabled': true })
  assert.equal(supportAnswer('fc_support_send_message'), undefined)
})

test('the classes fixture answers the reads of the learner class screens and nothing else', async () => {
  const { CLASS_ID, CLASS_RPCS, classAnswer } = await import('./class-rpc-fixture.mjs')
  for (const name of ['fc_classes_list_my_classes', 'fc_classes_list_my_assignments', 'fc_classes_list_class_roster', 'fc_accounts_get_my_profile']) assert.ok(CLASS_RPCS.includes(name), name)
  assert.equal(classAnswer('fc_classes_leave_class'), undefined)
  assert.equal(classAnswer('fc_classes_list_my_classes')[0].id, CLASS_ID)
  // Every assignment belongs to a class the learner is in, and the sample covers to do, not open, attempts and done (S34, S35).
  const classes = new Set(classAnswer('fc_classes_list_my_classes').map((row) => row.id))
  const mine = classAnswer('fc_classes_list_my_assignments')
  assert.ok(mine.every((row) => classes.has(row.class_id)))
  assert.deepEqual([...new Set(mine.map((row) => row.status))].sort(), ['open', 'scheduled'])
  assert.ok(mine.some((row) => row.counted_attempts > 0 && row.attempts_left === 0))
})

test('the classes fixture gives the teacher classes: one with its code off and one archived (S46)', async () => {
  const { TEACH_CLASS_ID, classAnswer } = await import('./class-rpc-fixture.mjs')
  const teaching = classAnswer('fc_classes_list_my_teaching_classes')
  assert.equal(teaching[0].id, TEACH_CLASS_ID)
  assert.ok(teaching.some((row) => !row.join_code_enabled))
  assert.ok(teaching.some((row) => row.archived_at !== null))
  assert.ok(teaching.every((row) => /^[A-Z0-9]{8}$/.test(row.join_code)))
})

test('the classes fixture gives one class of the teacher: its learners by display name only, its assignments and invite links (S47)', async () => {
  const { TEACH_CLASS_ID, ASSIGNMENT_ID, classAnswer } = await import('./class-rpc-fixture.mjs')
  assert.equal(classAnswer('fc_classes_get_class', { p_class: TEACH_CLASS_ID }).id, TEACH_CLASS_ID)
  const members = classAnswer('fc_classes_list_class_members', { p_class: TEACH_CLASS_ID })
  assert.ok(members.every((row) => Object.keys(row).sort().join() === 'display_name,joined_at,user_id'))
  assert.equal(classAnswer('fc_classes_list_class_assignments', { p_class: TEACH_CLASS_ID })[0].id, ASSIGNMENT_ID)
  assert.ok(classAnswer('fc_classes_list_class_invite_links', { p_class: TEACH_CLASS_ID }).length > 0)
})

test('the classes fixture gives the weak spots of the teacher class in the shape the heatmap reads, and an empty class (S49)', async () => {
  const { TEACH_CLASS_ID, REMEDIATION_ID, CLASS_RPCS, classAnswer } = await import('./class-rpc-fixture.mjs')
  assert.ok(CLASS_RPCS.includes('fc_exams_get_class_weak_spots') && CLASS_RPCS.includes('fc_exams_assign_class_remediation'))
  const spots = classAnswer('fc_exams_get_class_weak_spots', { p_class_id: TEACH_CLASS_ID, p_version_id: null }, 'data')
  assert.equal(spots.classId, TEACH_CLASS_ID)
  assert.equal(Object.keys(spots).sort().join(), 'attemptCount,classId,questions,remediations,studentsNeedingHelp,versionId,versions')
  assert.ok(spots.questions.length > 0 && spots.studentsNeedingHelp.length > 0 && spots.versions.length > 0)
  assert.ok(spots.questions.every((row, index, all) => index === 0 || all[index - 1].wrongRate >= row.wrongRate), 'the most missed first')
  const known = new Set(spots.versions.map((row) => row.versionId))
  assert.ok(spots.questions.every((row) => known.has(row.versionId) && Number.isFinite(row.number)))
  assert.equal(spots.remediations[0].id, REMEDIATION_ID)
  assert.ok(spots.remediations.every((row) => row.questions.map((item) => item.ref).join() === row.questionRefs.join()))
  for (const empty of [classAnswer('fc_exams_get_class_weak_spots', { p_class_id: TEACH_CLASS_ID }, 'empty'), classAnswer('fc_exams_get_class_weak_spots', { p_class_id: 'other' }, 'data')]) {
    assert.deepEqual([empty.attemptCount, empty.questions, empty.studentsNeedingHelp, empty.remediations, empty.versions], [0, [], [], [], []])
  }
  assert.match(classAnswer('fc_exams_assign_class_remediation', {}), /^[0-9a-f-]{36}$/)
})

test('the classes fixture gives the results of an assignment: done, one waiting with its attempt, not started, one who left (S48)', async () => {
  const { ASSIGNMENT_ID, classAnswer } = await import('./class-rpc-fixture.mjs')
  const results = classAnswer('fc_classes_list_assignment_results', { p_assignment: ASSIGNMENT_ID })
  assert.equal(results.assignment.id, ASSIGNMENT_ID)
  const statuses = new Set(results.learners.map((row) => row.status))
  assert.deepEqual([...statuses].sort(), ['done', 'not_started', 'pending'])
  const waiting = results.learners.find((row) => row.status === 'pending')
  assert.ok(waiting.attempts.some((row) => row.assignment_status === 'pending_verification'))
  assert.ok(results.learners.some((row) => !row.in_class))
})

// Line breaks and cut text (24.2k, defect 2026-12-10-responsive-text-wraps-unchecked-between-360-and-1440): the rules, then the probe in a browser.
test('classifyWraps fails broken controls and headings, warns on long-text orphans and names cut on purpose', async () => {
  const { classifyWraps } = await import('./verify-screen-wrap.mjs')
  const line = (overrides) => ({ kind: 'lines', heading: false, text: 'x', chars: 30, lines: 2, lastWords: 2, last: 'a b', where: 'p', ...overrides })
  const { failures, warnings } = classifyWraps({
    wraps: [
      { kind: 'control-wraps', text: 'Lưu thay đổi', where: 'button' },
      { kind: 'split-word', text: 'negotiate', where: 'p' },
      { kind: 'bad-break', text: '18 %', where: 'p' },
      line({ heading: true, text: 'Liên kết không hợp lệ hoặc đã hết hạn', chars: 37, lastWords: 1 }),
      line({ heading: true, text: 'Bộ thẻ của tôi', chars: 14 }),
      line({ text: '6 chương, Sơ cấp 1', chars: 18, lastWords: 1 }),
      line({ text: 'đoạn dài', chars: 300, lines: 6, lastWords: 1 }),
      line({ text: 'không đơn lẻ', chars: 120, lines: 3, lastWords: 3 }),
      line({ heading: true, text: 'Một tiêu đề dài hơn bốn mươi ký tự xuống hai dòng đẹp', chars: 52, lastWords: 3 }),
    ],
    cuts: [
      { kind: 'cut', text: 'Sơ cấp 1', where: 'span slot=badge', control: true },
      { kind: 'cut', text: 'korean_flashcards_TOPIK_II_100', where: 'p', control: false, objectWord: true },
      { kind: 'cut', text: 'negotiate', where: 'p', control: false, objectWord: true },
      { kind: 'cut', text: 'Trung cấp 2', where: 'span', control: true },
    ],
  })
  assert.deepEqual(failures.map((entry) => entry.kind), ['control-wraps', 'split-word', 'bad-break', 'heading-orphan', 'short-heading-wraps', 'orphan', 'control-cut', 'object-word-cut', 'control-cut'])
  assert.deepEqual(warnings.map((entry) => entry.kind), ['orphan', 'name-cut'])
})

test('a name a user typed (data-free-name) that wraps is a warning, but its orphan stays a failure (Lead 2026-12-10, 24.2l)', async () => {
  const { classifyWraps } = await import('./verify-screen-wrap.mjs')
  const line = (fields) => ({ kind: 'lines', heading: true, lines: 2, lastWords: 2, where: 'h1', ...fields })
  const { failures, warnings } = classifyWraps({
    wraps: [
      line({ text: 'Phạm Quốc Tuấn Anh Nguyễn Hoàng', chars: 31, freeName: true }),
      line({ text: 'Trung tâm Hàn ngữ Sao Mai Thủ Đức', chars: 33, freeName: true, lastWords: 1 }),
      line({ text: 'Lịch sử thao tác quản trị', chars: 25, freeName: false }),
      { kind: 'split-word', text: 'Nguyễn', where: 'h1' },
    ],
  })
  assert.deepEqual(warnings.map((entry) => entry.kind), ['name-wraps'])
  assert.deepEqual(failures.map((entry) => entry.kind), ['heading-orphan', 'short-heading-wraps', 'split-word'])
})

test('collectWrapReport marks a heading inside data-free-name', async () => {
  const { collectWrapReport } = await import('./verify-screen-wrap.mjs')
  const { chromium } = (await import('./browser-check.mjs')).requirePlaywright()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px/1.4 sans-serif } h1 { width: 150px; font-size: 22px }</style>
      <h1 data-free-name="">Phạm Quốc Tuấn Anh Hoàng</h1><h1>Lịch sử thao tác quản trị</h1>`)
    const report = await page.evaluate(collectWrapReport)
    assert.deepEqual(report.wraps.filter((entry) => entry.kind === 'lines').map((entry) => entry.freeName), [true, false])
  } finally {
    await browser.close()
  }
})

test('collectWrapReport fails a placeholder wider than its field, not one that fits, a filled field or a textarea whose words fit (Reviewer 24.2l)', async () => {
  const { classifyWraps, collectWrapReport, wrapFailures } = await import('./verify-screen-wrap.mjs')
  const { chromium } = (await import('./browser-check.mjs')).requirePlaywright()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px sans-serif } input, textarea { font: 16px sans-serif; width: 125px; padding: 0 8px; box-sizing: border-box }</style>
      <input id="long" placeholder="Tìm theo tên trung tâm hoặc hiệu trưởng">
      <input id="short" placeholder="Tìm kiếm">
      <input id="filled" placeholder="Tìm theo tên trung tâm hoặc hiệu trưởng" value="Sao Mai">
      <input id="hidden" style="display: none" placeholder="Tìm theo tên trung tâm hoặc hiệu trưởng">
      <textarea id="note" placeholder="Viết trả lời cho người dùng"></textarea>`)
    const report = await page.evaluate(collectWrapReport)
    assert.deepEqual(report.placeholders.map((entry) => [entry.where, entry.text]), [['input', 'Tìm theo tên trung tâm hoặc hiệu trưởng']])
    assert.ok(report.placeholders[0].needW > report.placeholders[0].boxW)
    const { failures } = classifyWraps(report)
    assert.deepEqual(failures.map((entry) => entry.kind), ['placeholder-cut'])
    assert.match(wrapFailures({ wrapFailures: failures })[0], /placeholder-cut "Tìm theo tên trung tâm hoặc hiệu trưởng" \(\d+ px in \d+\)/)
  } finally {
    await browser.close()
  }
})

test('collectWrapReport reads a link marked data-free-name as a name: its wrap warns, a plain link that wraps still fails (Lead 24.2l)', async () => {
  const { classifyWraps, collectWrapReport } = await import('./verify-screen-wrap.mjs')
  const { chromium } = (await import('./browser-check.mjs')).requirePlaywright()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px/1.4 sans-serif } a { display: block; width: 140px }</style>
      <a href="#a" data-free-name="" class="type-item">Phạm Quốc Tuấn Anh Hoàng</a><a href="#b">Xem toàn bộ nhật ký</a>`)
    const { failures, warnings } = classifyWraps(await page.evaluate(collectWrapReport))
    assert.deepEqual(failures.map((entry) => [entry.kind, entry.text]), [['control-wraps', 'Xem toàn bộ nhật ký']])
    assert.deepEqual(warnings.map((entry) => entry.kind), ['name-wraps'])
  } finally {
    await browser.close()
  }
})

// M26 26.10 (UI-A-008): the name of a tag is a FieldLabel holding a span marked data-free-name, so a click on the name ticks the box; a long name wraps
// beside its box. A label whose whole text is such a name is read as text (orphan rules apply); a label the app wrote that wraps still fails.
test('collectWrapReport reads a label whose whole text is a name marked data-free-name as text, not a control: a plain label that wraps still fails', async () => {
  const { classifyWraps, collectWrapReport } = await import('./verify-screen-wrap.mjs')
  const { chromium } = (await import('./browser-check.mjs')).requirePlaywright()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px/1.4 sans-serif } label { display: flex; width: 140px }</style>
      <label for="a"><span data-free-name="">Giao tiếp nơi công sở và họp hành</span></label><input id="a" type="checkbox">
      <label for="b">Cho phép học thử các chương</label><input id="b" type="checkbox">`)
    const { failures, warnings } = classifyWraps(await page.evaluate(collectWrapReport))
    const controls = [...failures, ...warnings].filter((entry) => entry.kind === 'control-wraps')
    assert.deepEqual(controls.map((entry) => entry.text), ['Cho phép học thử các chương'])
  } finally {
    await browser.close()
  }
})

// 2026-12-15: an option of a picker (the account picker of Gán vai trò) shows a typed name over its e-mail; the name wraps so it is read in full, as
// the items of a Select do (24.2z). A name marked data-free-name inside an option is read as a name; an option the app wrote that wraps still fails.
test('collectWrapReport reads a name marked data-free-name inside an option as text, not a control: a plain option that wraps still fails', async () => {
  const { classifyWraps, collectWrapReport } = await import('./verify-screen-wrap.mjs')
  const { chromium } = (await import('./browser-check.mjs')).requirePlaywright()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px/1.4 sans-serif } [role=option] { display: flex; flex-direction: column; width: 140px }</style>
      <div role="listbox"><div role="option"><span data-free-name="">Phạm Quốc Tuấn Anh Hoàng</span><span>an@example.com</span></div>
      <div role="option">Cho phép học thử các chương</div></div>`)
    const { failures, warnings } = classifyWraps(await page.evaluate(collectWrapReport))
    const controls = [...failures, ...warnings].filter((entry) => entry.kind === 'control-wraps')
    assert.deepEqual(controls.map((entry) => entry.text), ['Cho phép học thử các chương'])
    assert.deepEqual(failures.map((entry) => entry.kind), ['control-wraps'])
  } finally {
    await browser.close()
  }
})

test('rowFailures and rowWarnings carry the line-break findings of a row', async () => {
  const clean = { width: 768, mode: 'light', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0 }
  assert.deepEqual(rowFailures({ ...clean, wrapFailures: [], wrapWarnings: [] }), [])
  const failed = rowFailures({ ...clean, wrapFailures: [{ kind: 'control-wraps', text: 'Lưu thay đổi', last: 'đổi', where: 'button' }] })
  assert.equal(failed.length, 1)
  assert.match(failed[0], /768 light: 1 broken line\(s\) or cut control text: control-wraps "Lưu thay đổi"/)
  assert.match(rowWarnings({ ...clean, wrapWarnings: [{ kind: 'name-cut', text: 'korean_flashcards', where: 'p' }] })[0], /name-cut "korean_flashcards"/)
})

test('collectWrapReport finds a wrapped button, an orphan heading and a cut chip, and skips a clamp that fits its width', async () => {
  const { classifyWraps, collectWrapReport } = await import('./verify-screen-wrap.mjs')
  const { chromium } = (await import('./browser-check.mjs')).requirePlaywright()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px/1.4 sans-serif } h1 { width: 180px; font-size: 22px }</style>
      <button style="width:60px">Lưu thay đổi ngay</button>
      <div lang="ko"><span class="type-item" style="display:block;width:110px;word-break:keep-all">※ 다음을 듣고 물음에 답을</span></div>
      <button data-size="row" style="width:120px"><span class="type-item" style="display:block">Có 1 bài giao mới trong lớp Korean 101</span></button>
      <h1>Liên kết không hợp lệ hoặc hết hạn rồi</h1>
      <span data-slot="badge" style="display:inline-block;width:40px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Sơ cấp 1</span>
      <p style="width:200px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;text-overflow:ellipsis">Một đoạn văn bản dài sẽ bị kẹp ở một dòng mà vẫn vừa bề rộng</p>
      <p style="width:320px">Một dòng ngắn vừa đủ.</p>
      <div data-object=""><span data-chip="" style="display:inline-block;width:40px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Trung cấp 2</span>
      <p style="width:30px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">negotiate</p></div>`)
    const { failures, warnings } = classifyWraps(await page.evaluate(collectWrapReport))
    assert.deepEqual([...new Set(failures.map((entry) => entry.kind))].sort(), ['control-cut', 'control-wraps', 'object-word-cut', 'short-heading-wraps'])
    assert.ok(failures.some((entry) => entry.kind === 'control-cut' && entry.text === 'Trung cấp 2'), 'a chip on an object is a control')
    assert.ok(!failures.some((entry) => /^(control-wraps|short-heading-wraps)$/.test(entry.kind) && entry.text.startsWith('Có 1 bài giao')), 'a Button of size row and its title wrap like a row')
    assert.ok(!failures.some((entry) => entry.text.startsWith('※')), 'authored text in another language is content, not a UI heading')
    assert.deepEqual(warnings, [], 'a clamp whose text fits its width is not a cut')
  } finally {
    await browser.close()
  }
})

test('the final run measures 360 and 1440 only, plus 1920 for overflow: no 768 or 1024 (owner 2026-12-11), which --widths still measures in full', () => {
  const widthsOf = (args) => [...new Set(planTasks(parseArgs(args)).map((task) => `${task.width}${task.overflowOnly ? ' overflow' : ''}`))]
  assert.deepEqual(widthsOf(['--route', '/decks', '--final', 'yes']), ['360', '1440', '1920 overflow'])
  assert.deepEqual(widthsOf(['--route', '/decks']), ['360', '1440', '1920 overflow'], 'no preset is the final run')
  assert.deepEqual(widthsOf(['--route', '/decks', '--loop', 'yes']), ['360', '1440'])
  const tablet = planTasks(parseArgs(['--route', '/decks', '--widths', '768,1024']))
  assert.deepEqual([...new Set(tablet.map((task) => `${task.width} ${task.mode} ${task.overflowOnly}`))].sort(), ['1024 dark false', '1024 light false', '768 dark false', '768 light false'], 'explicit widths are measured in full, both modes')
})

// The 8 px grid (owner 2026-12-10: "kẻ grid 8x trên màn hình đã hoàn thành để phát hiện các điểm lệch"): each rule, the exemptions, then the probe in a browser.
test('scaleOf places a value: on 8, off 8 (on 4), a half step, odd or fractional', async () => {
  const { scaleOf } = await import('./verify-screen-grid.mjs')
  assert.deepEqual([0, 1, 2, 4, 6, 7, 8, 9, 12, 13, 15, 16, 35, 10.5].map(scaleOf), ['zero', 'hairline', 'A-half', 'off8', 'A-half', 'A-odd', 'on8', 'A-odd', 'off8', 'A-odd', 'A-odd', 'on8', 'A-odd', 'A-odd'])
})

test('classifyGrid fails A-odd, B, C and D, warns on B-ext, counts A-half, and passes what is on the scale', async () => {
  const { classifyGrid } = await import('./verify-screen-grid.mjs')
  const at = (entry) => ({ tag: 'div', text: '', own: '', part: '', cls: '', box: { x: 0, y: 0, w: 10, h: 10 }, ...entry })
  const kinds = (entries) => {
    const { failures, warnings, halves } = classifyGrid({ entries: entries.map(at), off8: 3 })
    return { failures: failures.map((entry) => `${entry.kind} ${entry.rule}`), warnings: warnings.map((entry) => entry.kind), halves: halves.length }
  }
  assert.deepEqual(kinds([
    { rule: 'value', property: 'column-gap', value: 7 },
    { rule: 'value', property: 'padding-right', value: 15 },
    { rule: 'value', property: 'control-height', value: 35 },
    { rule: 'value', property: 'padding-top', value: 6 },
    { rule: 'value', property: 'radius', value: 22 },
    { rule: 'value', property: 'margin-top', value: 12 },
  ]), { failures: ['A-odd value', 'A-odd value', 'A-odd value'], warnings: [], halves: 1 })
  // B: 1–7 px; a 0.5 px rounding and an 8 px offset (an indent) pass; two surfaces centred on one line are a size step, not a miss.
  assert.deepEqual(kinds([
    { rule: 'stack-left', delta: 4 }, { rule: 'stack-left', delta: 0.5 }, { rule: 'stack-left', delta: 8 },
    { rule: 'ink-left', delta: 6 }, { rule: 'heading-top', delta: 6.4 }, { rule: 'icon-centre', delta: 2 },
    { rule: 'row-top', delta: 4, centreDelta: 0 }, { rule: 'row-top', delta: 4, centreDelta: 4 },
  ]).failures, ['B stack-left', 'B ink-left', 'B heading-top', 'B icon-centre', 'B row-top'])
  // C: gaps of a repeated run differ by more than 1 px.
  assert.deepEqual(kinds([{ rule: 'repeat', gaps: [10, 12], child: 'div' }, { rule: 'repeat', gaps: [8, 8.5, 8], child: 'a' }]).failures, ['C repeat'])
  // D: between groups less than twice inside; a divided list (0 apart), text lines (inside < 12) and one rhythm of sections (equal, ≥ 40) pass.
  assert.deepEqual(kinds([
    { rule: 'groups', outer: 32, inner: 24 }, { rule: 'groups', outer: 24, inner: 24 }, { rule: 'groups', outer: 48, inner: 24 },
    { rule: 'groups', outer: 0, inner: 24 }, { rule: 'groups', outer: 8, inner: 6 }, { rule: 'groups', outer: 56, inner: 56 },
  ]).failures, ['D groups', 'D groups'])
  // B-ext by the icon box: a chevron whose box is on the column but whose stroke sits 6 px in passes.
  assert.deepEqual(kinds([{ rule: 'back', boxDelta: 13, glyphDelta: 19 }, { rule: 'back', boxDelta: 0, glyphDelta: 6 }]), { failures: [], warnings: ['B-ext'], halves: 0 })
})

test('classifyGrid exempts the known deviations by name only, not by a wide selector', async () => {
  const { classifyGrid, GRID_EXEMPTIONS } = await import('./verify-screen-grid.mjs')
  assert.ok(GRID_EXEMPTIONS.every((rule) => rule.id && rule.ref), 'every exemption names itself and its reference')
  const at = (entry) => ({ tag: 'span', text: '', own: '', part: '', cls: '', box: { x: 0, y: 0, w: 10, h: 10 }, rule: 'value', ...entry })
  const { failures, exempt } = classifyGrid({ entries: [
    at({ property: 'radius', value: 13, cls: 'flex size-11 rounded-xl bg-muted' }),
    at({ property: 'radius', value: 13, cls: 'rounded-[13px]' }),
    // A row or a logo that is a link is not a tile (24.2p): rounded-2xl; the admin side bar item keeps 13.
    at({ property: 'radius', value: 13, tag: 'a', cls: 'flex min-h-18 rounded-xl py-3.5' }),
    at({ property: 'radius', value: 13, tag: 'a', own: 'sidebar-menu-button', cls: 'flex h-8 rounded-xl px-3' }),
    // The badge padding is the kit's (24.2p): an odd value fails like anywhere else.
    at({ property: 'padding-left', value: 7, own: 'badge' }),
    at({ property: 'padding-top', value: 3, own: 'switch' }),
  ] })
  assert.deepEqual(exempt.map((entry) => entry.exemption), ['radius-xl-13', 'radius-xl-13', 'switch-thumb-inset'])
  assert.deepEqual(failures.map((entry) => `${entry.property} ${entry.value}`), ['radius 13', 'radius 13', 'padding-left 7'])
})

// Review round 1 of 26.3 (N4): taking dialogFitFailures out of rowFailures left every script test green; a row with a dialog past the viewport fails,
// the same row at 1024 only warns.
test('rowFailures and rowWarnings carry the dialog-fit findings of a row', () => {
  const clean = { width: 360, mode: 'light', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0 }
  const dialogFit = [{ role: 'dialog', label: 'Khoảng ôn', box: { top: -141.6, bottom: 781.6, left: 16, right: 344 }, viewport: { width: 360, height: 640 }, title: { top: -117.6, bottom: -93.6 }, actions: null, above: 141.6, below: 141.6, left: 0, right: 0, bodyShort: 0 }]
  assert.deepEqual(rowFailures({ ...clean, dialogFit: [] }), [])
  const failed = rowFailures({ ...clean, dialogFit })
  assert.equal(failed.length, 1)
  assert.match(failed[0], /360 light: dialog fit: the dialog "Khoảng ôn" \(923 px tall\) runs 142 px above and 142 px below the 360 × 640 viewport/)
  assert.deepEqual(rowFailures({ ...clean, width: 1024, dialogFit }), [])
  assert.match(rowWarnings({ ...clean, width: 1024, dialogFit }).join('\n'), /dialog fit: the dialog "Khoảng ôn"/)
})

test('rowFailures and rowWarnings carry the grid findings of a row', async () => {
  const clean = { width: 1440, mode: 'light', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0 }
  assert.deepEqual(rowFailures({ ...clean, gridFailures: [], gridWarnings: [] }), [])
  const failed = rowFailures({ ...clean, gridFailures: [{ rule: 'value', kind: 'A-odd', property: 'column-gap', value: 7, tag: 'span', own: 'logo', part: '', text: 'MemoX' }] })
  assert.equal(failed.length, 1)
  assert.match(failed[0], /1440 light: 1 grid misalignment\(s\): A-odd column-gap 7 px at span slot=logo "MemoX"/)
  assert.match(rowWarnings({ ...clean, gridWarnings: [{ rule: 'back', kind: 'B-ext', boxDelta: 13, glyphDelta: 19, tag: 'a', text: 'Bộ thẻ' }] })[0], /back-link icon\(s\) off the column: B-ext back-link icon box 13 px, glyph 19 px/)
})

test('collectGridReport measures an odd gap, a near-miss edge, uneven repeats, groups spaced like their parts and a back link', async () => {
  const { classifyGrid, collectGridReport } = await import('./verify-screen-grid.mjs')
  const { chromium } = (await import('./browser-check.mjs')).requirePlaywright()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px/1.5 sans-serif } * { box-sizing: border-box }</style>
      <main style="padding: 16px; display: flex; flex-direction: column; gap: 32px">
        <span id="logo" style="display: flex; gap: 7px"><i style="display:block;width:8px;height:8px;background:#000"></i><b>Logo</b></span>
        <section style="display: flex; flex-direction: column"><h2 style="margin: 0">Title</h2><p style="margin: 0 0 0 4px">Body text</p></section>
        <ul style="display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none"><li style="margin-top: 8px">A</li><li style="margin-top: 8px">B</li><li style="margin-top: 16px">C</li></ul>
        <div id="sheet"><div class="head flex">H</div><div class="rule mt-2.5" style="margin-top: 10px">R</div><div class="question mt-3" style="margin-top: 12px">Q</div></div>
        <div id="groups" style="display: flex; flex-direction: column; gap: 24px"><div style="display: flex; flex-direction: column; gap: 24px"><p style="margin:0">One</p><p style="margin:0">Two</p></div><div style="display: flex; flex-direction: column; gap: 24px"><p style="margin:0">Three</p><p style="margin:0">Four</p></div></div>
        <div><a href="#" style="display: inline-flex; align-items: center; gap: 4px; padding-left: 12px"><svg class="lucide lucide-chevron-left" viewBox="0 0 24 24" width="16" height="16"><path d="m15 18-6-6 6-6" stroke="#000" fill="none"/></svg>Back</a><h1 style="margin: 0">Page</h1></div>
      </main>`)
    const { failures, warnings } = classifyGrid(await page.evaluate(collectGridReport))
    const kinds = new Set(failures.map((entry) => `${entry.kind} ${entry.rule}`))
    assert.ok(kinds.has('A-odd value'), 'the 7 px gap of the logo')
    assert.ok([...kinds].some((kind) => kind.startsWith('B ')), 'the body text 4 px off its title')
    assert.ok(kinds.has('C repeat'), 'list items 8 / 16 px apart')
    assert.equal(failures.filter((entry) => entry.rule === 'repeat').length, 1, 'three unlike divs of a sheet are not a repeated run')
    assert.ok(kinds.has('D groups'), 'groups 24 px apart with 24 px inside')
    assert.ok(warnings.some((entry) => entry.kind === 'B-ext' && entry.boxDelta === 12 && entry.glyphDelta > entry.boxDelta), 'the icon box 12 px in, its stroke further in')
  } finally {
    await browser.close()
  }
})

// Defect 2026-12-10-wrap-probe-tolerance-hid-one-pixel-cut: "negotia…" at 1024 was 141 wide in a 140 box; the +1 tolerance passed it.
test('collectWrapReport counts an ellipsis cut of one pixel', async () => {
  const { classifyWraps, collectWrapReport } = await import('./verify-screen-wrap.mjs')
  const { chromium } = (await import('./browser-check.mjs')).requirePlaywright()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px sans-serif }</style>
      <div data-object=""><p id="word" style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis">negotiate</p></div>`)
    // Box one pixel narrower than the text, as the deck cover at 1024 was (scrollWidth 141, clientWidth 140).
    await page.evaluate(() => {
      const word = document.getElementById('word')
      word.style.width = '1000px'
      const need = word.scrollWidth
      const range = document.createRange()
      range.selectNodeContents(word)
      word.style.width = `${Math.ceil(range.getBoundingClientRect().width) - 1}px`
      return need
    })
    const sizes = await page.evaluate(() => { const word = document.getElementById('word'); return [word.scrollWidth, word.clientWidth] })
    assert.equal(sizes[0] - sizes[1], 1, `the case is a one-pixel cut (${sizes})`)
    const { failures } = classifyWraps(await page.evaluate(collectWrapReport))
    assert.deepEqual(failures.map((entry) => `${entry.kind} ${entry.text}`), ['object-word-cut negotiate'])
  } finally {
    await browser.close()
  }
})

test('the curated fixture answers the library and the preview of its first deck, null for another id, nothing else', async () => {
  const { CURATED_DECK_ID, curatedAnswer } = await import('./curated-rpc-fixture.mjs')
  assert.equal(curatedAnswer('fc_content_list_curated_decks').length, 4)
  assert.equal(curatedAnswer('fc_content_get_curated_deck_preview', { p_id: CURATED_DECK_ID }).cards.length, 6)
  assert.equal(curatedAnswer('fc_content_get_curated_deck_preview', { p_id: 'other' }), null)
  assert.equal(curatedAnswer('fc_accounts_list_my_roles'), undefined)
  // The empty run (M24 P5a): nothing published, so the home page leaves Bộ thẻ mẫu out and /curated shows its empty state (a recipe of
  // docs/screens/route-samples.yaml can draw them).
  assert.deepEqual(curatedAnswer('fc_content_list_curated_decks', {}, 'empty'), [])
  assert.equal(curatedAnswer('fc_content_get_curated_deck_preview', { p_id: CURATED_DECK_ID }, 'empty'), null)
})

test('a run sees the first-run hints as seen unless --hints yes, with the keys the app reads (Lead 24.2t F1)', () => {
  assert.deepEqual(seenHintKeys(parseArgs(['--route', '/decks'])), FIRST_RUN_HINT_KEYS)
  assert.deepEqual(seenHintKeys(parseArgs(['--route', '/decks', '--hints', 'yes'])), [])
  assert.throws(() => parseArgs(['--route', '/decks', '--hints', 'no']), /--hints takes yes/)
  // Both ways: every storage key a useFirstRunHint call of the app reads is in the list, and every key of the list is one of them.
  const src = new URL('../apps/web/src/', import.meta.url)
  const appKeys = readdirSync(src, { recursive: true })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .flatMap((file) => [...readFileSync(new URL(file, src), 'utf8').matchAll(/useFirstRunHint\(\{[^}]*storageKey: '([^']+)'/g)].map((match) => match[1]))
  assert.ok(appKeys.includes('studybloom.recall-hint'), 'the recall hint of use-game-hints.ts is found')
  assert.deepEqual([...FIRST_RUN_HINT_KEYS].sort(), [...new Set(appKeys)].sort())
})

// --routes-file (WP 24.2w): the whole-site run reads the list `ui_inventory routes` generates, one route and its flags a line.
test('routesFileRuns groups the lines by their flags, keeps the first-seen order and skips comments', async () => {
  const { routesFileRuns } = await import('./verify-screen-routes-file.mjs')
  const text = ['# generated', '', '/login', '/study --signed-in yes --seed library', '/register', '/decks --signed-in yes --seed library  '].join('\n')
  assert.deepEqual(routesFileRuns(text, ['--final', 'yes']), [
    ['--final', 'yes', '--routes', '/login,/register'],
    ['--signed-in', 'yes', '--seed', 'library', '--final', 'yes', '--routes', '/study,/decks'],
  ])
})

test('routesFileRuns gives every group its own folder under --out', async () => {
  const { routesFileRuns } = await import('./verify-screen-routes-file.mjs')
  const runs = routesFileRuns('/login\n/study --signed-in yes', ['--out', '/tmp/site'])
  assert.deepEqual(runs.map((argv) => argv[argv.indexOf('--out') + 1]), ['/tmp/site/group-1', '/tmp/site/group-2'])
})

test('a flag value in double quotes keeps its spaces (a state recipe that clicks a button first)', async () => {
  const { routesFileRuns } = await import('./verify-screen-routes-file.mjs')
  assert.deepEqual(routesFileRuns('/settings/account --signed-in yes --rpc profile --click "Sửa hồ sơ" --states data', []), [
    ['--signed-in', 'yes', '--rpc', 'profile', '--click', 'Sửa hồ sơ', '--states', 'data', '--routes', '/settings/account'],
  ])
})

test('every run of routesFileRuns is a valid verify-screen command line', async () => {
  const { routesFileRuns } = await import('./verify-screen-routes-file.mjs')
  const runs = routesFileRuns('/login\n/decks/1 --signed-in yes --seed library --reload yes\n/admin --signed-in yes --admin yes --rpc admin', ['--loop', 'yes'])
  assert.deepEqual(runs.map((argv) => parseArgs(argv).routeList), [['/login'], ['/decks/1'], ['/admin']])
})

test('routesFileRuns refuses a line it cannot pass on safely', async () => {
  const { routesFileRuns } = await import('./verify-screen-routes-file.mjs')
  assert.throws(() => routesFileRuns('decks --signed-in yes', []), /line 1.*start with "\/"/)
  assert.throws(() => routesFileRuns('/a,/b', []), /line 1.*comma/)
  assert.throws(() => routesFileRuns('/a --click "Sửa hồ sơ', []), /line 1.*quote/)
  assert.throws(() => routesFileRuns('# nothing', []), /no route/)
  assert.throws(() => routesFileRuns('/a', ['--route', '/b']), /--routes-file.*--route/)
})

test('every sample id of the generated route list exists in the seed or RPC fixture its flags load (docs/screens/route-samples.yaml)', async () => {
  const { execFileSync } = await import('node:child_process')
  const { RPC_FIXTURES, seedStatements } = await import('./verify-screen.mjs')
  const { ADMIN_RPCS } = await import('./admin-rpc-fixture.mjs')
  const { CLASS_RPCS } = await import('./class-rpc-fixture.mjs')
  const { TEACH_EXAM_RPCS } = await import('./teach-exam-rpc-fixture.mjs')
  const rpcNames = { admin: ADMIN_RPCS, classes: CLASS_RPCS, 'teach-exams': TEACH_EXAM_RPCS, curated: ['fc_content_list_curated_decks'], support: [], profile: [], stories: ['fc_stories_list_comments', 'fc_stories_count_chapter_comments'] }
  const { fileURLToPath } = await import('node:url')
  const { join } = await import('node:path')
  const { commandSpec } = await import('./spawn-command.mjs')
  const root = fileURLToPath(new URL('..', import.meta.url))
  const python = commandSpec('python3', ['-m', 'ui_inventory', '--root', root, 'routes', '--site', 'all', '--format', 'json'])
  const rows = JSON.parse(execFileSync(python.command, python.args, { env: { ...process.env, PYTHONPATH: join(root, 'tools/ui-inventory') }, encoding: 'utf8', shell: python.shell }))
  /** What a run with these flags can show: the seeded rows and every answer of its RPC fixture. */
  const corpus = (flags) => {
    const options = parseArgs([...flags.split(' ').filter((part) => part !== ''), '--route', '/x'])
    const answers = options.rpc === '' ? [] : rpcNames[options.rpc].map((name) => RPC_FIXTURES[options.rpc](name, {}, ''))
    return JSON.stringify([seedStatements(options), answers])
  }
  /** The values a sample path gives the `$params` of its route key: /decks/$deckId/cards/$cardId vs /decks/d2/cards/c2. */
  const params = (key, path) => {
    const split = (text) => text.replace('?', '/?').split(/[/=]/)
    const [keys, values] = [split(key), split(path.replace(/\?write=true$/, ''))]
    return keys.flatMap((part, index) => (part.startsWith('$') ? [values[index]] : []))
  }
  const checked = rows.filter((row) => row.key.includes('$'))
  assert.ok(checked.length > 30, `${checked.length} sampled routes`)
  const missing = checked.flatMap((row) => params(row.key, row.path).filter((value) => !corpus(row.flags).includes(value)).map((value) => `${row.path} (${row.profile}): ${value}`))
  assert.deepEqual(missing, [])
})

test('splitRoutesFileArg takes --routes-file and its value out of the command line', async () => {
  const { splitRoutesFileArg } = await import('./verify-screen-routes-file.mjs')
  assert.equal(splitRoutesFileArg(['--route', '/a']), null)
  assert.deepEqual(splitRoutesFileArg(['--final', 'yes', '--routes-file', 'site.txt', '--parallel', '2']), { file: 'site.txt', rest: ['--final', 'yes', '--parallel', '2'] })
  assert.throws(() => splitRoutesFileArg(['--routes-file']), /Missing value for --routes-file/)
})

test('formatSiteSummary prints one verdict a route and the count of clean routes', async () => {
  const { formatSiteSummary } = await import('./verify-screen-routes-file.mjs')
  const text = formatSiteSummary([{ route: '/study', problems: 0 }, { route: '/admin', problems: 3 }])
  assert.deepEqual(text.split('\n'), ['SITE SUMMARY', '  clean  /study', '  3 problem(s)  /admin', '1/2 routes clean'])
})

test('an error block in the data state fails the row; the empty state only warns; --expect-error yes asks for one (24.2x)', () => {
  const clean = { width: 360, mode: 'light', state: 'data', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0 }
  const errorBlocks = [{ kind: 'alert', text: 'Không mở được lượt làm bài', cover: 0.1 }]
  assert.match(rowFailures({ ...clean, errorBlocks }).join('\n'), /360 light data: the data state shows an error block \(alert\): "Không mở được lượt làm bài"/)
  assert.deepEqual(rowFailures({ ...clean, state: 'empty', errorBlocks }), [])
  assert.match(rowWarnings({ ...clean, state: 'empty', errorBlocks }).join('\n'), /the empty state shows an error block/)
  assert.equal(parseArgs(['--route', '/no-such-page']).expectError, false)
  assert.equal(parseArgs(['--route', '/no-such-page', '--expect-error', 'yes']).expectError, true)
  assert.throws(() => parseArgs(['--route', '/a', '--expect-error', 'no']), /--expect-error takes yes/)
  assert.deepEqual(rowFailures({ ...clean, state: '', expectError: true, errorBlocks: [{ kind: 'not-found', text: '404', cover: 0.3 }] }), [])
  assert.equal(rowFailures({ ...clean, state: '', expectError: true, errorBlocks: [] }).length, 1)
  assert.match(formatTable([{ ...clean, errorBlocks }]).split('\n')[0], /\berror\b/)
})

test('a line of text under a control fails the row and has its own column (24.2x)', () => {
  const row = { width: 360, mode: 'light', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0, coveredText: [{ control: 'Thử lại', text: 'Không tải được. Thử lại sau ít phút.', width: 38, height: 18 }] }
  assert.match(rowFailures(row).join('\n'), /360 light: 1 text line\(s\) under a control .*"Thử lại" over "Không tải được\. Thử lại sau ít phút\."/)
  assert.match(formatTable([row]).split('\n')[0], /\bcovered\b/)
})

test('the value of a Select cut with an ellipsis is the field value (a name a user picked), a warning; a button label cut still fails (24.2z)', async () => {
  const { classifyWraps, collectWrapReport } = await import('./verify-screen-wrap.mjs')
  const { chromium } = (await import('./browser-check.mjs')).requirePlaywright()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 16px sans-serif } .cut { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }</style>
      <button role="combobox" style="display:flex;width:240px;height:52px;align-items:center"><span data-slot="select-value" class="cut" style="flex:1">03. Tính từ và các cụm tính từ thông dụng nhất trong tiếng Anh</span></button>
      <button style="display:flex;width:120px;height:44px"><span class="cut">Tạo bộ thẻ mới từ mẫu có sẵn</span></button>`)
    const { failures, warnings } = classifyWraps(await page.evaluate(collectWrapReport))
    assert.deepEqual(failures.map((entry) => [entry.kind, entry.text.slice(0, 12)]), [['control-cut', 'Tạo bộ thẻ m']])
    assert.deepEqual(warnings.map((entry) => [entry.kind, entry.text.slice(0, 12)]), [['name-cut', '03. Tính từ ']])
  } finally {
    await browser.close()
  }
})

// M24 P0 (docs/process/m24-home-review/README.md §4): every slide of a carousel is a row; new variants warn first, the owner sets when they fail.
test('a slide row carries its slide in the row label and the screenshot name', () => {
  const row = { width: 360, mode: 'light', state: 'data', xScroll: true, sticksOut: 0, slide: 'slide 2/3' }
  assert.deepEqual(rowFailures(row), ['360 light data slide 2/3: horizontal scroll'])
  assert.equal(shotName(row), '360-light-data-slide-2-3.png')
  assert.equal(shotName({ width: 360, mode: 'dark', state: '' }), '360-dark.png')
})

test('a warn-only row lists its failures as warnings and fails nothing', () => {
  const row = { width: 1440, mode: 'dark', state: 'data', xScroll: true, sticksOut: 0, warnOnly: true }
  assert.deepEqual(rowFailures(row), [])
  assert.deepEqual(rowWarnings(row), ['1440 dark data: [warn only] horizontal scroll'])
})

test('--warn-only yes makes every row of the run warn only; slides after the first fail like the first (M24, guards block)', async () => {
  const { SLIDES_WARN_ONLY } = await import('./verify-screen.mjs')
  assert.equal(parseArgs(['--route', '/study', '--warn-only', 'yes']).warnOnly, true)
  assert.equal(parseArgs(['--route', '/study']).warnOnly, false)
  assert.throws(() => parseArgs(['--route', '/study', '--warn-only', 'no']), /--warn-only takes yes/)
  assert.equal(SLIDES_WARN_ONLY, false)
})

// M24 guards block (Lead 2026-12-11): the whole site measured --final on afbabdb1 was 151/151 clean with no [warn only] line, so a later slide fails.
test('a measuring failure on a slide after the first fails that row', async () => {
  const { slideRowOf } = await import('./verify-screen.mjs')
  const slide = slideRowOf({ width: 1440, mode: 'light', state: 'data', xScroll: true, sticksOut: 0, warnOnly: false }, 'slide 2/3')
  assert.equal(slide.slide, 'slide 2/3')
  assert.deepEqual(rowFailures(slide), ['1440 light data slide 2/3: horizontal scroll'])
  assert.deepEqual(rowWarnings(slide).filter((text) => text.includes('[warn only]')), [])
  // --warn-only yes on the run still makes its slides warn only.
  assert.deepEqual(rowFailures(slideRowOf({ width: 360, mode: 'dark', state: 'data', xScroll: true, sticksOut: 0, warnOnly: true }, 'slide 2/2')), [])
})

// Seeds of the home page variants (M24 P0 step 1c): seeds join with "+", a mock attempt and a half-done New Learning session.
test('--seed a+b runs the seeds one after the other; an unknown part is refused', async () => {
  const { seedStatements } = await import('./verify-screen.mjs')
  const options = (seed) => parseArgs(['--route', '/study', '--signed-in', 'yes', '--seed', seed])
  // The rows of a shared lookup table go in once (INSERT OR IGNORE); everything else is the two seeds as they are.
  const plain = (statements) => statements.map(([sql, params]) => [sql.replace(/^(\s*)INSERT OR IGNORE INTO/, '$1INSERT INTO'), params])
  assert.deepEqual(plain(seedStatements(options('library+exams'))), [...librarySeed(), ...examSeed()])
  assert.throws(() => parseArgs(['--route', '/study', '--signed-in', 'yes', '--seed', 'library+nope']), /Unknown seed nope/)
  assert.throws(() => parseArgs(['--route', '/study', '--signed-in', 'yes', '--seed', 'nope']), /Unknown seed nope/)
})

// R2 follow-up (Lead 2026-12-11): the formats row of /exams (S23 band/g2) had one card in every seed, so row-misalign could not measure it.
test('the exams-formats seed adds TOPIK I beside TOPIK II: two formats, each with its levels and a published exam', async () => {
  const { seedStatements } = await import('./verify-screen.mjs')
  const statements = seedStatements(parseArgs(['--route', '/exams', '--signed-in', 'yes', '--seed', 'exams-formats']))
  const formats = statements.filter(([sql]) => sql.startsWith('INSERT INTO exam_formats ')).map(([, params]) => params[3])
  assert.deepEqual(formats, ['TOPIK II (paper)', 'TOPIK I (paper)'])
  const versions = statements.filter(([sql]) => sql.includes('INSERT INTO exam_versions')).map(([, params]) => JSON.parse(params[5]).name)
  assert.deepEqual(versions, ['TOPIK II (paper)', 'TOPIK II (paper)', 'TOPIK I (paper)'])
  const bands = statements.filter(([sql]) => sql.startsWith('INSERT INTO exam_scoring_bands ')).map(([, params]) => `${params[1].slice(-5)}:${params[2]}`)
  assert.deepEqual(bands, ['e0002:3', 'e0002:4', 'e0002:5', 'e0002:6', 'e0012:1', 'e0012:2'])
  // The default exams seed keeps its one format (every recipe measured on it stays as it was).
  assert.equal(seedStatements(parseArgs(['--route', '/exams', '--signed-in', 'yes', '--seed', 'exams'])).filter(([sql]) => sql.startsWith('INSERT INTO exam_formats ')).length, 1)
})

test('the exams-mock seed has one mock attempt in progress with a clock still running, and no practice attempt', async () => {
  const { seedStatements } = await import('./verify-screen.mjs')
  const now = Date.parse('2026-12-11T09:00:00Z')
  const attempts = seedStatements(parseArgs(['--route', '/study', '--signed-in', 'yes', '--seed', 'exams-mock']), now).filter(([sql]) => sql.startsWith('INSERT INTO exam_attempts '))
  assert.equal(attempts.length, 1)
  const [sql, values] = attempts[0]
  assert.match(sql, /'mock'/)
  assert.match(sql, /'in_progress'/)
  const deadline = values.find((value) => typeof value === 'string' && Date.parse(value) > now)
  assert.ok(deadline !== undefined, 'a deadline after now')
})

test('the session seed is one open New Learning session on a deck of the library seed, in the shape of state v4', async () => {
  const { sessionSeed } = await import('./verify-screen.mjs')
  const [[sql, values]] = sessionSeed()
  assert.match(sql, /INSERT INTO study_sessions/)
  assert.match(sql, /'new_learning'/)
  assert.match(sql, /'active'/)
  const state = JSON.parse(values.find((value) => typeof value === 'string' && value.startsWith('{')))
  const libraryCards = librarySeed().filter(([text]) => text.startsWith('INSERT INTO cards ')).map(([, row]) => ({ id: row[0], deck: row[2] }))
  // The checks of features/study/domain/session-state.ts (v4) that a seed could break.
  assert.equal(values.includes(4), true, 'state_schema_version 4')
  assert.equal(state.languagePair, null)
  assert.ok(state.queue.length > 0 && new Set(state.queue).size === state.queue.length)
  assert.ok(state.queue.every((id) => libraryCards.some((card) => card.id === id && card.deck === state.deckId)), 'the queue holds cards of its deck')
  assert.deepEqual(state.steps, ['review', 'match', 'guess', 'recall', 'fill'])
  assert.ok(state.steps.includes(state.currentStep) && state.currentStep !== 'review')
  assert.ok(state.position < state.queue.length)
  assert.deepEqual([state.replayQueue, state.replaying, state.pending, state.learned], [[], false, null, []])
  assert.deepEqual(Object.keys(state).sort(), ['currentStep', 'deckId', 'languagePair', 'learned', 'pending', 'position', 'queue', 'replayQueue', 'replaying', 'results', 'steps'])
})

/**
 * Runs a seed's INSERTs on an empty in-memory SQLite, each table made from the columns the seed writes (id the primary key), so two seeds that put
 * the same row in twice fail here instead of in the browser (defect 2026-12-11-verify-screen-seed-combo-duplicate-rows).
 */
async function runSeedSql(statements) {
  const { DatabaseSync } = await import('node:sqlite')
  const columns = new Map()
  const inserts = []
  for (const [sql, params] of statements) {
    const match = /^\s*INSERT(?:\s+OR\s+\w+)?\s+INTO\s+(\w+)\s*\(([^)]*)\)/i.exec(sql)
    if (match === null) continue
    const set = columns.get(match[1]) ?? new Set()
    for (const column of match[2].split(',')) set.add(column.trim())
    columns.set(match[1], set)
    inserts.push([sql, params ?? []])
  }
  const db = new DatabaseSync(':memory:')
  for (const [table, set] of columns) db.exec(`CREATE TABLE ${table} (${[...set].map((column) => (column === 'id' ? 'id PRIMARY KEY' : column)).join(', ')})`)
  for (const [sql, params] of inserts) db.prepare(sql).run(...params.map((value) => (typeof value === 'boolean' ? Number(value) : value)))
  db.close()
}

test('every pair of seeds either joins without a duplicate row or is refused before the browser opens', async () => {
  const { seedStatements, SEED_ALTERNATIVES } = await import('./verify-screen.mjs')
  const names = ['library', 'tree', 'inbox', 'support', 'stories', 'session', 'exams', 'exams-mock', 'exams-formats', 'exam-design']
  const now = Date.parse('2026-12-11T09:00:00Z')
  const refused = []
  for (let i = 0; i < names.length; i += 1) {
    for (let j = i + 1; j < names.length; j += 1) {
      const seed = `${names[i]}+${names[j]}`
      const alternatives = SEED_ALTERNATIVES.some((group) => group.test(names[i]) && group.test(names[j]))
      if (alternatives) {
        assert.throws(() => seedStatements({ seed }, now), /fill the same rows/, seed)
        refused.push(seed)
        continue
      }
      await assert.doesNotReject(runSeedSql(seedStatements({ seed }, now)), seed)
    }
  }
  assert.deepEqual(refused, ['library+tree', 'exams+exams-mock', 'exams+exams-formats', 'exams+exam-design', 'exams-mock+exams-formats', 'exams-mock+exam-design', 'exams-formats+exam-design'])
})

test('a joined seed puts the rows of a shared lookup table in once; a single seed keeps its plain INSERT', async () => {
  const { seedStatements } = await import('./verify-screen.mjs')
  const joined = seedStatements({ seed: 'library+stories' }).filter(([sql]) => /INTO languages/.test(sql))
  assert.equal(joined.length, 2)
  assert.ok(joined.every(([sql]) => sql.startsWith('INSERT OR IGNORE INTO languages')))
  assert.ok(seedStatements({ seed: 'stories' }).some(([sql]) => sql.startsWith('INSERT INTO languages')))
  await assert.doesNotReject(runSeedSql(seedStatements({ seed: 'library+stories' })))
})

// Horizontal overflow on a phone (defect 2026-12-11-verify-screen-overflow-misses-widened-mobile-viewport): a context with isMobile widens its layout
// viewport to the content, so window.innerWidth grows with the overflow; the measure compares with the width the context was given instead.
test('collectOverflow finds a page 12 px wider than a 360 px phone frame, though isMobile widened innerWidth to the content', async () => {
  const { join, resolve } = await import('node:path')
  const { fileURLToPath } = await import('node:url')
  const root = resolve(fileURLToPath(import.meta.url), '../..')
  const browser = await (await import('./browser-check.mjs')).requirePlaywright().chromium.launch()
  try {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true })
    const page = await context.newPage()
    const html = (wide) => `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><div style="padding:16px"><div style="display:flex;gap:12px"><button style="width:200px;flex:none">Ôn tập ngay</button><button style="width:${wide}px;flex:none">Việc sau</button></div></div></body>`
    await page.setContent(html(143))
    const widened = await page.evaluate(() => window.innerWidth)
    assert.ok(widened > 360, `isMobile widens the layout viewport to the content (innerWidth ${widened}): the reason the old measure saw nothing`)
    const over = await page.evaluate(collectOverflow, { width: 360 })
    assert.equal(over.xScroll, true)
    assert.ok(over.sticksOut >= 1)
    await page.setContent(html(100))
    assert.deepEqual(await page.evaluate(collectOverflow, { width: 360 }), { xScroll: false, sticksOut: 0 }, 'a row that fits stays clean')
  } finally {
    await browser.close()
  }
})

// PR #767 review (M26 26.7): a signed-in route opened without --signed-in landed on the sign-in page and printed RESULT: clean.
test('a row whose page moved off the asked route (a redirect to sign-in) fails, overflow-only rows included', () => {
  const clean = { width: 360, mode: 'light', state: '', xScroll: false, sticksOut: 0, axe: 0, consoleErrors: 0, systemGlyphs: 0 }
  assert.deepEqual(rowFailures({ ...clean, redirect: null }), [])
  assert.match(rowFailures({ ...clean, redirect: { asked: '/study', landed: '/login' } }).join('\n'), /360 light: asked for \/study but the app moved to \/login/)
  assert.equal(rowFailures({ ...clean, width: 1920, overflowOnly: true, redirect: { asked: '/study', landed: '/login' } }).length, 1)
  assert.match(readFileSync(new URL('./verify-screen.mjs', import.meta.url), 'utf8'), /redirect: redirectOf\(route, page\.url\(\)\)/, 'measureRow records where the page ended')
})

test('the fake admin session and the Roles page fixture hold exactly the permissions the seed grants, split by Q7 (P5 5b), roles.manage with admin (P5 5c)', async () => {
  const { adminAnswer, CUSTOM_ROLE_CODE, SUPER_ADMIN_PERMISSIONS } = await import('./admin-rpc-fixture.mjs')
  const migration = (name) => readFileSync(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8')
  const seeded = [...migration('20261213130100_seed_permissions.sql').matchAll(/\('([a-z_]+\.[a-z_.]+)', '([SAET]+)'\)/g)].map((match) => ({ code: match[1], letters: match[2] }))
  const split = [...migration('20261213170000_seed_split_permissions.sql').matchAll(/\('([a-z_]+\.[a-z_.]+)', '([a-z_]+\.[a-z_.]+)'\)/g)]
  const dropped = /delete from public\.permissions where code in \(([^)]*)\)/.exec(migration('20261213170400_drop_split_permissions.sql'))[1]
  const removed = new Set([...dropped.matchAll(/'([^']+)'/g)].map((match) => match[1]))
  const rows = [...seeded, ...split.map((match) => ({ code: match[2], letters: seeded.find((row) => row.code === match[1]).letters }))].filter((row) => !removed.has(row.code))
  const toAdmin = [...migration('20261213180100_seed_admin_roles_manage.sql').matchAll(/\('admin', '([a-z_]+\.[a-z_.]+)'\)/g)].map((match) => match[1])
  assert.deepEqual(toAdmin, ['roles.manage'])
  const held = (letter) => rows.filter((row) => row.letters.includes(letter) || (letter === 'A' && toAdmin.includes(row.code))).map((row) => row.code).sort()
  assert.deepEqual([...SUPER_ADMIN_PERMISSIONS].sort(), held('S'))
  const answer = adminAnswer('fc_accounts_list_role_permissions')
  const custom = answer.roles.find((role) => role.code === CUSTOM_ROLE_CODE).permissions
  assert.deepEqual(Object.fromEntries(answer.roles.map((role) => [role.code, role.permissions])), { super_admin: held('S'), admin: held('A'), editor: held('E'), teacher: held('T'), [CUSTOM_ROLE_CODE]: custom })
  assert.ok(custom.every((code) => held('A').includes(code)), 'an admin covers the custom role, so the Roles page offers Sửa and Xoá')
  assert.match(CUSTOM_ROLE_CODE, /^custom_[0-9a-f]{8}$/)
  assert.equal(answer.permissions.length, 35)
})
