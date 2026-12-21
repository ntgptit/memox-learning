import { expect, test, type Page, type TestInfo } from '@playwright/test'

import { expectWithinViewport } from './geometry.js'
import { openSignedIn, seedCatalogue, USER_ID } from './support.js'
import { comparesScreenshots, GEOMETRY_ONLY_WIDTHS, VISUAL_MOBILE, VISUAL_NOW, VISUAL_VIEWPORT } from './visual-env.js'

/**
 * The visual baseline: each screen is opened in a fixed state, compared with its recorded screenshot at the project's
 * viewport, then measured (geometry) at that width and at the project's extra widths. Guide, review and update rules:
 * docs/runbooks/visual-regression.md.
 */

const GUIDE = 'docs/runbooks/visual-regression.md'

/** How long a geometry check may keep failing before it is a fault and not a layout still settling. */
const GEOMETRY_SETTLE_MS = 3000

/** From this width the app shows the sidebar instead of the bottom bar, and dialogs put their buttons on one row. */
const WIDE_FROM = 768

/** Decks of the seeded library (UUID ids: a study session's snapshot only accepts those). */
export const DECK = {
  /** Five new cards; the deck the detail, card and game screens open. */
  nature: '00000000-0000-4000-8000-00000000d001',
  /** A long name with spaces; two cards due, one in a late box, one learned. */
  business: '00000000-0000-4000-8000-00000000d002',
  /** A name without a space to break at, and no card. */
  unspaced: '00000000-0000-4000-8000-00000000d003',
  /** Vietnamese with diacritics; every card learned. */
  learned: '00000000-0000-4000-8000-00000000d004',
} as const

const STAMP = '2026-01-01T00:00:00.000Z'

interface SeedCard {
  deck: string
  word: string
  meaning: string
  /** SRS box position: 0 new, 1..7 learning, 100 learned. */
  box: number
  /** Last answer; with the box's interval it decides whether the card is due at VISUAL_NOW. */
  answeredAt: string | null
  transcription?: string
  example?: string
}

// Latin and Vietnamese only: those glyphs come from the fonts the app ships. Korean or Japanese text would be drawn with
// whatever font the machine has, and the screenshots would follow the machine.
const CARDS: readonly SeedCard[] = [
  { deck: DECK.nature, word: 'researcher', meaning: 'nhà nghiên cứu (danh từ, người làm nghiên cứu khoa học trong viện hoặc trường đại học)', box: 0, answeredAt: null, transcription: '/rɪˈsɜːtʃə/', example: 'The researcher published her findings.' },
  { deck: DECK.nature, word: 'night', meaning: 'ban đêm', box: 0, answeredAt: null },
  { deck: DECK.nature, word: 'unprecedented', meaning: 'chưa từng có tiền lệ', box: 0, answeredAt: null },
  { deck: DECK.nature, word: 'faith', meaning: 'niềm tin', box: 0, answeredAt: null },
  { deck: DECK.nature, word: 'harvest', meaning: 'mùa gặt', box: 0, answeredAt: null },
  // Box 1 is reviewed after a day: answered two weeks before VISUAL_NOW, so both are due.
  { deck: DECK.business, word: 'negotiate', meaning: 'đàm phán', box: 1, answeredAt: '2026-01-01T03:00:00.000Z' },
  { deck: DECK.business, word: 'agenda', meaning: 'chương trình họp', box: 1, answeredAt: '2026-01-01T03:00:00.000Z' },
  // Box 5 is reviewed after 14 days: answered the day before, not due.
  { deck: DECK.business, word: 'deadline', meaning: 'hạn chót', box: 5, answeredAt: '2026-01-14T03:00:00.000Z' },
  { deck: DECK.business, word: 'invoice', meaning: 'hoá đơn', box: 100, answeredAt: '2026-01-10T03:00:00.000Z' },
  { deck: DECK.learned, word: 'hello', meaning: 'xin chào', box: 100, answeredAt: '2026-01-10T03:00:00.000Z' },
  { deck: DECK.learned, word: 'thanks', meaning: 'cảm ơn', box: 100, answeredAt: '2026-01-10T03:00:00.000Z' },
]

