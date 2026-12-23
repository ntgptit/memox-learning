#!/usr/bin/env node
// Checks one route of the running app (docs/runbooks/verify-screen.md): 360 × 800 and 1440 × 900 px × light/dark (and 1920 × 1080 for horizontal overflow only), overflow, axe, Vietnamese/Korean fonts, optional diff with another build:
//   node scripts/verify-screen.mjs --route /study | --routes /a,/b | --routes-file <file> [--loop yes | --final yes] [--quick yes] [--widths 360,1440] [--modes light|dark] [--shots all|fail|none] [--parallel 3] [--base http://localhost:4173] [--main http://localhost:4174] [--out <dir>] [--reload yes] [--signed-in yes] [--admin yes] [--seed library|tree|inbox|stories|support|exams[:<open attempts>]|exam-design[:idle]] [--seed-at /route] [--rpc teach-exams|classes|support|curated|admin|profile] [--click "<button name>[ > <menu item>]"] [--upload <file>] [--states data,empty] [--grid-shots yes] [--hints yes] [--expect-error yes] [--speech fake] [--phone-height 640|800] [--text-size md|xl] [--rpc-fail <rpc,...>]
// For each width x light/dark it saves a screenshot and prints one table: horizontal overflow, elements sticking out of the viewport (a long name
// that does not wrap shows up here), axe (wcag2a/aa, 21aa), console errors, the Vietnamese + Korean font report (glyphs drawn by a system font must be 0), and the
// geometry of scripts/verify-screen-geometry.mjs: sibling edges that almost line up (near miss) and wrapped text past the readable measure at desktop (long lines).
// Warnings, printed apart and never a failure (DESIGN.md rules 3, 4, 5): more than one primary button in the first view, text under 14 px outside charts
// and tab bars, boxes with a border or shadow in the first view.
// With --main it also opens the same route on a build of origin/main and prints the number of differing pixels and writes "main | branch" pair images.
// `--signed-in yes` opens a real screen with the e2e fake session (a stored token, the backend cut) on a build made with VITE_E2E=1; `--seed library` then fills the
// local database (languages, SRS boxes, four decks with cards in every stage) through the e2e hook, so the deck list, a deck and the home show data.
// Presets (M24, WBS 24.1t): `--loop yes` while fixing a screen: 360 and 1440 light, the data state only, no 1920, axe at 360 only, the font check once a
// route, a viewport screenshot of failing rows only. `--final yes` when a screen or a feature is done: the full run (the same as no preset): 360 and 1440,
// light and dark, plus 1920 for overflow; no 768 or 1024 (owner 2026-12-11: "Bỏ luôn 768 và 1024 ở --final từng màn"), `--widths 768,1024` measures them in full.
// `--quick yes` = same two widths, screenshots only for failing rows, a one-line verdict per clean route.
// Speed (scripts/browser-check.mjs): one browser context per kind of device (phone 360; desktop 1440 and 1920) and state, run `--parallel` at a time
// (default 3); on its one page the route is opened and seeded once, then the width changes with setViewportSize and light/dark with emulateMedia. Every
// wait is a condition (fonts, images, nothing busy, the DOM quiet for 250 ms, at most 4 s), never a fixed pause. The backend is cut, WebSockets included.
// With `pnpm check:serve` running, the run first waits until its build is newer than the last edited source.
// The 8 px grid (scripts/verify-screen-grid.mjs) at every measured width: A-odd, B, C, D fail the row; a back-link icon off its column warns.
// A line of text a control is drawn over fails the row (scripts/verify-screen-covered-text.mjs, 24.2x).
// A control or indicator in the colour of its surface, and non-text contrast under 3:1, fail the row (scripts/verify-screen-surface.mjs, M24 P3).
// Before each row is measured the page is walked to its bottom and back (revealLazyBlocks), so blocks that read near the screen have read.
// Dead space inside a block over 96 px (phone) / 128 px (desktop) fails the row (scripts/verify-screen-dead-space.mjs, M24 P1); VERIFY_DEAD_SPACE_LOG=<file.jsonl> logs every run for its histogram.
// An error block (a destructive Alert, a role=alert with text, data-state="error", the 404 page) in the data state fails the row: the run measured an
// error page (scripts/verify-screen-error-state.mjs, 24.2x). `--expect-error yes` is for a route that is an error page on purpose (/no-such-page).
// `--hints yes` shows the first-run hints (the swipe layer of Xem lại, the reading speed tip, the Nhớ lại game's how-to); by default this device has seen them (FIRST_RUN_HINT_KEYS).
// `--grid-shots yes` also saves the viewport with the 8/32 px grid and the failures outlined and numbered (<width>-<mode>[-<state>]-grid.png).
// SC32 (shadcn-rules.md) at a phone width: a tap target under 44 × 44 px or more than four type sizes fails the row (scripts/verify-screen-phone.mjs).
// States: with `--signed-in yes --seed <x>` every width and mode is checked twice, on the seeded data and on the empty account (a seed never reaches the empty
// state); `--states data` keeps one. `--click` and `--seed-at` target a seeded screen, so they check the data state only. A lab route (/dev/...) is refused:
// it is not evidence of a real screen (the /dev page is covered by scripts/showcase-coverage.mjs).
// Dark mode is the OS preference (emulated), which the app follows by default. Needs a running server: `pnpm check:serve` (or `vite preview --outDir dist-e2e`).
import { adminAnswer, SUPER_ADMIN_PERMISSIONS } from './admin-rpc-fixture.mjs'
import { appearanceCacheValue, installTextSize, TEXT_SIZES, textSizeStatements } from './verify-screen-text-size.mjs'
import { watchBuild, applyMode, applyViewport, browserLaunchOptions, contextOptions, cutBackend, deviceOf, pointerMatches, requirePlaywright, revealLazyBlocks, seed as seedDatabase, settle, signIn, viewportFor, waitForCheckServe } from './browser-check.mjs'
import { classAnswer } from './class-rpc-fixture.mjs'
import { curatedAnswer } from './curated-rpc-fixture.mjs'
import { ebooksSeed } from './ebooks-seed.mjs'
import { examDesignSeed } from './exam-design-seed.mjs'
import { profileAnswer } from './profile-rpc-fixture.mjs'
import { supportAnswer } from './support-rpc-fixture.mjs'
import { storiesRpcAnswer, storiesSeed } from './stories-seed.mjs'
import { teachExamAnswer } from './teach-exam-rpc-fixture.mjs'
import { collectGeometry, longLines, MAX_LINE_CHARS, nearMisses, NEAR_MISS_MAX, NEAR_MISS_MIN } from './verify-screen-geometry.mjs'
import { axeScan, collectPhoneMetrics, phoneFailures, smallTargets, typeSizes } from './verify-screen-phone.mjs'
import { classifyWraps, collectWrapReport, wrapFailures, wrapWarnings } from './verify-screen-wrap.mjs'
import { slideLabel, walkCarouselSlides } from './verify-screen-carousel.mjs'
import { formatSiteSummary, routesFileRuns, splitRoutesFileArg } from './verify-screen-routes-file.mjs'
import { FAKE_VOICE_LANGS, installFakeSpeech } from './verify-screen-speech.mjs'
import { collectCoveredText, coveredTextFailures } from './verify-screen-covered-text.mjs'
import { deadSpaceFailures, deadSpaceWarnings, measureDeadSpace } from './verify-screen-dead-space.mjs'
import { foldBudgetFailures, foldBudgetWarnings, measureFoldBudget } from './verify-screen-fold-budget.mjs'
import { measureRaggedActions, raggedActionsFailures, raggedActionsWarnings } from './verify-screen-ragged-actions.mjs'
import { measureOptical, opticalFailures, opticalWarnings } from './verify-screen-optical.mjs'
import { measureRowMisalign, rowMisalignFailures, rowMisalignWarnings } from './verify-screen-row-misalign.mjs'
import { measureSlideSteady, slideSteadyFailures, slideSteadyWarnings } from './verify-screen-slide-steady.mjs'
import { measureStackReturn, runsStackReturn, stackReturnFailures } from './verify-screen-stack-return.mjs'
import { dialogFitFailures, dialogFitWarnings, measureDialogFit } from './verify-screen-dialog-fit.mjs'
import { collectErrorBlocks, errorStateFailures, errorStateWarnings } from './verify-screen-error-state.mjs'
import { redirectFailures, redirectOf } from './verify-screen-redirect.mjs'
import { appLogFailures, logRunId } from './verify-screen-app-logs.mjs'
import { APP_LOG_ALLOW } from './app-log-allow.mjs'
import { measureSurfaces, surfaceFailures, surfaceWarnings } from './verify-screen-surface.mjs'
import { classifyGrid, collectGridReport, drawGridOverlay, gridFailures, gridWarnings, removeGridOverlay } from './verify-screen-grid.mjs'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** `--rpc <name>`: the screens that read the server only get the fixture's answers (scripts/*-rpc-fixture.mjs). */
export const RPC_FIXTURES = { 'teach-exams': teachExamAnswer, classes: classAnswer, support: supportAnswer, curated: curatedAnswer, admin: adminAnswer, profile: profileAnswer, stories: storiesRpcAnswer }

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// Reference viewports (owner 2026-12-09): a 360 px phone and a 1440 × 900 desktop, checked in full; 1920 × 1080 only for horizontal overflow.
// Another width keeps a 900 px tall window.
export const VIEWPORTS = [360, 1440]
export const OVERFLOW_ONLY_VIEWPORTS = [1920]
export { viewportFor }
/** Text smaller than this outside charts and tab bars is a warning (DESIGN.md: 14 px secondary text, 12 px only on chart labels and tab bars). */
export const MIN_TEXT_PX = 14
/** The filled (primary) button of DESIGN.md rule 3: the default variant of the shadcn Button in components/ui, or any control marked as the primary action. */
export const PRIMARY_BUTTON_SELECTOR = '[data-slot="button"][data-variant="default"], [data-primary-action]'

export const MODES = ['light', 'dark']
const VI_PROBE = 'Tiếng Việt: ẩn, ếch, nghiêng, đường, Bộ thẻ, ơ ư ă â ê ô đ'
const KO_PROBE = '한국어: 안녕하세요, 단어장, 공부하다'

/**
 * The device flags of the first-run hints (features/study/hooks/use-review-swipe-hint.ts, use-speech-rate-hint.ts): a device flag counts as seen, so a
 * run measures the page under the hint, not the hint. `--hints yes` leaves them unset to measure the hint itself (Lead 24.2t F1).
 */
export const FIRST_RUN_HINT_KEYS = ['studybloom.review-swipe-hint', 'studybloom.speech-rate-hint', 'studybloom.recall-hint']

/** The device flags a run sets before the app starts: none with `--hints yes`. */
export function seenHintKeys(options) {
  return options.hints === '' ? FIRST_RUN_HINT_KEYS : []
}

const SHOTS = ['all', 'fail', 'none']
const STATES = ['data', 'empty']

/** Splits "a,b,c" into trimmed, non-empty items. */
function splitList(text) {
  return text.split(',').map((item) => item.trim()).filter((item) => item !== '')
}

export function parseArgs(argv) {
  const options = { route: '', routes: '', base: 'http://localhost:4173', main: '', out: '', 'signed-in': '', admin: '', seed: '', rpc: '', reload: '', 'seed-at': '', click: '', upload: '', states: '', widths: '', modes: '', shots: '', parallel: '', quick: '', loop: '', final: '', 'grid-shots': '', hints: '', 'expect-error': '', speech: '', 'warn-only': '', 'phone-height': '', 'text-size': '', 'rpc-fail': '' }
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index]
    const value = argv[index + 1]
    if (!flag.startsWith('--') || !(flag.slice(2) in options)) throw new Error(`Unknown option ${flag}`)
    if (value === undefined || value.startsWith('--')) throw new Error(`Missing value for ${flag}`)
    options[flag.slice(2)] = value
  }
  // `--route /a` (one) or `--routes /a,/b,/c` (several, one browser, one table); the first route is also kept in `route` for the single-route callers.
  const routes = [...(options.route === '' ? [] : [options.route]), ...splitList(options.routes)]
  if (routes.length === 0 || routes.some((route) => !route.startsWith('/'))) throw new Error('--route (or --routes a,b) must start with "/", e.g. --route /study')
  if (options.seed !== '') seedParts(options.seed)
  if (options['seed-at'] !== '' && (!options['seed-at'].startsWith('/') || options.seed === '')) throw new Error('--seed-at takes a route ("/exams") and needs --seed')
  if (options.hints !== '' && options.hints !== 'yes') throw new Error('--hints takes yes (show the first-run hints)')
  if (options.speech !== '' && options.speech !== 'fake') throw new Error('--speech takes fake (a silent voice for every seeded language: headless Chromium has none)')
  if (options['warn-only'] !== '' && options['warn-only'] !== 'yes') throw new Error('--warn-only takes yes (every failure of the run is listed as a warning)')
  // R2-0: `--phone-height 640` measures a phone width at the fold of a small phone (default 800); `--text-size xl` as a learner who chose "Rất lớn".
  if (options['phone-height'] !== '' && !['640', '800'].includes(options['phone-height'])) throw new Error('--phone-height takes 640 or 800 (the height of a phone width)')
  if (options['text-size'] !== '' && !TEXT_SIZES.includes(options['text-size'])) throw new Error('--text-size takes md or xl (the interface text size of Settings → Appearance)')
  if (options['expect-error'] !== '' && options['expect-error'] !== 'yes') throw new Error('--expect-error takes yes (the route is an error page on purpose, e.g. /no-such-page)')
  if (options.rpc !== '' && (!(options.rpc in RPC_FIXTURES) || options['signed-in'] === '')) throw new Error('--rpc takes teach-exams, classes, support, curated, admin or profile and needs --signed-in yes')
  // `--rpc-fail a,b`: those RPCs of the --rpc fixture fail as offline while the others answer (a read error beside data: the file rules of Media).
  const rpcFailList = splitList(options['rpc-fail'])
  if (rpcFailList.length > 0 && options.rpc === '') throw new Error('--rpc-fail needs --rpc (it fails RPCs the fixture would answer)')
  for (const name of rpcFailList) if (RPC_FIXTURES[options.rpc](name, {}, 'data') === undefined) throw new Error(`--rpc-fail: the ${options.rpc} fixture does not answer ${name}`)
  options.rpcFailList = rpcFailList
  if (routes.some((route) => route.startsWith('/dev/'))) throw new Error('A lab route (/dev/...) is not evidence of a real screen: check the real route; /dev is covered by scripts/showcase-coverage.mjs')
  options.route = routes[0]
  options.routeList = [...new Set(routes)]
  options.base = options.base.replace(/\/$/, '')
  options.main = options.main.replace(/\/$/, '')
  // `--quick yes`: a compact run. The same reference widths, both modes, screenshots only for rows that fail, a one-line result for a clean route.
  // `--loop yes`: the fix loop (see the head of the file). `--final yes`: the full run, the default.
  if (options.loop !== '' && options.final !== '') throw new Error('Pick one preset: --loop or --final')
  const loop = options.loop !== ''
  const quick = options.quick !== '' || loop
  const widths = options.widths === '' ? VIEWPORTS : splitList(options.widths).map(Number)
  if (widths.length === 0 || widths.some((width) => !Number.isInteger(width) || width < 200 || width > 4000)) throw new Error('--widths must be a comma list of pixel widths, e.g. --widths 360,1440')
  const modes = options.modes === '' ? (loop ? ['light'] : MODES) : splitList(options.modes)
  if (modes.length === 0 || modes.some((mode) => !MODES.includes(mode))) throw new Error('--modes must be light, dark or light,dark')
  const shots = options.shots === '' ? (quick ? 'fail' : 'all') : options.shots
  if (!SHOTS.includes(shots)) throw new Error('--shots must be all, fail or none')
  const parallel = options.parallel === '' ? 3 : Number(options.parallel)
  if (!Number.isInteger(parallel) || parallel < 1 || parallel > 8) throw new Error('--parallel must be a whole number from 1 to 8')
  // Explicit widths are checked in full and nothing more; the default run adds 1920 for horizontal overflow only, the loop does not.
  const overflowWidths = options.widths === '' && !loop ? OVERFLOW_ONLY_VIEWPORTS : []
  const states = loop && options.states === '' ? stateList(options).slice(0, 1) : stateList(options)
  // The loop runs axe at the phone width only (the rules axe checks rarely differ between widths) and the font check once a route.
  const axeWidths = loop ? widths.filter((width) => deviceOf(width) === 'phone') : widths
  Object.assign(options, { phoneHeight: options['phone-height'] === '' ? 800 : Number(options['phone-height']), textSize: options['text-size'] })
  Object.assign(options, { warnOnly: options['warn-only'] !== '', expectError: options['expect-error'] !== '', widthList: widths, overflowWidthList: overflowWidths, modeList: modes, stateList: states, shotsMode: shots, shotScope: loop ? 'viewport' : 'full', parallelism: parallel, compact: quick, axeWidthList: axeWidths, fontOncePerRoute: loop })
  return options
}

/** The fixture's answer to an RPC of the run: none without `--rpc`, none for an RPC of `--rpc-fail` (the call is then cut as offline). */
export function fixtureAnswer(options, name, body, state) {
  if (options.rpc === '' || options.rpcFailList.includes(name)) return undefined
  return RPC_FIXTURES[options.rpc](name, body, state)
}

/** The names `--click` clicks in turn: "A > B" is A then B; empty: none. */
export function clickPath(click) {
  return click.split(' > ').map((name) => name.trim()).filter((name) => name !== '')
}

/** The states to check: '' (one run as asked) without a seed; data and empty with one, data only when a click or a seed route aims at seeded content. */
function stateList(options) {
  // `--rpc admin` is a seed of its own: the admin pages read the server only, and its fixture answers every list empty in the empty state.
  const seeded = options['signed-in'] !== '' && (options.seed !== '' || options.rpc === 'admin')
  if (options.states === '') return !seeded ? [''] : options.click !== '' || options.upload !== '' || options['seed-at'] !== '' ? ['data'] : STATES
  if (!seeded) throw new Error('--states needs --signed-in yes and --seed (or --rpc admin)')
  const states = splitList(options.states)
  if (states.length === 0 || states.some((state) => !STATES.includes(state))) throw new Error('--states must be data, empty or data,empty')
  return states
}

/** File name of a row's screenshot: width, mode and the state when there is one. */
export function shotName(row) {
  return `${row.width}-${row.mode}${row.state ? `-${row.state}` : ''}${row.slide ? `-${row.slide.replace(/[^a-z0-9]+/gi, '-')}` : ''}.png`
}