const DECK_NAMES: readonly (readonly [string, string])[] = [
  [DECK.nature, 'Nature'],
  [DECK.business, 'Business English – Negotiation & Meetings vocabulary'],
  [DECK.unspaced, 'korean_flashcards_TOPIK_II_100'],
  [DECK.learned, 'Từ vựng tiếng Anh giao tiếp hằng ngày'],
]

/** Four decks and eleven cards in every stage (new, due, learning, learned), with fixed ids and timestamps. Needs seedCatalogue. */
export async function seedLibrary(page: Page): Promise<void> {
  const statements: [string, unknown[]][] = []
  for (const [index, [id, name]] of DECK_NAMES.entries()) {
    const created = `2026-01-01T00:00:0${index}.000Z`
    statements.push(["INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, ?, '', 0, ?, ?)", [id, USER_ID, name, created, created]])
  }
  for (const [index, card] of CARDS.entries()) {
    const id = `00000000-0000-4000-8000-0000000c${String(index).padStart(4, '0')}`
    const created = `2026-01-01T00:01:${String(index).padStart(2, '0')}.000Z`
    statements.push(['INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [id, USER_ID, card.deck, created, created]])
    statements.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, transcription, example, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?, ?, ?)", [id.replace('0000000c', '0000001a'), USER_ID, id, card.word, card.transcription ?? null, card.example ?? null, STAMP, STAMP]])
    statements.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [id.replace('0000000c', '0000002b'), USER_ID, id, card.meaning, STAMP, STAMP]])
    statements.push([
      'INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, (SELECT id FROM srs_boxes WHERE position = ?), ?, ?, 0, ?, ?, ?)',
      [id, USER_ID, card.box, card.box === 0 ? 0 : 1, card.box === 0 ? 0 : 1, card.answeredAt, STAMP, STAMP],
    ])
  }
  await page.waitForFunction(() => window.__studybloomE2E !== undefined)
  await page.evaluate(async (list) => {
    for (const [statement, values] of list) await window.__studybloomE2E!.execute(statement, values)
  }, statements)
}

export interface GeometryContext {
  /** The viewport width being measured. */
  width: number
  /** The sidebar layout (from 768px): menus are dropdowns, dialog buttons share a row. */
  wide: boolean
}

export interface VisualScreen {
  /** Name of the screenshot file and of the test. */
  name: string
  /** The route to open. */
  path: string
  /** Seeds the catalogue and the library (learner screens) before `path` is opened. */
  library?: boolean
  /** Opens the page as an admin. */
  admin?: boolean
  /** Backend answers the first render needs (see openSignedIn). */
  mocks?: (page: Page) => Promise<void>
  /** Brings the page to the state to record and waits for the element that proves it is there. Never a timeout. */
  ready: (page: Page) => Promise<void>
  /** Layout rules of this screen; run at every geometry width, after the page-wide checks. */
  geometry?: (page: Page, context: GeometryContext) => Promise<void>
  /** More containers that scroll sideways on purpose (expectWithinViewport). */
  scrollers?: readonly string[]
  /** Also recorded in the dark theme, on the phone project. */
  dark?: boolean
  /** Set with the reason when the screen is measured but not recorded (its pixels depend on the machine). */
  noScreenshot?: string
}

/**
 * Opens a screen in the baseline's fixed environment: the page clock stands at VISUAL_NOW, the browser reports that it is
 * offline, and the backend is cut as in every signed-in spec. Offline is the one sync state that does not change while the
 * page is open: with the backend cut, an "online" browser moves between "syncing" and "sync error" as it retries, and after
 * a while offers a reload in a toast.
 */