/** Runs `task(item)` for every item with at most `limit` at once; results keep the order of `items`. */
export async function mapPool(items, limit, task) {
  const results = new Array(items.length)
  let next = 0
  const worker = async () => {
    for (let index = next++; index < items.length; index = next++) results[index] = await task(items[index], index)
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

/** One block per route: a one-line verdict for a clean route in compact mode, otherwise the full table, then the problems. */
export function formatRoute(route, rows, { compact = false, out = '' } = {}) {
  const failures = rows.flatMap(rowFailures)
  const warnings = rows.flatMap(rowWarnings)
  if (failures.length === 0 && compact) return `OK ${route} (${rows.length} rows clean${warnings.length === 0 ? '' : `, ${warnings.length} warning(s)`})`
  const head = `route ${route}${out === '' ? '' : `   images: ${out}`}`
  const body = compact ? formatTable(rows.filter((row) => rowFailures(row).length > 0)) : formatTable(rows)
  const result = failures.length === 0 ? 'RESULT: clean' : `RESULT: ${failures.length} problem(s)\n  ${failures.join('\n  ')}`
  return `${head}\n${body}\n${result}${warnings.length === 0 ? '' : `\nWARNINGS (not failures): ${warnings.length}\n  ${warnings.join('\n  ')}`}`
}

/** Glyphs the engine drew with a system font, from `CSS.getPlatformFontsForNode` results. */
export function systemGlyphs(fonts) {
  return fonts.filter((font) => !font.isCustomFont).reduce((sum, font) => sum + font.glyphCount, 0)
}

export function formatTable(rows) {
  const withState = rows.some((row) => row.state)
  const withSlide = rows.some((row) => row.slide)
  const header = ['viewport', 'mode', ...(withState ? ['state'] : []), ...(withSlide ? ['slide'] : []), 'x-scroll', 'sticks out', 'axe', 'console', 'app-log', 'system glyphs', 'tap<44', 'sizes', 'near miss', 'long lines', 'grid', 'covered', 'error', 'primary', 'text<14', 'boxes', 'vs main']
  const cell = (value) => (value === undefined ? '-' : `${value}`)
  const lines = rows.map((row) => [`${row.width}`, row.mode, ...(withState ? [row.state || '-'] : []), ...(withSlide ? [row.slide || '1'] : []), row.xScroll ? 'YES' : 'no', `${row.sticksOut}`, cell(row.axe), cell(row.consoleErrors), cell(row.appLogs), cell(row.systemGlyphs), cell(row.smallTargets?.length), cell(row.typeSizes?.length), cell(row.nearMisses?.length), cell(row.longLines?.length), cell(row.gridFailures?.length), cell(row.coveredText?.length), cell(row.errorBlocks?.length), cell(row.primaries), cell(row.smallText), cell(row.boxes), row.diff ?? '-'])
  const widths = header.map((title, column) => Math.max(title.length, ...lines.map((line) => line[column].length)))
  const render = (cells) => cells.map((cell, column) => cell.padEnd(widths[column])).join('  ')
  return [render(header), ...lines.map(render)].join('\n')
}

/** The label of a row in a failure or warning line: width, mode, then the state and the carousel slide when there is one. */
function rowLabel(row) {
  return `${row.width} ${row.mode}${row.state ? ` ${row.state}` : ''}${row.slide ? ` ${row.slide}` : ''}`
}

/**
 * Whether slides after the first of a carousel (scripts/verify-screen-carousel.mjs) only warn. They warned for the first pass of M24 P0; the Lead set
 * the thresholds from the spread (the owner let the Lead settle them, 2026-12-11) and turned this off once the whole site measured --final was
 * 151/151 clean with no [warn only] line (docs/process/m24-home-review/README.md §4 step 4). A later slide now fails like the first.
 */
export const SLIDES_WARN_ONLY = false

/** The row of a later carousel slide: the measured row with its slide label, warn only when SLIDES_WARN_ONLY or the run's --warn-only says so. */
export function slideRowOf(measured, slide) {
  return { ...measured, slide, ...(SLIDES_WARN_ONLY ? { warnOnly: true } : {}) }
}

/** A row passes when nothing overflows, axe is clean, no console error, no glyph falls back to a system font, no edges almost line up and no line runs too long. */
export function rowFailures(row) {
  return row.warnOnly ? [] : measuredFailures(row).map((text) => `${rowLabel(row)}: ${text}`)
}

/** Everything a row measured that fails it, without the label (a warn-only row lists the same as warnings). */
function measuredFailures(row) {
  const failures = [...redirectFailures(row)]
  if (row.xScroll) failures.push('horizontal scroll')
  if (row.sticksOut > 0) failures.push(`${row.sticksOut} element(s) outside the viewport`)
  if (row.axe > 0) failures.push(`${row.axe} axe violation(s)${row.axeIds ? ` (${row.axeIds})` : ''}`)
  if (row.consoleErrors > 0) failures.push(`${row.consoleErrors} console error(s)${row.consoleText ? `: ${row.consoleText}` : ''}`)
  if (row.appLogs > 0) failures.push(`${row.appLogs} app warning(s) (scripts/app-log-allow.mjs)${row.appLogText ? `: ${row.appLogText}` : ''}`)
  if (row.systemGlyphs > 0) failures.push(`${row.systemGlyphs} glyph(s) in a system font`)
  if (row.nearMisses?.length > 0) failures.push(`${row.nearMisses.length} edge(s) almost aligned (${NEAR_MISS_MIN}–${NEAR_MISS_MAX} px apart): ${row.nearMisses.slice(0, 3).map((miss) => `${miss.edge} ${miss.delta} px: ${miss.a} / ${miss.b}`).join('; ')}`)
  if (row.longLines?.length > 0) failures.push(`${row.longLines.length} text block(s) past ${MAX_LINE_CHARS} characters a line: ${row.longLines.slice(0, 3).map((block) => `${block.label} (${Math.round(block.chars / block.lines)})`).join('; ')}`)
  failures.push(...phoneFailures(row))
  failures.push(...wrapFailures(row))
  failures.push(...gridFailures(row))
  failures.push(...coveredTextFailures(row))
  failures.push(...deadSpaceFailures(row))
  failures.push(...foldBudgetFailures(row), ...rowMisalignFailures(row), ...raggedActionsFailures(row))
  failures.push(...slideSteadyFailures(row), ...dialogFitFailures(row), ...stackReturnFailures(row))
  failures.push(...errorStateFailures(row))
  failures.push(...surfaceFailures(row), ...opticalFailures(row))
  return failures
}

/** Warnings of a row (DESIGN.md rules 3, 4, 5): shown after the result, never a failure. An overflow-only row measures none of them. */
export function rowWarnings(row) {
  const warnings = []
  if (row.primaries > 1) warnings.push(`${row.primaries} primary buttons in the first view (DESIGN.md rule 3: one filled button)`)
  if (row.smallText > 0) warnings.push(`${row.smallText} text element(s) under ${MIN_TEXT_PX} px outside charts and tab bars${row.smallTextSample ? ` (${row.smallTextSample})` : ''}`)
  if (row.boxes > 0) warnings.push(`${row.boxes} box(es) with a border or shadow in the first view (DESIGN.md rule 4: group by spacing first)`)
  warnings.push(...wrapWarnings(row))
  warnings.push(...gridWarnings(row))
  warnings.push(...deadSpaceWarnings(row))
  warnings.push(...foldBudgetWarnings(row), ...rowMisalignWarnings(row), ...raggedActionsWarnings(row))
  warnings.push(...slideSteadyWarnings(row), ...dialogFitWarnings(row))
  warnings.push(...errorStateWarnings(row))
  warnings.push(...surfaceWarnings(row), ...opticalWarnings(row))
  if (row.warnOnly) warnings.unshift(...measuredFailures(row).map((text) => `[warn only] ${text}`))
  return warnings.map((text) => `${rowLabel(row)}: ${text}`)
}

/** One task per route × width × mode × state; the overflow-only widths add one task per route and mode (no state: overflow does not depend on the seed). */
export function planTasks(options) {
  const full = options.routeList.flatMap((route) => options.widthList.flatMap((width) => options.modeList.flatMap((mode) => options.stateList.map((state) => ({ route, width, mode, state, overflowOnly: false })))))
  const overflow = options.routeList.flatMap((route) => (options.overflowWidthList ?? []).filter((width) => !options.widthList.includes(width)).flatMap((width) => options.modeList.map((mode) => ({ route, width, mode, state: options.stateList[0], overflowOnly: true }))))
  return [...full, ...overflow]
}

/**
 * The run as browser contexts: one unit per kind of device (phone first) and state, each walking its routes on one page; a route's rows go by width,
 * then mode. A row says what it measures: axe (its width is in axeWidthList), the font check (every full row, or the first of the route with
 * fontOncePerRoute) and the SC32 phone metrics (a phone width).
 */
export function planUnits(options) {
  const tasks = planTasks(options).sort((a, b) => a.width - b.width || options.modeList.indexOf(a.mode) - options.modeList.indexOf(b.mode))
  const fontChecked = new Set()
  const units = []
  for (const device of ['phone', 'desktop']) {
    for (const state of options.stateList) {
      const routes = []
      for (const route of options.routeList) {
        const rows = tasks.filter((task) => task.route === route && task.state === state && deviceOf(task.width) === device).map(({ width, mode, overflowOnly }) => {
          const full = !overflowOnly
          const fontCheck = full && (!options.fontOncePerRoute || !fontChecked.has(route))
          if (fontCheck) fontChecked.add(route)
          return { width, mode, overflowOnly, axe: full && (options.axeWidthList ?? options.widthList).includes(width), fontCheck, phone: full && device === 'phone' }
        })
        if (rows.length > 0) routes.push({ route, rows })
      }
      if (routes.length > 0) units.push({ device, state, routes })
    }
  }
  return units
}

const USER_ID = '00000000-0000-4000-8000-000000000001'
const SESSION_KEY = 'sb-zrzibcjffwozemjlmdcp-auth-token'

/** The stored session of the e2e fake sign-in (same shape as apps/web/e2e/support.ts). */
export function fakeSession(now = Date.now(), admin = false) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const expiresAt = Math.floor(now / 1000) + 3600
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: USER_ID, exp: expiresAt, role: 'authenticated' })}.signature`
  return { access_token: token, refresh_token: 'refresh', token_type: 'bearer', expires_in: 3600, expires_at: expiresAt, user: { id: USER_ID, email: 'offline@example.com', aud: 'authenticated', app_metadata: admin ? { role: 'admin' } : {}, user_metadata: {} } }
}

/** SQL of the `library` seed: the reference rows, then four decks with a few cards each (new, due, learning, learned). Ids are fixed so a route can name a deck. */
export function librarySeed() {
  const DAY = 86_400_000
  const stamp = '2026-01-01T00:00:00.000Z'
  const statements = [
    ["INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'en', 'English', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')", []],
    ["INSERT INTO study_games (id, code, sort_order) VALUES ('1','review',1),('2','match',2),('3','guess',3),('4','recall',4),('5','fill',5)", []],
  ]
  ;[0, 1, 2, 3, 4, 5, 6, 7, 100].forEach((position, index) => {
    const interval = position >= 1 && position <= 7 ? [1, 2, 3, 7, 14, 30, 90][position - 1] * DAY : 0
    statements.push(["INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'move_to_first_box', ?, ?)", [`00000000-0000-4000-8000-0000000001${String(index).padStart(2, '0')}`, USER_ID, position, interval, Math.floor((index * 100) / 8), stamp, stamp]])
  })
  statements.push(['INSERT INTO study_settings (id, owner_id, shuffle_cards, window_size) VALUES (?, ?, 0, 5)', [USER_ID, USER_ID]])
  const decks = [
    ['00000000-0000-4000-8000-00000000d001', 'Nature'],
    ['00000000-0000-4000-8000-00000000d002', 'Business English – Negotiation & Meetings vocabulary'],
    ['00000000-0000-4000-8000-00000000d003', 'korean_flashcards_TOPIK_II_100'],
    ['00000000-0000-4000-8000-00000000d004', 'Từ vựng tiếng Anh giao tiếp hằng ngày'],
  ]
  decks.forEach(([id, name], index) => statements.push(["INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, ?, '', 0, ?, ?)", [id, USER_ID, name, `2026-01-01T00:00:0${index}.000Z`, `2026-01-01T00:00:0${index}.000Z`]]))
  const cards = [[0, 'tree', 'cây', 0], [0, 'river', 'sông', 0], [1, 'negotiate', 'đàm phán', 1], [1, 'agenda', 'chương trình họp', 1], [1, 'deadline', 'hạn chót', 5], [1, 'invoice', 'hoá đơn', 100], [3, 'hello', 'xin chào', 100], [3, 'thanks', 'cảm ơn', 100]]
  cards.forEach(([deck, word, meaning, box], index) => {
    const id = `00000000-0000-4000-8000-0000000c${String(index).padStart(4, '0')}`
    const answered = box === 0 ? null : box === 1 ? '2026-01-01T03:00:00.000Z' : '2026-01-10T03:00:00.000Z'
    statements.push(['INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [id, USER_ID, decks[deck][0], stamp, stamp]])
    statements.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [id.replace('0000000c', '0000001a'), USER_ID, id, word, stamp, stamp]])
    statements.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [id.replace('0000000c', '0000002b'), USER_ID, id, meaning, stamp, stamp]])
    statements.push(['INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, (SELECT id FROM srs_boxes WHERE position = ?), ?, ?, 0, ?, ?, ?)', [id, USER_ID, box, box === 0 ? 0 : 1, box === 0 ? 0 : 1, answered, stamp, stamp]])
  })
  // Twelve days of study ending today (local dates), so the statistics and the streak show a chart and numbers.
  const now = new Date()
  for (let ago = 0; ago < 12; ago += 1) {
    if (ago === 4 || ago === 5) continue // two rest days
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago)
    const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const id = `00000000-0000-4000-8000-00000000e${String(ago).padStart(3, '0')}`
    const right = 6 + ((ago * 7) % 9)
    statements.push(['INSERT INTO study_days (id, owner_id, device_id, day, total_ms) VALUES (?, ?, ?, ?, ?)', [id, USER_ID, 'verify', day, (8 + ago) * 60_000]])
    statements.push(['INSERT INTO study_day_pair_stats (id, owner_id, study_day_id, lower_language_id, higher_language_id, right_count, wrong_count, right_repeat_count, wrong_repeat_count) VALUES (?, ?, ?, 1, 2, ?, ?, 0, 0)', [id.replace('0000000e', '0000001e'), USER_ID, id, right, 2 + (ago % 3)]])
  }
  return statements
}

/**
 * SQL of the `inbox` seed (alone, no library needed): five notifications of the signed-in person in the groups class, exam, account and support: one waiting for an
 * action, two unread, two read, newest first, so the inbox shows its sections, the unread tint, the chevron and the group chips. Ids are fixed.
 */
export function inboxSeed() {
  const minute = 60_000
  const now = Date.now()
  const rows = [
    ['class', 'class.invite', 1, 1, { class_name: 'Korean 101' }, 'class', 3, null],
    ['class', 'class.assignment_new', 0, 1, { class_name: 'Korean 101', exam_title: 'TOPIK I – Đề số 1' }, 'class', 25, null],
    ['exam', 'exam.shared', 0, 0, { exam_title: 'TOPIK II Nghe – Đề số 7' }, 'exam', 180, 60],
    ['account', 'account.role_changed', 0, 0, { role: 'editor' }, 'account', 60 * 26, 60 * 25],
    ['support', 'support.reply', 0, 0, {}, 'support', 60 * 24 * 3, 60 * 24 * 3 - 10],
  ]
  return rows.map(([category, kind, actionable, countsBadge, payload, refKind, agoMinutes, readAgoMinutes], index) => {
    const stamp = new Date(now - agoMinutes * minute).toISOString()
    const readAt = readAgoMinutes === null ? null : new Date(now - readAgoMinutes * minute).toISOString()
    const id = `00000000-0000-4000-8000-0000000f${String(index).padStart(4, '0')}`
    return ['INSERT INTO notifications (id, recipient_id, category, kind, actionable, counts_badge, payload, ref_kind, ref_id, dedupe_key, count, created_at, updated_at, read_at, resolved_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, NULL, NULL)', [id, USER_ID, category, kind, actionable, countsBadge, JSON.stringify(payload), refKind, id, `verify-${index}`, stamp, stamp, readAt]]
  })
}

/**
 * SQL of the `support` seed (alone): the signed-in person's support conversation with the team's greeting, a question, the team's answer and a thanks,
 * an hour ago, all read by both sides. Drives the support chat (/help/chat).
 */
export function supportSeed() {
  const minute = 60_000
  const now = Date.now()
  const conversation = '00000000-0000-4000-8000-0000000c0001'
  const at = (agoMinutes) => new Date(now - agoMinutes * minute).toISOString()
  const messages = [
    ['agent', 'Hà', 'Chào bạn, mình là Hà ở đội hỗ trợ. Bạn cần giúp gì?', 64],
    ['user', null, 'Mình làm bài giao của lớp lúc mất mạng. Giờ có mạng rồi mà chưa thấy nộp.', 62],
    ['agent', 'Hà', 'Bài làm lưu trên máy và tự gửi khi có mạng. Bạn mở lại trang Lớp học giúp mình, nếu vẫn thấy "chờ gửi" thì gửi ảnh màn hình nhé.', 58],
    ['user', null, 'Thấy rồi, đã nộp. Cảm ơn bạn!', 55],
  ]
  return [
    ['INSERT INTO support_conversations (id, user_id, status, last_message_at, last_message_by, user_read_at, agent_read_at, blocked_until, closed_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)', [conversation, USER_ID, 'open', at(55), 'user', at(55), at(55), at(55)]],
    ...messages.map(([kind, name, body, ago], index) => [
      'INSERT INTO support_messages (id, conversation_id, user_id, sender_kind, sender_name, body, system_event, hidden_at, created_at) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?)',
      [`00000000-0000-4000-8000-0000000c01${String(index).padStart(2, '0')}`, conversation, USER_ID, kind, name, body, at(ago)],
    ]),
  ]
}

/**
 * SQL of the `exams` seed (alone, no library needed): one TOPIK II paper format with two open exams (reading, listening; levels 3–6) and `open` running
 * practice attempts on the listening exam, the first with 8 of its 50 questions answered, started 2026-11-17 08:48 UTC. Ids are fixed. Drives the exam hub
 * (/exams) and the list of running attempts.
 */
export function examSeed({ open = 1, mock = null, formats = 1 } = {}) {
  const format = '00000000-0000-4000-8000-0000000e0001'
  const scale = '00000000-0000-4000-8000-0000000e0002'
  const statements = [
    ['INSERT INTO exam_formats (id, code, delivery, name) VALUES (?, ?, ?, ?)', [format, 'topik-ii', 'paper', 'TOPIK II (paper)']],
    ['INSERT INTO exam_scoring_scales (id, blueprint_id, version) VALUES (?, ?, 1)', [scale, 'blueprint-topik-ii']],
    ...[[3, 120], [4, 150], [5, 190], [6, 230]].map(([level, min]) => ['INSERT INTO exam_scoring_bands (id, scale_id, level, min_total) VALUES (?, ?, ?, ?)', [`${scale}:${level}`, scale, level, min]]),
  ]
  const versions = [['reading', '읽기', 70 * 60], ['listening', '듣기', 60 * 60]].map(([skill, title, seconds], index) => {
    const examId = `00000000-0000-4000-8000-0000000e01${String(index).padStart(2, '0')}`
    const versionId = `00000000-0000-4000-8000-0000000e02${String(index).padStart(2, '0')}`
    statements.push(['INSERT INTO exams (id, vocabulary_deck_id) VALUES (?, NULL)', [examId]])
    statements.push([
      `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
       VALUES (?, ?, 1, ?, 50, 100, ?, '2026-11-11T00:00:00.000Z', NULL, ?, ?, ?, ?)`,
      [versionId, examId, scale, seconds, JSON.stringify({ code: `102-${skill}`, title: `TOPIK II 제102회 ${title}` }), JSON.stringify({ code: 'topik-ii', delivery: 'paper', name: 'TOPIK II (paper)' }),
        JSON.stringify([{ skill, position: 1, question_count: 50, duration_seconds: seconds, max_score: 100 }]), JSON.stringify({ id: 'blueprint-topik-ii', version: 1 })],
    ])
    return versionId
  })
  for (let index = 0; index < open; index += 1) {
    const attemptId = `00000000-0000-4000-8000-0000000e03${String(index).padStart(2, '0')}`
    const started = new Date(Date.UTC(2026, 10, 17 - index, 8, 48)).toISOString()
    const skill = index === 1 ? 'reading' : 'listening'
    const version = skill === 'reading' ? versions[0] : versions[1]
    statements.push(["INSERT INTO exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, last_activity_at, assignment_id) VALUES (?, ?, ?, 'practice', ?, 'in_progress', ?, NULL, NULL, ?, NULL)", [attemptId, USER_ID, version, skill, started, started]])
    const answered = index === 0 ? 8 : 20 + index * 5
    for (let number = 1; number <= answered; number += 1) {
      statements.push(['INSERT INTO exam_attempt_answers (id, attempt_id, user_id, question_ref, answer, time_ms, checked_at, is_correct, saved_at) VALUES (?, ?, ?, ?, ?, 30000, ?, 1, ?)', [`${attemptId}:q${number}`, attemptId, USER_ID, `q${number}`, JSON.stringify(1), started, started]])
    }
  }
  // `formats: 2` (seed exams-formats, R2 follow-up): TOPIK I (levels 1–2, one listening exam) beside TOPIK II, so the formats row of /exams
  // (S23 band/g2) holds two cards side by side and row-misalign measures it.
  if (formats > 1) {
    const second = '00000000-0000-4000-8000-0000000e0011'
    const secondScale = '00000000-0000-4000-8000-0000000e0012'
    const shape = { code: 'topik-i', delivery: 'paper', name: 'TOPIK I (paper)' }
    statements.push(['INSERT INTO exam_formats (id, code, delivery, name) VALUES (?, ?, ?, ?)', [second, shape.code, shape.delivery, shape.name]])
    statements.push(['INSERT INTO exam_scoring_scales (id, blueprint_id, version) VALUES (?, ?, 1)', [secondScale, 'blueprint-topik-i']])
    for (const [level, min] of [[1, 80], [2, 140]]) statements.push(['INSERT INTO exam_scoring_bands (id, scale_id, level, min_total) VALUES (?, ?, ?, ?)', [`${secondScale}:${level}`, secondScale, level, min]])
    statements.push(['INSERT INTO exams (id, vocabulary_deck_id) VALUES (?, NULL)', ['00000000-0000-4000-8000-0000000e0110']])
    statements.push([
      `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
       VALUES (?, ?, 1, ?, 30, 100, ?, '2026-11-11T00:00:00.000Z', NULL, ?, ?, ?, ?)`,
      ['00000000-0000-4000-8000-0000000e0210', '00000000-0000-4000-8000-0000000e0110', secondScale, 40 * 60, JSON.stringify({ code: '102-listening-i', title: 'TOPIK I 제102회 듣기' }), JSON.stringify(shape),
        JSON.stringify([{ skill: 'listening', position: 1, question_count: 30, duration_seconds: 40 * 60, max_score: 100 }]), JSON.stringify({ id: 'blueprint-topik-i', version: 1 })],
    ])
  }
  // `mock` (a time, ms): one mock attempt of the reading part started 20 minutes before it, its clock still running (the hero's timed exam slide).
  if (mock !== null) {
    const attemptId = '00000000-0000-4000-8000-0000000e0390'
    const started = new Date(mock - 20 * 60_000).toISOString()
    const deadline = new Date(mock + 50 * 60_000).toISOString()
    statements.push(["INSERT INTO exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, last_activity_at, assignment_id) VALUES (?, ?, ?, 'mock', 'reading', 'in_progress', ?, ?, NULL, ?, NULL)", [attemptId, USER_ID, versions[0], started, deadline, started]])
    for (let number = 1; number <= 12; number += 1) {
      statements.push(['INSERT INTO exam_attempt_answers (id, attempt_id, user_id, question_ref, answer, time_ms, checked_at, is_correct, saved_at) VALUES (?, ?, ?, ?, ?, 30000, NULL, NULL, ?)', [`${attemptId}:q${number}`, attemptId, USER_ID, `q${number}`, JSON.stringify(1), started]])
    }
  }
  return statements
}

/**
 * SQL of the `session` seed (on top of the library seed): one New Learning session left half done on Nature (...d001), in the shape of
 * study_sessions.state v4 (features/study/domain/session-state.ts): both cards passed Ôn lại, Ghép đôi stopped at the second card. The home page
 * offers it as "Học tiếp" (ST-C-HOME-NEXT-RESUME).
 */
export function sessionSeed() {
  const stamp = '2026-01-02T08:00:00.000Z'
  const queue = ['00000000-0000-4000-8000-0000000c0000', '00000000-0000-4000-8000-0000000c0001']
  const state = { deckId: '00000000-0000-4000-8000-00000000d001', languagePair: null, queue, steps: ['review', 'match', 'guess', 'recall', 'fill'], currentStep: 'match', position: 1,
    replayQueue: [], replaying: false, pending: null, results: { review: { [queue[0]]: 'correct', [queue[1]]: 'correct' } }, learned: [] }
  return [["INSERT INTO study_sessions (id, owner_id, study_mode, status, state_schema_version, state, revision, started_at, completed_at, created_at, updated_at) VALUES (?, ?, 'new_learning', 'active', ?, ?, 1, ?, NULL, ?, ?)",
    ['00000000-0000-4000-8000-00000005e001', USER_ID, 4, JSON.stringify(state), stamp, stamp, stamp]]]
}

/**
 * SQL of the `tree` seed (on top of the library seed): a root of sub-decks three levels deep, an empty root, a hidden sub-deck and a very long name, so the
 * recursive deck page can be seen at every level. Ids are fixed: `...d010` (root of the tree), `...d011` Danh từ (cards), `...d012` Động từ (cards),
 * `...d013` Tính từ (holds `...d014`), `...d014` Tính từ cơ bản (cards), `...d015` hidden (cards), `...d020` empty root.
 */
export function treeSeed() {
  const stamp = '2026-01-01T00:00:00.000Z'
  const deckId = (n) => `00000000-0000-4000-8000-00000000d${String(n).padStart(3, '0')}`
  const decks = [
    [10, null, 'Từ vựng tiếng Anh cơ bản', 0],
    [11, 10, '01. Danh từ', 0],
    [12, 10, '02. Động từ', 0],
    [13, 10, '03. Tính từ và các cụm tính từ thông dụng nhất trong tiếng Anh giao tiếp hằng ngày của người đi làm', 0],
    [14, 13, '03.1 Tính từ cơ bản', 0],
    [15, 10, '04. Bộ đã ẩn', 1],
    [20, null, 'Du lịch', 0],
    [30, null, 'Học tiếng Hàn', 0, 3],
  ]
  // A second ordered pair (KO → VI) so the root shows more than one plan in "Today".
  const statements = [["INSERT INTO languages (id, code, name, text_direction) VALUES ('3', 'ko', 'Korean', 'ltr')", []]]
  decks.forEach(([n, parent, name, hidden, first = 1]) => statements.push(["INSERT INTO decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, ?, ?, 2, ?, '', ?, ?, ?)", [deckId(n), USER_ID, parent === null ? null : deckId(parent), first, name, hidden, stamp, stamp]]))
  const words = { 30: [['사과', 'quả táo', 0], ['학교', 'trường học', 1]], 11: [['tree', 'cây', 0], ['river', 'sông', 1], ['agenda', 'chương trình họp', 5], ['invoice', 'hoá đơn', 100]], 12: [['negotiate', 'đàm phán', 1], ['deadline', 'hạn chót', 0], ['schedule', 'lên lịch', 3]], 14: [['happy', 'vui vẻ, hạnh phúc', 0], ['abandon', 'bỏ rơi, từ bỏ', 2]], 15: [['secret', 'bí mật', 0]] }
  Object.entries(words).forEach(([n, list]) => list.forEach(([word, meaning, box], index) => {
    const id = `00000000-0000-4000-8000-0000000cc${n}${index}`
    const answered = box === 0 ? null : box === 1 ? '2026-01-01T03:00:00.000Z' : '2026-01-10T03:00:00.000Z'
    statements.push(['INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [id, USER_ID, deckId(Number(n)), stamp, stamp]])
    statements.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [`00000000-0000-4000-8000-0000001aa${n}${index}`, USER_ID, id, word, stamp, stamp]])
    statements.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [`00000000-0000-4000-8000-0000002bb${n}${index}`, USER_ID, id, meaning, stamp, stamp]])
    statements.push(['INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, (SELECT id FROM srs_boxes WHERE position = ?), ?, ?, 0, ?, ?, ?)', [id, USER_ID, box, box === 0 ? 0 : 1, box === 0 ? 0 : 1, answered, stamp, stamp]])
  }))
  return statements
}

/**
 * Runs in the page: horizontal overflow against `width`, the width the context was given (page.viewportSize()). Not window.innerWidth: a context
 * with isMobile (every phone row) widens its layout viewport to the content, so innerWidth grows with the overflow and a page 12 px too wide compared
 * equal (defect 2026-12-11-verify-screen-overflow-misses-widened-mobile-viewport). Self-contained (serialised by Playwright).
 */
export function collectOverflow({ width }) {
  // An element past the right edge counts only when nothing clips it on the way up (a carousel's slides are meant to sit out of sight).
  const clipped = (element) => {
    for (let parent = element.parentElement; parent !== null && parent !== document.body; parent = parent.parentElement) {
      const overflow = getComputedStyle(parent).overflowX
      if (overflow !== 'visible' && parent.getBoundingClientRect().right <= width + 1) return true
    }
    return false
  }
  const sticksOut = [...document.querySelectorAll('body *')].filter((element) => {
    const rect = element.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0 && rect.right > width + 1 && getComputedStyle(element).position !== 'fixed' && !clipped(element)
  }).length
  return { xScroll: document.documentElement.scrollWidth > width + 1, sticksOut }
}

async function measure(page) {
  const width = page.viewportSize()?.width ?? (await page.evaluate(() => window.innerWidth))
  const overflow = await page.evaluate(collectOverflow, { width })
  await page.evaluate(async ({ vi, ko }) => {
    const probe = document.createElement('div')
    probe.id = '__verify_probe'
    probe.style.cssText = 'position:absolute;left:0;top:0;opacity:0;pointer-events:none;font-weight:500'
    for (const [id, text] of [['vi', vi], ['ko', ko]]) {
      const line = document.createElement('p')
      line.id = `__verify_${id}`
      line.textContent = text
      probe.appendChild(line)
    }
    document.body.appendChild(probe)
    await document.fonts.ready
  }, { vi: VI_PROBE, ko: KO_PROBE })
  return overflow
}

/** The three warnings of DESIGN.md, measured in the first view (the viewport as opened, before any scroll). */
async function measureWarnings(page) {
  return page.evaluate(({ minText, primarySelector }) => {
    const height = window.innerHeight
    const visible = (element) => {
      const rect = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0
    }
    const inFirstView = (element) => { const rect = element.getBoundingClientRect(); return rect.bottom > 0 && rect.top < height }
    const primaries = [...document.querySelectorAll(primarySelector)].filter((element) => visible(element) && inFirstView(element)).length
    // Small text: elements that hold their own text, outside charts (svg, recharts) and tab bars (tablist, the app tab bar).
    const exempt = 'svg, .recharts-wrapper, [role="tablist"], [data-chrome="tabs"], [aria-hidden="true"]'
    const small = []
    for (const element of document.body.querySelectorAll('*')) {
      const ownText = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim() !== '')
      if (!ownText || !visible(element) || element.closest(exempt) !== null) continue
      const size = parseFloat(getComputedStyle(element).fontSize)
      if (size < minText - 0.01) small.push(`${Math.round(size * 10) / 10}px "${element.textContent.trim().slice(0, 24)}"`)
    }
    // Boxes: an element of at least 40 × 24 px in the first view with a visible border on every side or a shadow.
    const boxed = (style) => style.boxShadow !== 'none' || ['Top', 'Right', 'Bottom', 'Left'].every((side) => parseFloat(style[`border${side}Width`]) > 0 && style[`border${side}Style`] !== 'none' && !/rgba\([^)]*,\s*0\)|transparent/.test(style[`border${side}Color`]))
    const boxes = [...document.body.querySelectorAll('*')].filter((element) => {
      const rect = element.getBoundingClientRect()
      return rect.width >= 40 && rect.height >= 24 && inFirstView(element) && visible(element) && boxed(getComputedStyle(element))
    }).length
    return { primaries, smallText: small.length, smallTextSample: small.slice(0, 2).join(', '), boxes }
  }, { minText: MIN_TEXT_PX, primarySelector: PRIMARY_BUTTON_SELECTOR })
}

async function fontReport(page, cdp) {
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument')
  let glyphs = 0
  for (const id of ['__verify_vi', '__verify_ko']) {
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `#${id}` })
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
    glyphs += systemGlyphs(fonts)
  }
  await page.evaluate(() => document.getElementById('__verify_probe')?.remove())
  return glyphs
}

/** Differing pixels between two PNGs (as base64) and a "main | branch" pair image, computed in the browser so no image library is needed. */
export async function compareImages(page, mainPng, branchPng) {
  return page.evaluate(async ({ a, b }) => {
    const load = (data) => new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = `data:image/png;base64,${data}` })
    const [left, right] = await Promise.all([load(a), load(b)])
    const width = Math.max(left.width, right.width)
    const height = Math.max(left.height, right.height)
    const read = (image) => { const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; const c = canvas.getContext('2d'); c.drawImage(image, 0, 0); return c.getImageData(0, 0, width, height).data }
    const da = read(left)
    const db = read(right)
    let differing = 0
    for (let index = 0; index < da.length; index += 4) {
      if (Math.abs(da[index] - db[index]) + Math.abs(da[index + 1] - db[index + 1]) + Math.abs(da[index + 2] - db[index + 2]) > 24) differing += 1
    }
    const pair = document.createElement('canvas')
    pair.width = width * 2 + 8
    pair.height = height
    const c = pair.getContext('2d')
    c.fillStyle = '#f0f'
    c.fillRect(0, 0, pair.width, pair.height)
    c.drawImage(left, 0, 0)
    c.drawImage(right, width + 8, 0)
    return { differing, total: width * height, pair: pair.toDataURL('image/png').split(',')[1] }
  }, { a: mainPng, b: branchPng })
}