export async function openVisual(page: Page, screen: Pick<VisualScreen, 'path' | 'library' | 'admin' | 'mocks'>): Promise<void> {
  await page.clock.setFixedTime(new Date(VISUAL_NOW))
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, get: () => false }))
  if (screen.library !== true) {
    await openSignedIn(page, screen.path, { ...(screen.admin === true ? { admin: true } : {}), ...(screen.mocks === undefined ? {} : { mocks: screen.mocks }) })
    return
  }
  // The shell must be up before the local database can be seeded; the screen is then loaded afresh on its own data.
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await seedLibrary(page)
  await page.goto(screen.path)
}

/** Waits until what is drawn no longer changes on its own: content loaded, the app's fonts in use, animations over, layout done. */
export async function settle(page: Page): Promise<void> {
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0)
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready
    // A pulse or a spinner never finishes; the screenshot freezes those itself.
    const finite = document.getAnimations().filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.allSettled(finite.map((animation) => animation.finished))
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    // The official theme uses Tailwind's default (system) font stack: no web font of the app to wait for, only
    // faces the page itself may still be loading.
    return { loading: [...document.fonts].filter((face) => face.status === 'loading').length }
  })
  expect(fonts, 'fonts are still loading').toEqual({ loading: 0 })
}

async function compare(page: Page, testInfo: TestInfo, name: string, skipReason: string | undefined): Promise<void> {
  const reason = skipReason ?? (comparesScreenshots() ? undefined : 'screenshots are compared only where the baseline was recorded (e2e/visual-env.ts)')
  if (reason !== undefined) {
    testInfo.annotations.push({ type: 'screenshot not compared', description: reason })
    return
  }
  // A pointer left over a control would record its hover state.
  await page.mouse.move(0, 0)
  await expect(page, `"${name}" no longer matches its baseline. Look at the diff image in the report before anything else; update the baseline only for a change that was meant (${GUIDE}).`).toHaveScreenshot(`${name}.png`)
}

async function run(page: Page, testInfo: TestInfo, screen: VisualScreen, theme: 'light' | 'dark'): Promise<void> {
  const project = testInfo.project.name as keyof typeof VISUAL_VIEWPORT
  const viewport = VISUAL_VIEWPORT[project]
  if (viewport === undefined) throw new Error(`"${project}" is not a visual project (e2e/visual-env.ts)`)

  await openVisual(page, screen)
  await screen.ready(page)
  await settle(page)
  await compare(page, testInfo, theme === 'dark' ? `${screen.name}-dark` : screen.name, screen.noScreenshot)
  // The dark theme changes colours, not boxes: the geometry is measured once, in the light run.
  if (theme === 'dark') return

  for (const width of [viewport.width, ...(GEOMETRY_ONLY_WIDTHS[project] ?? [])]) {
    await test.step(`geometry at ${width}px`, async () => {
      if (width !== viewport.width) {
        await page.setViewportSize({ width, height: viewport.height })
        await settle(page)
      }
      // Measured like any web-first assertion: retried while the layout is still settling after a load or a resize
      // (an effect that re-measures, a media query that flips), failing once the same fault is still there at the end.
      await expect(async () => {
        await expectWithinViewport(page, { ...(screen.scrollers === undefined ? {} : { scrollers: screen.scrollers }) })
        await screen.geometry?.(page, { width, wide: width >= WIDE_FROM })
      }).toPass({ timeout: GEOMETRY_SETTLE_MS })
    })
  }
}

/**
 * Declares one test per screen (screenshot at the project's viewport, geometry at every width of the project), and for the
 * screens marked `dark` a second screenshot in the dark theme on the phone project.
 */
export function defineVisualScreens(screens: readonly VisualScreen[]): void {
  for (const screen of screens) {
    test(screen.name, async ({ page }, testInfo) => run(page, testInfo, screen, 'light'))
  }
  const dark = screens.filter((screen) => screen.dark === true)
  if (dark.length === 0) return
  test.describe('dark theme', () => {
    test.use({ colorScheme: 'dark' })
    for (const screen of dark) {
      test(screen.name, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== VISUAL_MOBILE, 'the dark theme is recorded on the phone project only')
        await run(page, testInfo, screen, 'dark')
      })
    }
  })
}