/** The SQL of one named seed, or undefined for a name no seed has. */
function namedSeed(name, now) {
  if (name === 'library') return librarySeed()
  if (name === 'tree') return [...librarySeed(), ...treeSeed()]
  if (name === 'inbox') return inboxSeed()
  if (name === 'support') return supportSeed()
  if (name === 'stories') return storiesSeed()
  if (name === 'ebooks') return ebooksSeed()
  if (name === 'session') return sessionSeed()
  if (name === 'exams-mock') return examSeed({ open: 0, mock: now })
  if (name === 'exams-formats') return examSeed({ formats: 2 })
  if (name === 'exam-design' || name === 'exam-design:idle') return examDesignSeed(USER_ID, now, { idle: name === 'exam-design:idle' })
  if (/^exams(:\d+)?$/.test(name)) return examSeed({ open: Number(name.split(':')[1] ?? 1) })
  return undefined
}

/** The parts of `--seed a+b` (M24 P0: the home page variants are the library seed plus an exam, a session...); each must be a known seed. */
export function seedParts(seed) {
  const parts = seed.split('+').map((part) => part.trim())
  const unknown = parts.find((part) => namedSeed(part, 0) === undefined)
  if (unknown !== undefined) throw new Error(`Unknown seed ${unknown}: library, tree, inbox, support, stories, ebooks, session, exams[:n], exams-mock, exams-formats, exam-design[:idle], joined with +`)
  const clash = SEED_ALTERNATIVES.find((group) => parts.filter((part) => group.test(part)).length > 1)
  if (clash !== undefined) throw new Error(`Seeds ${parts.filter((part) => clash.test(part)).join(' and ')} fill the same rows (${clash.why}): pick one`)
  return parts
}

/** Seeds that are alternatives of one data set, so two of them never join: their rows share ids beyond the lookup tables. */
export const SEED_ALTERNATIVES = [
  { test: (part) => part === 'library' || part === 'tree', why: 'tree is the library seed plus a tree of decks' },
  { test: (part) => /^exams(?::\d+)?$|^exams-mock$|^exams-formats$|^exam-design(?::idle)?$/.test(part), why: 'the exam seeds are versions of the same exams' },
]

/**
 * Lookup tables several seeds fill with the same rows (each seed is written to run alone): when parts are joined, a row of these goes in once
 * (INSERT OR IGNORE), so `library+stories` does not stop on languages.id (defect 2026-12-11-verify-screen-seed-combo-duplicate-rows). A clash in
 * any other table is a real one and still stops the run.
 */
export const SHARED_SEED_TABLES = ['languages', 'study_games', 'srs_boxes', 'content_tags', 'parts_of_speech', 'exam_formats', 'exam_scoring_scales', 'exam_scoring_bands']
const SHARED_INSERT = new RegExp(`^(\\s*)INSERT\\s+INTO\\s+(${SHARED_SEED_TABLES.join('|')})\\b`, 'i')

/** The SQL of the asked seed (the parts of `a+b` one after the other), or null when the run has none. */
export function seedStatements(options, now = Date.now()) {
  if (options.seed === '') return null
  const parts = seedParts(options.seed)
  const statements = parts.flatMap((part) => namedSeed(part, now))
  if (parts.length === 1) return statements
  return statements.map(([sql, params]) => [sql.replace(SHARED_INSERT, '$1INSERT OR IGNORE INTO $2'), params])
}

/** The run id each measured page carries in its device logs (context.run, M39 39.5): the script, the branch and the start of the run. */
function currentLogRunId() {
  let branch = ''
  try {
    branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    branch = ''
  }
  return logRunId('verify-screen', branch, Date.now())
}

/**
 * A page whose console and page errors are collected; `takeErrors()` returns those since the last call, `takeAppLogs()` the app's own warnings
 * ("[logger] message", scripts/verify-screen-app-logs.mjs) not on the allow list.
 */
async function openPage(context, signedIn) {
  const page = await context.newPage()
  let errors = []
  let warnings = []
  // A fake session has no backend: the cut network and the sync client's refusals are expected, not findings.
  const expected = /ERR_INTERNET_DISCONNECTED|PowerSync|Failed to load resource|WebSocket/
  // "ResizeObserver loop completed..." is the browser's harmless notice (it is on main too), not a finding.
  const benign = /ResizeObserver loop/
  page.on('console', (message) => { if (message.type() === 'error' && !benign.test(message.text()) && !(signedIn && expected.test(message.text()))) errors.push(message.text()) })
  page.on('console', (message) => { if (message.type() === 'warning') warnings.push({ type: 'warning', text: message.text() }) })
  page.on('pageerror', (error) => errors.push(String(error)))
  return {
    page,
    takeErrors: () => { const taken = errors; errors = []; return taken },
    takeAppLogs: () => { const taken = appLogFailures(warnings, APP_LOG_ALLOW, { signedIn }); warnings = []; return taken },
  }
}

/** Runs one verify-screen command; `summary` collects each route's number of problems (the whole-site run of --routes-file). */
async function run(options, summary = []) {
  const require = createRequire(resolve(ROOT, 'apps/web/package.json'))
  const { chromium } = requirePlaywright()
  const AxeBuilder = require('@axe-core/playwright').default
  const outFor = (route) => options.out ? (options.routeList.length > 1 ? resolve(options.out, route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')) : options.out) : resolve(ROOT, '.verify-screen', route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, ''))
  const save = (route, name, data) => { const dir = outFor(route); mkdirSync(dir, { recursive: true }); writeFileSync(resolve(dir, name), data) }
  const waited = await waitForCheckServe(options.base)
  if (waited !== null && waited >= 100) console.log(`waited ${(waited / 1000).toFixed(1)} s for the check:serve build`)
  // The build this run measures: checked again before each route and at the end (scripts/browser-check.mjs watchBuild).
  const build = waited === null ? null : watchBuild()
  let buildChange = null
  const signedIn = options['signed-in'] !== ''
  const logRun = currentLogRunId()
  const statements = signedIn ? seedStatements(options) : null
  const browser = await chromium.launch(browserLaunchOptions())
  const scratch = await browser.newPage()
  const started = Date.now()

  /** Opens a route on the unit's page: load, the seed once per context, an optional click, then settle. */
  const openRoute = async (unit, session, origin, route) => {
    const { page } = session
    const seeding = unit.state !== 'empty' && statements !== null && !session.seeded
    // `--seed-at /a`: the seed goes in on /a, then the app moves to the route without a reload (a screen that reads its data once on open).
    const first = seeding && options['seed-at'] !== '' ? options['seed-at'] : route
    // 'load', then settle: 'networkidle' waited 500 ms of silence on top of the quiet DOM.
    await page.goto(origin + first, { waitUntil: 'load' })
    if (signedIn) await page.waitForFunction(() => window.__studybloomE2E !== undefined, undefined, { timeout: 15_000 }).catch(() => {})
    // The learner's saved text size: PreferencesBridge reads user_preferences and would put "md" back over the cache (R2-0). Idempotent.
    if (signedIn && options.textSize !== '') await seedDatabase(page, textSizeStatements(USER_ID, options.textSize))
    if (seeding) {
      await seedDatabase(page, statements)
      session.seeded = true
      // A route that reads its data once on open (an immersive study screen) saw an empty database: open it again on the seeded one.
      if (options.reload !== '') await page.reload({ waitUntil: 'load' })
      if (options['seed-at'] !== '') {
        await settle(page)
        await page.evaluate((path) => { history.pushState({}, '', path); dispatchEvent(new PopStateEvent('popstate')) }, route)
      }
    }
    await settle(page)
    // `--click "<name>"` opens a sheet, menu or dialog first: the button with that accessible name is clicked, then the page is measured with it open.
    // `--click "A > B"` clicks in turn: a button that opens a menu, then the button or menu item in it (24.2o: a dialog opened from a ⋯ menu).
    for (const name of clickPath(options.click)) {
      await page
        .getByRole('button', { name, exact: true })
        .or(page.getByRole('menuitem', { name, exact: true }))
        .or(page.getByRole('combobox', { name, exact: true }))
        .or(page.getByRole('option', { name, exact: true }))
        .first()
        .click()
      await settle(page)
    }
    // `--upload <file>` (after the click that opened a form): the file goes into the first file field, so a dialog is measured as that file leaves it
    // (an import's preview, or the error a bad file gives).
    if (options.upload !== '') {
      await page.locator('input[type=file]').first().setInputFiles(resolve(options.upload))
      await settle(page)
    }
  }

  /** Brings the open page to the row's width and mode; a reload (when the page did not follow the colour scheme) opens the route again. */
  const applyRow = async (unit, session, origin, route, row) => {
    const { page } = session
    if (session.width !== row.width) {
      await applyViewport(page, row.width, { phoneHeight: options.phoneHeight })
      session.width = row.width
    }
    if (session.mode !== row.mode) {
      const applied = await applyMode(page, row.mode)
      session.mode = row.mode
      if (applied.reloaded) await openRoute(unit, session, origin, route)
    }
    // A full-page screenshot of the previous row can leave a phone page without its coarse pointer: open the route again.
    if (!(await pointerMatches(page, row.width))) await openRoute(unit, session, origin, route)
    await settle(page)
    // Lazy blocks (M24): walk to the bottom and back so every block that reads near the screen has read, then wait for it; the first-view measures
    // run after, at the top (defect 2026-12-11-home-curated-loading-in-unscrolled-shot).
    await revealLazyBlocks(page)
    await settle(page)
  }

  const measureRow = async (session, row, { route, state }) => {
    const { page } = session
    // Where the page ended: a row that was sent elsewhere (the sign-in page) fails (scripts/verify-screen-redirect.mjs).
    const measured = { ...(await measure(page)), redirect: redirectOf(route, page.url()) }
    const errors = session.takeErrors()
    const appLogs = session.takeAppLogs()
    if (row.overflowOnly) {
      await page.evaluate(() => document.getElementById('__verify_probe')?.remove())
      return { width: row.width, mode: row.mode, state, overflowOnly: true, ...measured }
    }
    const warned = await measureWarnings(page)
    const systemGlyphs = row.fontCheck ? await fontReport(page, session.cdp) : undefined
    if (!row.fontCheck) await page.evaluate(() => document.getElementById('__verify_probe')?.remove())
    const geometry = await page.evaluate(collectGeometry)
    const result = { width: row.width, mode: row.mode, state, ...measured, consoleErrors: errors.length, consoleText: errors.slice(0, 2).map((text) => text.slice(0, 160)).join(' || '), appLogs: appLogs.length, appLogText: [...new Set(appLogs)].slice(0, 2).map((text) => text.slice(0, 160)).join(' || '), systemGlyphs,
      nearMisses: nearMisses(geometry.groups), longLines: longLines(geometry.blocks, row.width), ...warned }
    if (row.axe) {
      const axe = await axeScan(AxeBuilder, page)
      Object.assign(result, { axe: axe.violations.length, axeIds: axe.violations.map((violation) => `${violation.id}: ${violation.nodes.slice(0, 2).map((node) => node.target.join(' ')).join(' | ')}`).join('; ') })
    }
    // Line breaks and cut text at every measured width (24.2k): the probe runs after the font probe is gone.
    const wraps = classifyWraps(await page.evaluate(collectWrapReport))
    Object.assign(result, { wrapFailures: wraps.failures, wrapWarnings: wraps.warnings })
    // The 8 px grid at every measured width (owner 2026-12-10): A-odd, B, C, D fail; B-ext warns; A-half and off8 are counted.
    const grid = classifyGrid(await page.evaluate(collectGridReport))
    Object.assign(result, { gridFailures: grid.failures, gridWarnings: grid.warnings, gridHalves: grid.halves.length, gridOff8: grid.off8 })
    // Hit overlaps at every measured width (24.2q); the tap-target sizes and the type sizes at a phone width only.
    const phone = await page.evaluate(collectPhoneMetrics)
    Object.assign(result, { hitOverlaps: phone.overlaps })
    // Text under a control at every measured width (24.2x): hit-overlap compares controls with controls, so a button drawn over a line went unseen.
    Object.assign(result, { coveredText: await page.evaluate(collectCoveredText) })
    // Dead space (M24 P1, scripts/verify-screen-dead-space.mjs): warns until the owner sets the limit.
    Object.assign(result, await measureDeadSpace(page, { route, width: row.width, mode: row.mode, state }))
    // Round 2 of the home review (R2-0, warnings): the band against the fold (P6), parts out of line in a row (P7), action groups wrapped unevenly (P8).
    const run = [options.seed && `seed ${options.seed}`, options.rpc && `rpc ${options.rpc}`].filter(Boolean).join(', ')
    const r2 = { route, run, width: row.width, height: page.viewportSize()?.height ?? 0, mode: row.mode, state, textSize: options.textSize }
    Object.assign(result, await measureFoldBudget(page, r2), await measureRowMisalign(page, r2), await measureRaggedActions(page, r2))
    // Baselines in a row and uneven side padding (scripts/verify-screen-optical.mjs, owner 2026-12-23).
    Object.assign(result, await measureOptical(page, r2))
    // A carousel's parts across its slides (defect 2026-12-11-home-hero-slides-shift-title-and-button): the line, title, bar and action stay put.
    Object.assign(result, await measureSlideSteady(page, r2))
    // An open dialog lies wholly in the viewport (UI-C-007, UI-A-001): a dialog taller than the screen hid its title and its buttons.
    Object.assign(result, await measureDialogFit(page, r2))
    if (row.phone) Object.assign(result, { smallTargets: smallTargets(phone.targets), typeSizes: typeSizes(phone.textSizes) })
    // An error block where data was expected (24.2x): the run measured an error page, so every other number of the row is about the wrong page.
    Object.assign(result, { errorBlocks: await page.evaluate(collectErrorBlocks), expectError: options.expectError, warnOnly: options.warnOnly })
    // Invisible surfaces and non-text contrast (M24 P3): last, since it moves focus through the controls and puts it back.
    Object.assign(result, await measureSurfaces(page, { route, width: row.width, mode: row.mode, state }))
    // An action group that stacked on a narrow window goes back to one row (defect 2026-12-12-action-group-stuck-stacked-after-widening): last, since it resizes the page.
    if (runsStackReturn(row, options.final !== '')) Object.assign(result, await measureStackReturn(page, { resize: (target, width) => applyViewport(target, width, { phoneHeight: options.phoneHeight }), settle }))
    return result
  }

  /** One unit: one context and one page; every route, width and mode of it in turn. `origin` is the branch, or main for the diff (screenshots only). */
  const runUnit = async ({ unit, origin, mainSide }) => {
    const first = unit.routes[0].rows[0]
    const context = await browser.newContext(contextOptions({ width: first.width, mode: first.mode, phoneHeight: options.phoneHeight }))
    // `--text-size md|xl` (R2-0): the appearance cache index.html reads before the first paint; signed in, the preference row too (openRoute).
    if (options.textSize !== '') await context.addInitScript(installTextSize, appearanceCacheValue(options.textSize))
    const seenHints = seenHintKeys(options)
    await context.addInitScript((run) => { globalThis.__STUDYBLOOM_LOG_RUN__ = run }, logRun)
    // `--speech fake`: a silent voice per seeded language, so a screen that reads aloud is measured on its card, not on "could not read" (24.2x).
    if (options.speech !== '') await context.addInitScript(installFakeSpeech, { langs: FAKE_VOICE_LANGS })
    if (seenHints.length > 0) await context.addInitScript((keys) => { for (const key of keys) { try { localStorage.setItem(key, '1') } catch { /* no storage */ } } }, seenHints)
    if (signedIn) {
      await cutBackend(context, { rpc: async (name, route) => {
        // `--rpc teach-exams|classes|support|curated|admin|profile`: the teacher's exam screens, the class screens, the curated decks and the admin pages read the server only, the support chat reads whether it is on, Tài khoản reads the profile; the fixture answers.
        const fake = fixtureAnswer(options, name, route.request().postDataJSON() ?? {}, unit.state)
        if (fake !== undefined) {
          await route.fulfill({ json: fake })
          return true
        }
        if (name !== 'fc_accounts_list_my_permissions') return false
        await route.fulfill({ json: options.admin !== '' ? SUPER_ADMIN_PERMISSIONS : [] })
        return true
      } })
      await signIn(context, fakeSession(Date.now(), options.admin !== ''))
    }
    const session = { ...(await openPage(context, signedIn)), seeded: false, width: first.width, mode: first.mode }
    session.cdp = await context.newCDPSession(session.page)
    const results = []
    for (const { route, rows } of unit.routes) {
      buildChange ??= build?.changed() ?? null
      await openRoute(unit, session, origin, route)
      for (const row of rows) {
        await applyRow(unit, session, origin, route, row)
        const key = `${route}|${row.width}|${row.mode}|${unit.state}`
        if (mainSide) {
          if (!row.overflowOnly) results.push({ key, png: await session.page.screenshot({ fullPage: true }) })
          continue
        }
        const measured = await measureRow(session, row, { route, state: unit.state })
        // A screenshot is the slowest step: only when it will be read (all), when something failed (fail), or when it feeds the diff with main.
        const failed = rowFailures(measured).length > 0
        const needsImage = !row.overflowOnly && (options.shotsMode === 'all' || options.main !== '' || (options.shotsMode === 'fail' && failed))
        const png = needsImage ? await session.page.screenshot({ fullPage: options.shotScope === 'full' }) : null
        if (png !== null && options.shotsMode !== 'none') save(route, shotName(measured), png)
        // `--grid-shots yes`: the first view with the 8/32 px grid and the grid failures in it outlined and numbered, for a person to look at.
        if (options['grid-shots'] !== '' && !row.overflowOnly) {
          await session.page.evaluate(() => scrollTo(0, 0))
          await session.page.evaluate(drawGridOverlay, { marks: (measured.gridFailures ?? []).map((entry, index) => ({ ...entry.box, n: index + 1 })) })
          save(route, shotName(measured).replace(/\.png$/, '-grid.png'), await session.page.screenshot())
          await session.page.evaluate(removeGridOverlay)
        }
        results.push({ key, route, row: measured, png })
        if (row.overflowOnly) continue
        // Every later slide of a carousel (M24 P0): the same rules on the slide brought in with the carousel's own next button.
        const moved = await walkCarouselSlides(session.page, async (slide) => {
          const slideRow = slideRowOf(await measureRow(session, row, { route, state: unit.state }), slideLabel(slide))
          const flagged = rowFailures(slideRow).length > 0 || rowWarnings(slideRow).some((text) => text.includes('[warn only]'))
          const slidePng = options.shotsMode === 'all' || (options.shotsMode === 'fail' && flagged) ? await session.page.screenshot({ fullPage: options.shotScope === 'full' }) : null
          if (slidePng !== null) save(route, shotName(slideRow), slidePng)
          results.push({ key: `${key}|${slideRow.slide}`, route, row: slideRow, png: slidePng })
        }, settle)
        // The next row starts from the first slide, as a person opening the page sees it.
        if (moved) await openRoute(unit, session, origin, route)
      }
    }
    await context.close()
    return results
  }

  const units = planUnits(options)
  const work = [...units.map((unit) => ({ unit, origin: options.base, mainSide: false })), ...(options.main !== '' ? units.map((unit) => ({ unit, origin: options.main, mainSide: true })) : [])]
  const done = (await mapPool(work, options.parallelism, runUnit)).flat()
  const branch = done.filter((item) => item.row !== undefined)
  if (options.main !== '') {
    const mainShots = new Map(done.filter((item) => item.row === undefined).map((item) => [item.key, item.png]))
    for (const item of branch) {
      const mainPng = mainShots.get(item.key)
      if (mainPng === undefined || item.png === null) continue
      const compared = await compareImages(scratch, mainPng.toString('base64'), item.png.toString('base64'))
      if (options.shotsMode !== 'none') save(item.route, shotName(item.row).replace(/\.png$/, '-main-vs-branch.png'), Buffer.from(compared.pair, 'base64'))
      item.row.diff = `${compared.differing} px (${((compared.differing / compared.total) * 100).toFixed(2)}%)`
    }
  }
  await browser.close()
  let problems = 0
  const order = (row) => [row.width, MODES.indexOf(row.mode), STATES.indexOf(row.state)]
  const byWidthModeState = (a, b) => {
    const [x, y] = [order(a), order(b)]
    const index = x.findIndex((value, position) => value !== y[position])
    return index === -1 ? 0 : x[index] - y[index]
  }
  for (const route of options.routeList) {
    const rows = branch.filter((item) => item.route === route).map((item) => item.row).sort(byWidthModeState)
    const failures = rows.flatMap(rowFailures).length
    problems += failures
    summary.push({ route, problems: failures })
    console.log(formatRoute(route, rows, { compact: options.compact, out: options.shotsMode === 'none' ? '' : outFor(route) }))
  }
  buildChange ??= build?.changed() ?? null
  if (buildChange !== null) {
    console.error(`RUN NOT VALID: ${buildChange}`)
    // This run's routes are the last entries of the summary: none of them counts as clean.
    for (const item of summary.slice(-options.routeList.length)) item.problems = Math.max(item.problems, 1)
    return 3
  }
  console.log(`${branch.length} checks in ${((Date.now() - started) / 1000).toFixed(1)}s (${work.length} browser context(s), parallel ${options.parallelism})`)
  return problems === 0 ? 0 : 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const argv = process.argv.slice(2)
    const fromFile = splitRoutesFileArg(argv)
    if (fromFile === null) process.exit(await run(parseArgs(argv)))
    // Every group is parsed before the first browser starts, so a bad line fails at once.
    const runs = routesFileRuns(readFileSync(fromFile.file, 'utf8'), fromFile.rest).map(parseArgs)
    const summary = []
    let code = 0
    for (const options of runs) code = Math.max(code, await run(options, summary))
    console.log(formatSiteSummary(summary))
    process.exit(code)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(2)
  }
}
