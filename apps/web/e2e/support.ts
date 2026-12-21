import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page, type Route, type TestInfo } from '@playwright/test'

import { FULL_RUN } from './run-mode.js'

/** Shared helpers of the signed-in specs: a stored session and a cut backend. */

// The hook an e2e build puts on window (apps/web/src/app/providers/e2e-hooks.ts).
declare global {
  interface Window {
    __studybloomE2E?: {
      execute(sql: string, parameters?: unknown[]): Promise<void>
      executeAll(statements: readonly (readonly [string, unknown[]])[]): Promise<void>
      getAll(sql: string, parameters?: unknown[]): Promise<unknown[]>
    }
  }
}

export const SESSION_KEY = 'sb-zrzibcjffwozemjlmdcp-auth-token'
export const OWNER_KEY = 'studybloom.localDatabaseOwner'
export const USER_ID = '00000000-0000-4000-8000-000000000001'
export const EMAIL = 'offline@example.com'

function storedSession(defaultSite: string | undefined) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const expiresAt = Math.floor(Date.now() / 1000) + 3600
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: USER_ID, exp: expiresAt, role: 'authenticated' })}.signature`
  return {
    access_token: token,
    refresh_token: 'refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user: { id: USER_ID, email: EMAIL, aud: 'authenticated', app_metadata: {}, user_metadata: defaultSite === undefined ? {} : { default_site: defaultSite } },
  }
}

let sessionSeeds = 0

/**
 * A speech engine for a spec that looks at reading (call it before `openSignedIn`): `voices` are the languages the device has a
 * voice for (a language without one is skipped silently by the app, and its speaker button is not offered), `fail` makes every
 * reading end in a voice error, `speakMs` how long a reading lasts (0: it ends at once). What is read is collected in `window.__spoken`. Without this a headless browser has no voice.
 */
export async function installSpeech(page: Page, { voices = ['en-US'], fail = false, speakMs = 0 }: { voices?: string[]; fail?: boolean; speakMs?: number } = {}) {
  await page.addInitScript(
    ([langs, failing, duration]) => {
      const spoken: string[] = []
      Object.assign(window, { __spoken: spoken })
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          speak: (utterance: SpeechSynthesisUtterance) => {
            spoken.push(utterance.text)
            setTimeout(() => {
              if (failing) utterance.onerror?.({ error: 'synthesis-failed' } as SpeechSynthesisErrorEvent)
              else utterance.onend?.(new Event('end') as SpeechSynthesisEvent)
            }, duration)
          },
          cancel: () => undefined,
          getVoices: () => langs.map((lang) => ({ lang, name: `Test ${lang}`, default: true, localService: true, voiceURI: `test-${lang}` })),
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        },
      })
    },
    [voices, fail, speakMs] as const,
  )
}

/**
 * Opens `path` signed in (as an admin when `admin`, with the landing site they remembered, if any) with the network to Supabase and PowerSync cut: the session
 * is a stored, unexpired token, so supabase-js needs no request to restore it. `mocks` registers the backend answers the first render needs
 * (mockDashboard...): routes added there win over the cut, and are in place before the page asks.
 * Skips the test when the build has no Supabase env (CI).
 */
export async function openSignedIn(
  page: Page,
  path: string,
  { admin = false, defaultSite, mocks, hints = false }: { admin?: boolean; defaultSite?: 'ask' | 'client' | 'admin'; mocks?: (page: Page) => Promise<void>; hints?: boolean } = {},
) {
  await page.route(/supabase\.co|powersync\.journeyapps\.com/, (route) => route.abort('internetdisconnected'))
  // The roles come from fc_accounts_list_my_roles() (public.user_roles), so the fake session answers it itself.
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_accounts_list_my_roles/, (route) => route.fulfill({ json: admin ? ['admin'] : [] }))
  await mocks?.(page)
  // The session is stored before the app's first script runs, so one page load is enough. Once per tab only (the flag lives in
  // sessionStorage): a later reload or navigation must not sign the user back in after a sign-out.
  sessionSeeds += 1
  await page.addInitScript(
    ([key, session, flag, withHints]) => {
      try {
        if (sessionStorage.getItem(flag) !== null) return
        sessionStorage.setItem(flag, '1')
        localStorage.setItem(key, session)
        // The first-run hints of the study screens (swipe, reading speed) cover the cards: seen already, unless a spec is about them.
        if (!withHints) {
          localStorage.setItem('studybloom.review-swipe-hint', '1')
          localStorage.setItem('studybloom.speech-rate-hint', '1')
        }
      } catch {
        // about:blank and other pages without storage.
      }
    },
    [SESSION_KEY, JSON.stringify(storedSession(defaultSite)), `e2e.sessionSeed.${process.pid}.${sessionSeeds}`, hints] as const,
  )
  await page.goto(path)
  // The admin site on a phone keeps its menu in a drawer (opened from the top bar), so only the button is on screen.
  const shell = page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    // The admin site's side bar on a desktop (app/admin, M24 step 1).
    .or(page.getByRole('navigation', { name: 'Điều hướng bên' }))
    .or(page.getByRole('button', { name: 'Mở menu quản trị' }))
    .first()
  const unconfigured = page.getByText('Ứng dụng chưa được cấu hình kết nối máy chủ nên chưa thể đăng nhập.')
  await expect(shell.or(unconfigured)).toBeVisible()
  test.skip(await unconfigured.isVisible(), 'build has no Supabase env')
}

/** Runs SQL on the local database through the e2e-only hook (src/app/providers/e2e-hooks.ts). */
export async function localSql(page: Page, sql: string, parameters: unknown[] = []): Promise<void> {
  await page.waitForFunction(() => window.__studybloomE2E !== undefined)
  await page.evaluate(([statement, values]) => window.__studybloomE2E!.execute(statement, values), [sql, parameters] as const)
}

/** Rows of a local query through the same hook. */
export async function localRows(page: Page, sql: string, parameters: unknown[] = []): Promise<unknown[]> {
  await page.waitForFunction(() => window.__studybloomE2E !== undefined)
  return page.evaluate(([statement, values]) => window.__studybloomE2E!.getAll(statement, values), [sql, parameters] as const)
}

const DAY = 86_400_000

/**
 * The reference rows the first sync would bring: two languages, the five games,
 * the account's nine SRS boxes and study settings with shuffling off (stable order).
 */
export async function seedCatalogue(page: Page) {
  const statements: [string, unknown[]][] = [
    ["INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'en', 'English', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')", []],
    // Same values as supabase/migrations/20261212150000_seed_reference_catalogues.sql (a few are enough for the screens).
    ["INSERT INTO parts_of_speech (id, code, abbreviation) VALUES ('1', 'verb', 'v.'), ('2', 'noun', 'n.'), ('3', 'adjective', 'adj.')", []],
    ["INSERT INTO study_games (id, code, sort_order) VALUES ('1','review',1),('2','match',2),('3','guess',3),('4','recall',4),('5','fill',5)", []],
  ]
  const boxes = [0, 1, 2, 3, 4, 5, 6, 7, 100]
  for (const [index, position] of boxes.entries()) {
    const interval = position >= 1 && position <= 7 ? [1, 2, 3, 7, 14, 30, 90][position - 1]! * DAY : 0
    statements.push([
      "INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'move_to_first_box', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')",
      [`00000000-0000-4000-8000-0000000001${String(index).padStart(2, '0')}`, USER_ID, position, interval, Math.floor((index * 100) / 8)],
    ])
  }
  statements.push(['INSERT INTO study_settings (id, owner_id, shuffle_cards, window_size) VALUES (?, ?, 0, 5)', [USER_ID, USER_ID]])
  // One round trip to the page for the whole catalogue; the statements still run in order.
  await page.waitForFunction(() => window.__studybloomE2E !== undefined)
  await page.evaluate(async (list) => {
    for (const [statement, values] of list) await window.__studybloomE2E!.execute(statement, values)
  }, statements)
}

/** Creates deck `name` (English → Vietnamese) from the deck list and opens its page. Needs seedCatalogue. */
export async function createEmptyDeck(page: Page, name: string) {
  await chooseDeckListAction(page, 'Tạo bộ thẻ')
  await page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' }).fill(name)
  await page.getByRole('combobox', { name: 'Mặt trước · từ vựng Ngôn ngữ' }).click()
  await page.getByRole('option', { name: 'English' }).click()
  await page.getByRole('combobox', { name: 'Mặt sau · nghĩa Ngôn ngữ' }).click()
  await page.getByRole('option', { name: 'Vietnamese' }).click()
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await expect(page).toHaveURL(/\/decks$/)
  await openDeckFromList(page, name)
}

/** Opens a deck's page from the deck list: a tap on the deck's card (its name) opens it. */
export async function openDeckFromList(page: Page, name: string) {
  await deckRow(page, name).click()
}

/** The main button of a deck's card in the deck list, named by the deck's name. */
export function deckRow(page: Page, name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return page.getByRole('list', { name: 'Bộ thẻ' }).getByRole('button', { name: new RegExp(`^${escaped}( |$)`) })
}

/** The whole card of a deck in the deck list (cover, counts, progress, quick action, "⋯"). */
export function deckCard(page: Page, name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return page.getByRole('list', { name: 'Bộ thẻ' }).getByRole('listitem').filter({ has: page.getByRole('button', { name: new RegExp(`^${escaped}( |$)`) }) })
}

/** Opens the "⋯" actions of a deck in a list: a bottom sheet on a phone, a dropdown from `md`. */
export async function openDeckActions(page: Page, name: string) {
  await page.getByRole('button', { name: `Thao tác cho ${name}`, exact: true }).click()
}

/** Creates deck `name` (English → Vietnamese) from the deck list and adds `cards` with the keyboard. Needs seedCatalogue. */
export async function createDeckWithCards(page: Page, name: string, cards: readonly (readonly [string, string])[]) {
  await createEmptyDeck(page, name)
  await page.getByRole('button', { name: 'Thêm thẻ' }).click()
  const firstSide = page.getByRole('group', { name: 'Mặt trước · English' }).getByRole('textbox', { name: /Nội dung/ })
  for (const [word, meaning] of cards) {
    await expect(firstSide).toBeFocused()
    await page.keyboard.type(word)
    await page.keyboard.press('Tab')
    await page.keyboard.type(meaning)
    await page.keyboard.press('Enter')
  }
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('listitem')).toHaveCount(cards.length)
}

/**
 * Clicks a create action of the deck list: the empty state's plain button, or an item of the header's "Thêm bộ thẻ"
 * menu. "Nhập thẻ" is the import action ("Nhập từ tệp").
 */
export async function chooseDeckListAction(page: Page, action: 'Tạo bộ thẻ' | 'Nhập thẻ') {
  const name = action === 'Nhập thẻ' ? 'Nhập từ tệp' : action
  const menu = page.getByRole('button', { name: 'Thêm bộ thẻ', exact: true })
  const plain = page.getByRole('main').getByRole('button', { name, exact: true })
  // The screen may still be drawing: wait until either form of the action is on screen.
  await expect(menu.or(plain).first()).toBeVisible()
  if (await plain.isVisible()) {
    await plain.click()
    return
  }
  await menu.click()
  await page.getByRole('menuitem', { name, exact: true }).click()
}

/** An item of a menu (the deck page's "Quản lý bộ thẻ", a selection's "Thao tác"...): a menu item from `md`, a row of the bottom sheet on a phone. */
export function deckMenuItem(page: Page, name: string | RegExp) {
  return page.getByRole('menuitem', { name }).or(page.getByRole('dialog').getByRole('button', { name }))
}

/**
 * The deck page's own menu (the top bar's "⋯", named "Thao tác cho {deck}" after the page's title): the same official
 * deck menu as a deck card's "⋯" (SCR-C-DECK-MENU), a bottom sheet on a phone and a dropdown from `md`.
 */
export async function deckPageMenu(page: Page) {
  // Right after a tap on a deck the heading can still be the list's ("Bộ thẻ"): wait for the page's own menu button, which is
  // named after the deck's title, to match the heading.
  const menu = page.getByRole('heading', { level: 1 }).first()
  await expect
    .poll(async () => {
      const title = (await menu.textContent())?.trim() ?? ''
      return title !== '' && (await page.getByRole('button', { name: `Thao tác cho ${title}`, exact: true }).count()) > 0
    })
    .toBe(true)
  const title = (await menu.textContent())?.trim() ?? ''
  return page.getByRole('button', { name: `Thao tác cho ${title}`, exact: true })
}

/** Opens the deck page's menu ("Quản lý bộ thẻ" was its name before the redesign; kept as the argument for the call sites). */
export async function chooseDeckMenuItem(page: Page, _menu: 'Quản lý bộ thẻ', name: string | RegExp) {
  await (await deckPageMenu(page)).click()
  await deckMenuItem(page, name).click()
}

/**
 * An item of the "⋯" menu of a deck's card in a list (root or sub-deck list): the deck's own menu, one level up. A deck of
 * sub-decks is managed only from there (BUSINESS_RULES §6b); a deck of cards also from its own page's "Quản lý bộ thẻ".
 */
export async function chooseDeckRowMenuItem(page: Page, deck: string, name: string | RegExp) {
  await openDeckActions(page, deck)
  await deckMenuItem(page, name).click()
}

/**
 * A create action ("Thêm thẻ", "Tạo bộ con") of a deck page. A deck holds cards or sub-decks (BUSINESS_RULES §6b):
 * "Thêm thẻ" is an item of the top bar's deck menu (`deckPageMenu`) while it fits. "Tạo bộ con" is the empty state's button of an
 * empty deck, and an item of the same menu on a deck of sub-decks.
 */
export async function chooseDeckCreate(page: Page, name: 'Thêm thẻ' | 'Tạo bộ con') {
  if (name === 'Thêm thẻ') {
    await chooseDeckMenuItem(page, 'Quản lý bộ thẻ', name)
    return
  }
  const plain = page.getByRole('button', { name, exact: true })
  // The deck's own page, settled: its "Quản lý bộ thẻ" menu is drawn with the deck's data, together with the empty
  // deck's button when there is one. The deck list has no such menu, and its search button can still be on screen for a
  // moment after the URL has changed, so the search button does not tell the two pages apart.
  await expect(page).toHaveURL(/\/decks\/(?!new\b|import\b|learn\b|review\b)[^/?]+(\?.*)?$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(await deckPageMenu(page)).toBeVisible()
  if (await plain.isVisible()) {
    await plain.click()
    return
  }
  await chooseDeckMenuItem(page, 'Quản lý bộ thẻ', name)
}

/**
 * From md a deck menu lists its other study modes in the "Học theo cách khác" submenu: open it (a phone's sheet has the modes
 * as tiles at the top and needs nothing). Call it with the menu open.
 */
export async function openModesSubmenu(page: Page) {
  const submenu = page.getByRole('menuitem', { name: 'Học theo cách khác' })
  const tiles = page.getByRole('region', { name: 'Học theo cách khác' })
  // Wait for whichever form the menu has taken before looking at it.
  await expect(submenu.or(tiles)).toBeVisible()
  if (await submenu.isVisible()) await submenu.click()
}

/** Opens a deck page's "⋮" menu, which starts with its study modes (BUSINESS_RULES §6b): a bottom sheet on a phone, a menu from `md`. */
export async function openMoreModes(page: Page) {
  await (await deckPageMenu(page)).click()
  await openModesSubmenu(page)
}

/** A study mode of a deck page's "⋮" menu ("Học mới · 2", "Ôn sớm", "Kiểm tra · 1", "Một game", "Tự phát"); open it first with `openMoreModes`. */
export function deckMoreMode(page: Page, name: string | RegExp) {
  return page.getByRole('menuitem', { name }).or(page.getByRole('dialog').getByRole('button', { name }))
}

/**
 * The deck page's one study button (the summary card's: "Bắt đầu học · N" for new cards, "Ôn ngay · N" for due ones,
 * "Tiếp tục học" with a session open). The other modes are in the "⋮" menu (`openMoreModes`).
 */
export function deckStudyButton(page: Page) {
  return page.getByRole('region', { name: 'Việc cần làm của bộ' }).getByRole('button', { name: /^(Bắt đầu học|Ôn ngay|Tiếp tục học)/ })
}

/**
 * Waits until every finite animation on the page has finished (a sheet sliding in, a menu growing). A box measured before
 * that is somewhere else once it ends, and a touch at that point lands on another control; under load the slide is slow.
 */
export async function waitForAnimations(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity).map((animation) => animation.finished)))
}

/**
 * A finger held on `target` for 0.7 s through real touch events (pointerType "touch": a mouse press is not a long press, the
 * mouse has the menu path). The press starts a third of the way across the element, clear of a control at its end.
 */
export async function holdWithTouch(page: Page, target: Locator) {
  await waitForAnimations(page)
  const box = await target.boundingBox()
  if (box === null) throw new Error('the element to hold has no box')
  const cdp = await page.context().newCDPSession(page)
  const point = { x: box.x + box.width / 3, y: box.y + box.height / 2 }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
  await page.waitForTimeout(700)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}

/** The Review pager (the card carousel): the page being shown is the one that is not inert. */
export function reviewPager(page: Page) {
  return page.getByLabel('Xem lại thẻ', { exact: true })
}

/** The page of the Review pager being shown (the others, and the end page, are inert). */
export function currentReviewPage(page: Page) {
  return reviewPager(page).locator('[aria-roledescription="trang thẻ"]:not([inert])')
}

/** A real horizontal touch gesture on the Review pager: `from`/`to` are shares of its width (default: a full swipe to the next page). */
export async function swipeReviewCard(page: Page, pager = reviewPager(page), { from = 0.75, to = 0.25, release = true }: { from?: number; to?: number; release?: boolean } = {}) {
  // The touch goes to screen coordinates: bring the pager into view and let it settle first, or a page still laying out
  // (a long one such as /ui-kit, on a loaded machine) takes the swipe somewhere else and the card never moves.
  await pager.scrollIntoViewIfNeeded()
  const box = await pager.boundingBox()
  if (box === null) throw new Error('Review pager is not visible')
  const cdp = await page.context().newCDPSession(page)
  const y = box.y + Math.min(box.height * 0.3, 180)
  const startX = box.x + box.width * from
  const endX = box.x + box.width * to
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: startX, y }] })
    // Small steps with a pause between them, as a finger moves: the engine decides the gesture (drag or scroll) from the first moves.
    const steps = 12
    for (let step = 1; step <= steps; step += 1) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: startX + (endX - startX) * step / steps, y }] })
      await page.waitForTimeout(16)
    }
    if (release) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } finally {
    await cdp.detach()
  }
}

/** Next page of the Review pager: a swipe on a phone, the → key with the focus on the cards from `md` (or with `key`, for a test that is not about the gesture). */
export async function nextReviewCard(page: Page, scope: Page | import('@playwright/test').Locator = page, { key = false }: { key?: boolean } = {}) {
  const pager = scope.getByLabel('Xem lại thẻ', { exact: true })
  const shown = pager.locator('[aria-roledescription="trang thẻ"]:not([inert])')
  const label = async () => ((await shown.count()) === 0 ? 'end' : shown.first().getAttribute('aria-label'))
  const before = await label()
  const changed = async () => (await pager.count()) === 0 || (await label()) !== before
  if (!key && (page.viewportSize()?.width ?? 1280) < 768) {
    // A touch gesture on a loaded machine is now and then taken by the page still settling: make it again (never twice
    // once the page has turned, so one call is always one page).
    for (let attempt = 0; attempt < 3 && !(await changed()); attempt += 1) {
      await swipeReviewCard(page, pager)
      await expect.poll(changed, { timeout: 2000 }).toBe(true).catch(() => undefined)
    }
  } else {
    await pager.focus()
    await page.keyboard.press('ArrowRight')
  }
  // The page changed (or, from the last card, the game did): let the slide land before the next gesture grabs it mid-way.
  await expect.poll(changed).toBe(true)
  // From the last card the end page is shown: the game changes by itself, there is no slide to wait for.
  if ((await pager.count()) === 0 || (await shown.count()) === 0) return
  const track = pager.locator('[data-slot="carousel-content"]')
  let previous: number | undefined
  await expect
    .poll(
      async () => {
        const left = (await track.boundingBox())?.x
        const still = left === undefined || left === previous
        previous = left
        return still
      },
      { intervals: [80], timeout: 5000 },
    )
    .toBe(true)
}


const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }

/**
 * Answers the admin log page's two RPCs with `rows` (call after openSignedIn, which cuts the backend): the accounts
 * are gathered from the rows by owner (the row's `email`), and one account's logs are its rows, narrowed by kind of
 * device and version as the server does.
 */
export async function mockClientLogs(page: Page, rows: ReturnType<typeof clientLogRow>[]) {
  const bodyOf = (route: Route) => (route.request().postDataJSON() ?? {}) as Record<string, unknown>
  await page.route(/rest\/v1\/rpc\/fc_admin_list_client_log_accounts/, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    const { p_owner: owner, p_search: search } = bodyOf(route)
    const byOwner = new Map<string, ReturnType<typeof clientLogRow>[]>()
    for (const row of rows) byOwner.set(row.owner_id, [...(byOwner.get(row.owner_id) ?? []), row])
    const accounts = [...byOwner.values()]
      .map((own) => ({
        owner_id: own[0]!.owner_id,
        email: own[0]!.email,
        entries: own.length,
        devices: [...new Set(own.map((row) => row.device))].sort(),
        last_received_at: own.map((row) => row.received_at).sort().at(-1),
      }))
      .filter((account) => (owner === undefined || account.owner_id === owner) && (typeof search !== 'string' || account.email.includes(search)))
    return route.fulfill({ json: accounts, headers: CORS })
  })
  await page.route(/rest\/v1\/rpc\/fc_admin_list_client_logs/, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    const { p_owner: owner, p_device: device, p_app_version: version } = bodyOf(route)
    const matching = rows.filter((row) => row.owner_id === owner && (device == null || row.device === device) && (version == null || row.app_version === version))
    return route.fulfill({ json: matching.map(({ email: _email, ...row }) => row), headers: CORS })
  })
}

/** A row as `fc_admin_list_client_logs` returns it, with the account's `email` for the accounts mock. */
export function clientLogRow(overrides: Record<string, unknown> = {}) {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    received_at: '2026-11-09T10:00:01Z',
    occurred_at: '2026-11-09T10:00:00Z',
    level: 'error',
    logger: 'app-sync',
    message: 'PowerSync connect failed',
    details: 'TypeError: Failed to fetch',
    device_id: 'aaaaaaaa-1111-4111-8111-111111111111',
    owner_id: 'cccccccc-1111-4111-8111-111111111111',
    session_id: 'bbbbbbbb-1111-4111-8111-111111111111',
    app_version: 'abc1234',
    context: { online: true, installedApp: true, os: 'Android', browser: 'Chrome', path: '/decks' },
    device: 'Android|app',
    email: 'learner@example.com',
    ...overrides,
  } as { owner_id: string; email: string; device: string; received_at: string; app_version: string | null } & Record<string, unknown>
}

/** A row of the admin audit log as `fc_admin_list_audit_logs` returns it. */
export function auditLogRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 1, occurred_at: '2026-11-10T10:00:00Z', actor_id: 'aaaaaaaa-1111-4222-8333-444444444444', actor_email: 'admin@example.com',
    action: 'role.granted', target_type: 'user', target_id: 'bbbbbbbb-2222-4333-8444-555555555555', before: null, after: { role: 'editor' }, reason: null,
    ...overrides,
  }
}

/** Answers the audit log RPC with `rows` (the backend is otherwise cut). */
export async function mockAuditLogs(page: Page, rows: unknown[]): Promise<void> {
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_admin_list_audit_logs/, (route) => route.fulfill({ json: rows }))
}

const USER_ID_2 = 'cccccccc-2222-4333-8444-555555555555'

/** An account row as `fc_accounts_list_users` returns it. */
export function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: USER_ID_2, email: 'learner@example.com', created_at: '2026-11-01T00:00:00Z', last_sign_in_at: null, status: 'active', roles: [], is_super_admin: false, total: 1,
    ...overrides,
  }
}

/** Answers the account RPCs: the list with `rows`, one account with its details, and "not a super admin". */
export async function mockUsers(page: Page, rows: Record<string, unknown>[]): Promise<void> {
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_accounts_list_users/, (route) => route.fulfill({ json: rows }))
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_accounts_get_user/, (route) =>
    route.fulfill({ json: [{ ...rows[0], deactivated_at: null, deactivation_reason: null, deck_count: 3, card_count: 40, session_count: 7, last_study_at: '2026-11-08T00:00:00Z' }] }),
  )
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_accounts_check_super_admin/, (route) => route.fulfill({ json: false }))
}

/** An item of an admin account menu: a menu item from `md`, a row of the bottom sheet on a phone. */
export async function chooseMenuItem(page: Page, menu: string, name: string | RegExp) {
  await page.getByRole('button', { name: menu, exact: true }).click()
  await page.getByRole('menuitem', { name }).or(page.getByRole('dialog').getByRole('button', { name })).click()
}

/** The dashboard numbers as `fc_admin_get_dashboard_stats` returns them. */
export function dashboardStats() {
  const daily = Array.from({ length: 30 }, (_, index) => ({ day: `2026-10-${String(index + 1).padStart(2, '0')}`, sessions: index % 7, active_learners: index % 3, new_cards: index }))
  return {
    computed_at: '2026-11-10T12:00:00Z', accounts_total: 120, accounts_new_7d: 4, accounts_new_30d: 20, accounts_deactivated: 2,
    learners_active_today: 9, learners_active_7d: 40, learners_active_30d: 70, decks_total: 300, cards_total: 12000, cards_new_30d: 900,
    sessions_30d: 1500, device_errors_24h: 6, device_warnings_24h: 11, questions_in_review: 7, exams_draft: 2, daily,
  }
}

export async function mockDashboard(page: Page): Promise<void> {
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_admin_get_dashboard_stats/, (route) => route.fulfill({ json: dashboardStats() }))
}

/** Answers the settings RPC with one flag and one number. */
export async function mockSettings(page: Page): Promise<void> {
  const rows = [
    { key: 'feature.sample', value_type: 'boolean', value: false, default_value: false, description: 'An example flag (test data).', is_public: true, updated_at: '2026-11-10T00:00:00Z' },
    { key: 'limits.client_log_retention_days', value_type: 'number', value: 30, default_value: 30, description: 'How long device logs are kept.', is_public: false, updated_at: '2026-11-10T00:00:00Z' },
  ]
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_admin_list_settings/, (route) => route.fulfill({ json: rows }))
}

/** Answers the content tag and source RPCs. */
export async function mockContent(page: Page): Promise<void> {
  const tags = [
    { id: 't1', kind: 'exam', slug: 'topik-i', name: 'TOPIK I', sort_order: 1, archived_at: null, created_at: '2026-11-10T00:00:00Z' },
    { id: 't2', kind: 'skill', slug: 'reading', name: 'Reading', sort_order: 2, archived_at: null, created_at: '2026-11-10T00:00:00Z' },
  ]
  const sources = [{ id: 's1', name: 'Our team', author: 'A. Writer', url: null, license: 'self_authored', license_note: null, archived_at: null }]
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_content_list_content_tags/, (route) => route.fulfill({ json: tags }))
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_content_list_content_sources/, (route) => route.fulfill({ json: sources }))
}

/** Answers the media RPCs and the Storage upload; `registered` collects the bodies of register calls. */
export async function mockMedia(page: Page, calls: unknown[] = []): Promise<void> {
  const rows = [
    { id: 'm1', object_path: 'm1.mp3', kind: 'audio', mime_type: 'audio/mpeg', size_bytes: 2097152, original_name: 'lesson 1.mp3', status: 'draft', created_at: '2026-11-10T00:00:00Z' },
    { id: 'm2', object_path: 'm2.pdf', kind: 'document', mime_type: 'application/pdf', size_bytes: 4096, original_name: 'sheet.pdf', status: 'published', created_at: '2026-11-09T00:00:00Z' },
  ]
  const MIB = 1024 * 1024
  const rules = [
    { mime_type: 'audio/mpeg', kind: 'audio', extension: 'mp3', max_bytes: 20 * MIB },
    { mime_type: 'image/png', kind: 'image', extension: 'png', max_bytes: 5 * MIB },
    { mime_type: 'application/pdf', kind: 'document', extension: 'pdf', max_bytes: 10 * MIB },
    { mime_type: 'video/mp4', kind: 'video', extension: 'mp4', max_bytes: 100 * MIB },
  ]
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_media_list_media/, (route) => route.fulfill({ json: rows }))
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_media_get_media_rules/, (route) => route.fulfill({ json: rules }))
  // The Edge Function "media": each call is recorded in `calls`; the grant points at a fake R2 host answered below.
  await page.route(/supabase\.co\/functions\/v1\/media/, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204 })
    const body = route.request().postDataJSON() as { action: string; mimeType?: string }
    calls.push(body)
    if (body.action === 'upload-url') return route.fulfill({ json: { uploadId: 'u1', kind: 'audio', upload: { url: 'https://r2.test/uploads/u1?sig', method: 'PUT', headers: { 'Content-Type': body.mimeType ?? '' }, expiresAt: '2026-11-11T00:05:00Z' } } })
    if (body.action === 'complete-upload') return route.fulfill({ json: { assetId: 'u1' } })
    if (body.action === 'unpublish' || body.action === 'delete') return route.fulfill({ json: { id: 'x', cleanupPending: false } })
    return route.fulfill({ json: { id: 'x', url: 'https://media.test/x.mp3' } })
  })
  await page.route(/r2\.test\/uploads\//, (route) => {
    calls.push({ action: 'put-to-r2', contentType: route.request().headers()['content-type'] })
    return route.fulfill({ status: 200, body: '' })
  })
}

/** Answers the curated deck RPCs and the languages catalogue. */
export async function mockCuratedDecks(page: Page, imported: unknown[] = []): Promise<void> {
  const card = (id: string, position: number, first: string, second: string) => ({
    id, deck_id: 'd1', position, part_of_speech_id: null, first_text: first, first_transcription: null, first_example: null, first_note: null,
    second_text: second, second_transcription: null, second_example: null, second_note: null, created_at: '2026-11-10T00:00:00Z',
  })
  const summary = { id: 'd1', first_language_id: 1, second_language_id: 2, first_name: 'Greetings', second_name: 'Chào hỏi', status: 'draft', version: 0, source_id: 's1', card_count: 2, tag_ids: ['t1'], updated_at: '2026-11-10T00:00:00Z' }
  const detail = {
    deck: { id: 'd1', first_language_id: 1, second_language_id: 2, first_name: 'Greetings', second_name: 'Chào hỏi', description: 'Basic greetings', source_id: 's1', status: 'draft', version: 0, updated_at: '2026-11-10T00:00:00Z' },
    cards: [card('c1', 1, 'hello', 'xin chào'), card('c2', 2, 'goodbye', 'tạm biệt')],
    tag_ids: ['t1'],
  }
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_content_list_curated_decks_editor/, (route) => route.fulfill({ json: [summary] }))
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_content_get_curated_deck/, (route) => route.fulfill({ json: detail }))
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_content_import_curated_cards/, (route) => {
    const body = route.request().postDataJSON() as { p_cards: unknown[] }
    imported.push(body)
    return route.fulfill({ json: body.p_cards.length })
  })
  await page.route(/supabase\.co\/rest\/v1\/languages/, (route) => route.fulfill({ json: [{ id: 1, name: 'Korean' }, { id: 2, name: 'Vietnamese' }] }))
}

/** Answers the learner's library RPCs: one published deck (with `copies` already taken), its preview, and the clone call (`cloned` collects its bodies). */
export async function mockCuratedLibrary(page: Page, { copies = 0, cloned = [] as unknown[] }: { copies?: number; cloned?: unknown[] } = {}): Promise<void> {
  const deck = {
    id: 'd1', first_language_id: 1, second_language_id: 2, first_name: 'Greetings', second_name: 'Chào hỏi', description: 'Basic greetings', version: 1, card_count: 3,
    source_name: 'Our team', tags: [{ kind: 'exam', name: 'TOPIK I' }], my_copies: copies, my_latest_version: copies > 0 ? 1 : null, published_at: '2026-11-10T00:00:00Z',
  }
  const preview = {
    id: 'd1', first_language_id: 1, second_language_id: 2, first_name: 'Greetings', second_name: 'Chào hỏi', description: 'Basic greetings', version: 1, source_name: 'Our team', card_count: 3,
    cards: [
      { first_text: 'hello', first_transcription: null, first_example: 'Hello!', second_text: 'xin chào', second_transcription: null, second_example: null },
      { first_text: 'goodbye', first_transcription: null, first_example: null, second_text: 'tạm biệt', second_transcription: null, second_example: null },
    ],
  }
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_content_list_curated_decks/, (route) => route.fulfill({ json: [deck] }))
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_content_get_curated_deck_preview/, (route) => route.fulfill({ json: preview }))
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_content_clone_curated_deck/, (route) => {
    cloned.push(route.request().postDataJSON())
    return route.fulfill({ json: 'cccccccc-1111-4222-8333-444444444444' })
  })
  await page.route(/supabase\.co\/rest\/v1\/languages/, (route) => route.fulfill({ json: [{ id: 1, name: 'Korean' }, { id: 2, name: 'Vietnamese' }] }))
}

/** Answers fc_exams_get_exam_report for exam e1: a live version 2 with five handed-in attempts, and a closed version 1 nobody handed in. */
export async function mockExamReport(page: Page): Promise<void> {
  const report = [
    {
      version_id: 'v2', version: 2, unpublished_at: null, attempts: 6, finished: 5, mock_finished: 4, practice_finished: 1, average_score: 3.6, best_score: 6,
      questions: { q1: { answered: 5, correct: 5 }, q2: { answered: 4, correct: 1 }, q10: { answered: 5, correct: 3 } },
    },
    { version_id: 'v1', version: 1, unpublished_at: '2026-11-10T00:00:00Z', attempts: 1, finished: 0, mock_finished: 0, practice_finished: 0, average_score: null, best_score: null, questions: {} },
  ]
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_exams_get_exam_report/, (route) => route.fulfill({ json: report }))
}

/**
 * A link of the main navigation in the layout on screen. On a phone a page that is not pinned to the bottom bar sits
 * behind its "Thêm" cell, and the admin site's menu behind its top bar's ☰, so that is opened first.
 */
export async function navLink(page: Page, name: string): Promise<Locator> {
  // The admin site on a phone: its whole menu opens from the top bar (explorations/admin-shell).
  const adminMenu = page.getByRole('button', { name: 'Mở menu quản trị' })
  if (await adminMenu.isVisible()) {
    await adminMenu.click()
    return page.getByRole('dialog').getByRole('link', { name, exact: true })
  }
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')
  await nav.first().waitFor()
  const direct = nav.getByRole('link', { name, exact: true })
  if ((await direct.count()) > 0) return direct
  await nav.getByRole('button', { name: 'Thêm' }).click()
  return page.getByRole('dialog', { name: 'Các trang khác' }).getByRole('link', { name, exact: true })
}

type Json = Record<string, unknown>

/** A file as fc_exams_get_authoring names it. */
interface FakeMedia {
  id: string
  name: string
  kind: string
  status: 'draft' | 'published'
}

interface FakeQuestion {
  id: string
  type: 'mcq' | 'fill'
  prompt: string
  stem_boxes: string[]
  media: FakeMedia | null
  points: number
  options: { body: string; media: FakeMedia | null }[]
  correct: number | null
  accepted: string[] | null
  explanation: string
  tag_ids: string[]
}

interface FakeGroup {
  id: string
  instruction: string
  example: Json | null
  body: string
  transcript: string
  media: FakeMedia | null
  audio_start_ms: number | null
  option_kind: 'text' | 'image' | 'image_text'
  option_columns: 1 | 2 | 4
  prompt_mode: 'shown' | 'hidden'
  source_id: string | null
  questions: FakeQuestion[]
}

export interface FakeFrame {
  blueprint_id: string
  format_code: string
  format_name: string
  skill: 'listening' | 'reading'
  question_count: number
  duration_seconds: number
  max_score: number
  points: number[]
}

export interface FakeExam {
  id: string
  title: string
  code: string
  status: 'draft' | 'published'
  audio_mode: 'single' | 'per_group' | null
  audio_media: FakeMedia | null
  personal: boolean
  frame: FakeFrame
  groups: FakeGroup[]
  versions: Json[]
}

/** The authoring backend: the frames, the exams written so far, every call, and the files the media function holds. */
export interface AuthoringBackend {
  frames: FakeFrame[]
  exams: FakeExam[]
  calls: { name: string; body: Json }[]
  files: Map<string, FakeMedia>
}

const TOPIK_I_LISTENING_POINTS = [4, 4, 3, 3, 4, 3, 3, 3, 3, 4, 3, 3, 4, 3, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 3, 4, 3, 4]

/** The four frames the migration seeds (supabase/migrations/20261116010000_exam_authoring_simple.sql). */
export const FRAMES: FakeFrame[] = [
  { blueprint_id: 'b1', format_code: 'topik-i', format_name: 'TOPIK I (paper)', skill: 'listening', question_count: 30, duration_seconds: 2400, max_score: 100, points: TOPIK_I_LISTENING_POINTS },
  { blueprint_id: 'b2', format_code: 'topik-i', format_name: 'TOPIK I (paper)', skill: 'reading', question_count: 40, duration_seconds: 3600, max_score: 100, points: [] },
  { blueprint_id: 'b3', format_code: 'topik-ii', format_name: 'TOPIK II (paper)', skill: 'listening', question_count: 50, duration_seconds: 3600, max_score: 100, points: Array.from({ length: 50 }, () => 2) },
  { blueprint_id: 'b4', format_code: 'topik-ii', format_name: 'TOPIK II (paper)', skill: 'reading', question_count: 50, duration_seconds: 4200, max_score: 100, points: Array.from({ length: 50 }, () => 2) },
]

const fakeQuestion = (id: string, prompt: string, options: string[], correct: number | null, points: number): FakeQuestion => ({
  id, type: 'mcq', prompt, stem_boxes: [], media: null, points, options: options.map((body) => ({ body, media: null })), correct, accepted: null, explanation: '', tag_ids: [],
})

/**
 * Exam e1, a draft TOPIK I listening exam with one file for the whole exam: questions 1–2 (with a <보기>) and question 3 (picture
 * options without their pictures yet), one answer missing.
 */
export function sampleAuthoringExam(): FakeExam {
  const audio: FakeMedia = { id: 'a1', name: 'de-luyen-1.mp3', kind: 'audio', status: 'draft' }
  return {
    id: 'e1', title: 'Đề luyện TOPIK I số 1', code: 'mock-1', status: 'draft', audio_mode: 'single', audio_media: audio, personal: false, frame: FRAMES[0]!, versions: [],
    groups: [
      {
        id: 'g1', instruction: '※ [1～2] 다음을 듣고 <보기>와 같이 물음에 맞는 대답을 고르십시오.', example: { stem: '가: 공부를 해요?', options: ['네, 공부를 해요.', '아니요, 공부예요.'], answer: 1 },
        body: '', transcript: '', media: audio, audio_start_ms: 30000, option_kind: 'text', option_columns: 2, prompt_mode: 'hidden', source_id: null,
        questions: [fakeQuestion('q1', '', ['네, 사과가 있어요.', '아니요, 사과가 없어요.'], 1, 4), fakeQuestion('q2', '', ['네, 학생이에요.', '아니요, 학생이 아니에요.'], null, 4)],
      },
      {
        id: 'g2', instruction: '※ [3] 다음 대화를 듣고 알맞은 그림을 고르십시오.', example: null, body: '', transcript: '여자: 이 가방 얼마예요?', media: audio, audio_start_ms: 95000,
        option_kind: 'image', option_columns: 2, prompt_mode: 'shown', source_id: null,
        questions: [fakeQuestion('q3', '여자가 산 물건을 고르십시오.', ['가방', '모자', '신발', '우산'], 1, 3)],
      },
    ],
  }
}

export function authoringBackend(exams: FakeExam[] = [sampleAuthoringExam()]): AuthoringBackend {
  return { frames: FRAMES, exams, calls: [], files: new Map() }
}

function authoringJson(exam: FakeExam): Json {
  let next = 1
  const groups = exam.groups.map((group, index) => {
    const first = next
    const questions = group.questions.map((question) => ({ ...question, number: next++ }))
    return { ...group, position: index + 1, first_number: first, questions }
  })
  const { frame } = exam
  return {
    exam: { id: exam.id, title: exam.title, code: exam.code, status: exam.status, audio_mode: exam.audio_mode, audio_media: exam.audio_media, personal: exam.personal },
    frame: { format_code: frame.format_code, format_name: frame.format_name, skill: frame.skill, question_count: frame.question_count, duration_seconds: frame.duration_seconds, max_score: frame.max_score, points: frame.points.length === 0 ? null : frame.points },
    groups,
  }
}

/** The server's check of fc_exams_check_exam, for the issues the authoring screen shows. */
function checkJson(exam: FakeExam): Json {
  const authoring = authoringJson(exam) as { groups: (Omit<FakeGroup, 'questions'> & { position: number; questions: (FakeQuestion & { number: number })[] })[] }
  const questions = authoring.groups.flatMap((group) => group.questions.map((question) => ({ group, question })))
  const count = questions.length
  const score = questions.reduce((sum, { question }) => sum + question.points, 0)
  const { frame } = exam
  const issues: Json[] = []
  if (exam.groups.length === 0) issues.push({ code: 'no_items' })
  if (count !== frame.question_count) issues.push({ code: 'count_mismatch', skill: frame.skill, expected: frame.question_count, actual: count })
  if (score !== frame.max_score) issues.push({ code: 'score_mismatch', skill: frame.skill, expected: frame.max_score, actual: score })
  for (const { group, question } of questions) {
    const answered = question.type === 'mcq' ? question.correct !== null : (question.accepted ?? []).length > 0
    if (!answered) issues.push({ code: 'answer_missing', position: group.position, number: question.number })
  }
  for (const { group, question } of questions) {
    if (question.type === 'mcq' && question.options.some((option) => option.body.trim() === '' && option.media === null)) issues.push({ code: 'option_missing', position: group.position, number: question.number })
  }
  for (const { group, question } of questions) {
    if (question.type === 'mcq' && group.option_kind !== 'text' && question.options.some((option) => option.media === null)) issues.push({ code: 'option_image_missing', position: group.position, number: question.number })
  }
  if (frame.skill === 'listening') for (const group of authoring.groups) if (group.media === null) issues.push({ code: 'audio_missing', position: group.position })
  const files = [exam.audio_media, ...exam.groups.flatMap((group) => [group.media, ...group.questions.flatMap((question) => [question.media, ...question.options.map((option) => option.media)])])]
  const drafts = new Map(files.filter((file): file is FakeMedia => file !== null && file.status === 'draft').map((file) => [file.id, file]))
  for (const file of drafts.values()) issues.push({ code: 'media_not_published', media_id: file.id, name: file.name })
  return {
    ready: issues.length === 0,
    issues,
    sections: [{ skill: frame.skill, position: 1, question_count: frame.question_count, max_score: frame.max_score, duration_seconds: frame.duration_seconds, actual_count: count, actual_score: score }],
    items: authoring.groups.map((group) => ({
      position: group.position, group_id: group.id, skill: frame.skill, kind: frame.skill === 'listening' ? 'audio' : group.body === '' ? 'none' : 'passage', excerpt: group.body.slice(0, 120),
      media_id: group.media?.id ?? null, question_count: group.questions.length, score: group.questions.reduce((sum, question) => sum + question.points, 0), retired: 0,
    })),
    total_seconds: frame.duration_seconds,
  }
}

const optionReview = (position: number, body: string) => ({ position, body, media: null })
/** The draft as learners would get it (fc_exams_preview_exam): a listening group with its audio and a reading group with a fill question. */
const SAMPLE_REVIEW = {
  exam: { code: 'mock-1', title: 'Đề luyện TOPIK I số 1' },
  sections: [
    { skill: 'listening', question_count: 2, duration_seconds: 600, max_score: 4 },
    { skill: 'reading', question_count: 2, duration_seconds: 900, max_score: 4 },
  ],
  groups: [
    { ref: 'g1', skill: 'listening', kind: 'audio', body: '', media: { id: 'm1', kind: 'audio', mime_type: 'audio/mpeg' }, questions: [
      { ref: 'q1', type: 'mcq', prompt: '여기는 어디입니까?', media: null, points: 2, options: [optionReview(1, '가게'), optionReview(2, '은행'), optionReview(3, '병원'), optionReview(4, '학교')], answer: { correct: 1, explanation: 'Người nói trả tiền ở quầy.' } },
      { ref: 'q2', type: 'mcq', prompt: '무엇을 샀습니까?', media: null, points: 2, options: [optionReview(1, '우유'), optionReview(2, '빵')], answer: { correct: 2, explanation: '' } },
    ] },
    { ref: 'g2', skill: 'reading', kind: 'passage', body: '구립 도서관 주말 독서 모임에 오세요. 매주 토요일 오전 10시에 모입니다.', media: null, questions: [
      { ref: 'q3', type: 'mcq', prompt: '독서 모임은 언제 합니까?', media: null, points: 2, options: [optionReview(1, '금요일 오전'), optionReview(2, '토요일 오전')], answer: { correct: 2, explanation: '' } },
      { ref: 'q4', type: 'fill', prompt: '모임은 몇 시에 시작합니까?', media: null, points: 2, options: [], answer: { correct: ['10시', '열 시'], explanation: '' } },
    ] },
  ],
}

/**
 * Answers the exam authoring RPCs (supabase/migrations/20261116010000_exam_authoring_simple.sql and
 * 20261117010000_exam_authoring_fixes.sql) from `backend`, as the server
 * would: the frames, creating and editing an exam, its groups and questions, its check, publishing, and the draft's review. With
 * `media`, it also answers the media function (uploads get ids f1, f2…; publishing marks a file published). An exam that is not in
 * the backend reads as someone else's (42501).
 */
export async function mockExamBuilder(page: Page, backend: AuthoringBackend = authoringBackend(), { media = false }: { media?: boolean } = {}): Promise<AuthoringBackend> {
  const refuse = (route: Route) => route.fulfill({ status: 403, json: { code: '42501', message: 'not yours' } })
  const fileOf = (id: unknown): FakeMedia | null => (typeof id === 'string' ? (backend.files.get(id) ?? { id, name: `${id}.bin`, kind: 'image', status: 'draft' }) : null)
  const examOf = (id: unknown) => backend.exams.find((exam) => exam.id === id)
  await page.route(/supabase\.co\/rest\/v1\/rpc\/(exam_\w+|fc_exams_list_exams|fc_exams_get_exam|fc_exams_preview_exam|fc_exams_publish_exam|fc_exams_reopen_exam)(\?|$)/, async (route) => {
    const name = /rpc\/(\w+)/.exec(route.request().url())?.[1] ?? ''
    const body = (route.request().postDataJSON() ?? {}) as Json
    backend.calls.push({ name, body })
    const answer = (json: unknown) => route.fulfill({ json })
    switch (name) {
      case 'fc_exams_list_frames':
        return answer(backend.frames.map(({ points: _points, ...frame }) => frame))
      case 'fc_exams_list_exams':
        return answer(backend.exams.filter((exam) => !exam.personal).map((exam) => ({
          id: exam.id, code: exam.code, title: exam.title, status: exam.status, format_name: exam.frame.format_name, blueprint_id: exam.frame.blueprint_id, blueprint_version: 1,
          group_count: exam.groups.length, live_version: exam.versions.length > 0 ? exam.versions.length : null, version_count: exam.versions.length, updated_at: '2026-11-15T00:00:00Z',
        })))
      case 'fc_exams_create_exam': {
        const frame = backend.frames.find((candidate) => candidate.blueprint_id === body.p_blueprint_id)
        if (frame === undefined) return route.fulfill({ status: 400, json: { code: '23503', message: 'unknown frame' } })
        const id = `e${backend.exams.length + 10}`
        backend.exams.push({
          id, title: String(body.p_title), code: String(body.p_code), status: 'draft', audio_mode: (body.p_audio_mode as FakeExam['audio_mode']) ?? null, audio_media: null,
          personal: body.p_personal === true, frame, groups: [], versions: [],
        })
        return answer(id)
      }
      default:
        break
    }
    const exam = examOf(body.p_exam ?? body.p_id)
    if (exam === undefined) return refuse(route)
    switch (name) {
      case 'fc_exams_get_authoring':
        return answer(authoringJson(exam))
      case 'fc_exams_get_exam':
        return answer({
          exam: { id: exam.id, code: exam.code, title: exam.title, status: exam.status, vocabulary_deck_id: null },
          blueprint: { id: exam.frame.blueprint_id, version: 1, status: 'active', format_name: exam.frame.format_name },
          check: checkJson(exam),
          versions: exam.versions,
        })
      case 'fc_exams_preview_exam':
        return answer(SAMPLE_REVIEW)
      case 'fc_exams_update_exam': {
        exam.title = String(body.p_title)
        exam.code = String(body.p_code)
        exam.audio_mode = body.p_audio_mode as FakeExam['audio_mode']
        exam.audio_media = exam.audio_mode === 'single' ? fileOf(body.p_audio_media_id) : null
        if (exam.audio_mode === 'single') for (const group of exam.groups) group.media = exam.audio_media
        return route.fulfill({ status: 204 })
      }
      case 'fc_exams_save_group':
      case 'fc_exams_save_group_at': {
        const draft = body.p_group as Json
        const fields = {
          instruction: String(draft.instruction ?? ''), example: (draft.example as Json | null) ?? null, body: String(draft.body ?? ''), transcript: String(draft.transcript ?? ''),
          media: exam.audio_mode === 'single' ? exam.audio_media : fileOf(draft.media_id), audio_start_ms: exam.audio_mode === 'single' ? ((draft.audio_start_ms as number | null) ?? null) : null,
          option_kind: draft.option_kind as FakeGroup['option_kind'], option_columns: draft.option_columns as FakeGroup['option_columns'], prompt_mode: draft.prompt_mode as FakeGroup['prompt_mode'],
          source_id: (draft.source_id as string | null) ?? null,
        }
        const found = exam.groups.find((group) => group.id === body.p_id)
        if (found !== undefined) {
          Object.assign(found, fields)
          return answer(found.id)
        }
        const id = `g${exam.groups.length + 10}`
        const at = name === 'fc_exams_save_group_at' ? Number(body.p_position) - 1 : exam.groups.length
        exam.groups.splice(at, 0, { id, ...fields, questions: [] })
        return answer(id)
      }
      case 'fc_exams_place_group': {
        const index = exam.groups.findIndex((group) => group.id === body.p_id)
        if (index < 0) return refuse(route)
        const [moved] = exam.groups.splice(index, 1)
        exam.groups.splice(Number(body.p_position) - 1, 0, moved!)
        return route.fulfill({ status: 204 })
      }
      case 'fc_exams_delete_group':
        exam.groups = exam.groups.filter((group) => group.id !== body.p_id)
        return route.fulfill({ status: 204 })
      case 'fc_exams_move_group': {
        const index = exam.groups.findIndex((group) => group.id === body.p_id)
        const other = index + Number(body.p_delta)
        if (index >= 0 && other >= 0 && other < exam.groups.length) [exam.groups[index], exam.groups[other]] = [exam.groups[other]!, exam.groups[index]!]
        return route.fulfill({ status: 204 })
      }
      case 'fc_exams_save_question': {
        const group = exam.groups.find((candidate) => candidate.id === body.p_group)
        if (group === undefined) return refuse(route)
        const draft = body.p_question as Json
        const fields: Omit<FakeQuestion, 'id'> = {
          type: draft.type as FakeQuestion['type'], prompt: String(draft.prompt ?? ''), stem_boxes: (draft.stem_boxes as string[]) ?? [], media: fileOf(draft.media_id),
          points: Number(draft.points), options: ((draft.options as Json[]) ?? []).map((option) => ({ body: String(option.body ?? ''), media: fileOf(option.media_id) })),
          correct: (draft.correct as number | null) ?? null, accepted: (draft.accepted as string[] | null) ?? null, explanation: String(draft.explanation ?? ''), tag_ids: (draft.tag_ids as string[]) ?? [],
        }
        const found = group.questions.find((question) => question.id === body.p_id)
        if (found !== undefined) {
          Object.assign(found, fields)
          return answer(found.id)
        }
        const id = `q${exam.groups.flatMap((candidate) => candidate.questions).length + 10}`
        group.questions.push({ id, ...fields })
        return answer(id)
      }
      case 'fc_exams_add_blank_questions': {
        const group = exam.groups.find((candidate) => candidate.id === body.p_group)
        if (group === undefined) return refuse(route)
        const before = exam.groups.slice(0, exam.groups.indexOf(group)).reduce((sum, candidate) => sum + candidate.questions.length, 0)
        for (let index = 0; index < Number(body.p_count); index++) {
          const number = before + group.questions.length + 1
          const points = exam.frame.points[Math.min(number, exam.frame.points.length) - 1] ?? 1
          group.questions.push(fakeQuestion(`q${exam.groups.flatMap((candidate) => candidate.questions).length + 10}`, '', Array.from({ length: Number(body.p_options) }, () => ''), null, points))
        }
        return answer(Number(body.p_count))
      }
      case 'fc_exams_set_answers': {
        const questions = exam.groups.flatMap((group) => group.questions)
        const answers = body.p_answers as { number: number; correct: number }[]
        for (const { number, correct } of answers) {
          const question = questions[number - 1]
          if (question === undefined) return route.fulfill({ status: 400, json: { code: '22023', message: 'no such question' } })
          question.correct = correct
        }
        return answer(answers.length)
      }
      case 'fc_exams_delete_question':
        for (const group of exam.groups) group.questions = group.questions.filter((question) => question.id !== body.p_id)
        return route.fulfill({ status: 204 })
      case 'fc_exams_publish_exam':
        exam.status = 'published'
        exam.versions.unshift({ id: `v${exam.versions.length + 1}`, version: exam.versions.length + 1, blueprint_id: exam.frame.blueprint_id, total_questions: exam.frame.question_count, total_score: exam.frame.max_score, total_seconds: exam.frame.duration_seconds, published_at: '2026-11-15T00:00:00Z', unpublished_at: null })
        return route.fulfill({ status: 204 })
      case 'fc_exams_reopen_exam':
        exam.status = 'draft'
        return route.fulfill({ status: 204 })
      default:
        return route.fallback()
    }
  })
  if (media) {
    await page.route(/r2\.test\/authoring\//, (route) => route.fulfill({ status: 200, body: '' }))
    await page.route(/supabase\.co\/functions\/v1\/media/, (route) => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204 })
      const body = (route.request().postDataJSON() ?? {}) as Json
      backend.calls.push({ name: `media:${String(body.action)}`, body })
      if (body.action === 'upload-url') {
        const id = `f${backend.files.size + 1}`
        backend.files.set(id, { id, name: String(body.name), kind: String(body.mimeType).startsWith('audio') ? 'audio' : 'image', status: 'draft' })
        return route.fulfill({ json: { uploadId: id, kind: 'image', upload: { url: `https://r2.test/authoring/${id}`, method: 'PUT', headers: { 'Content-Type': String(body.mimeType) }, expiresAt: '2026-11-15T00:05:00Z' } } })
      }
      if (body.action === 'complete-upload') return route.fulfill({ json: { assetId: body.uploadId } })
      if (body.action === 'read-url') return route.fulfill({ json: { url: `https://r2.test/authoring/${String(body.id)}.mp3` } })
      if (body.action === 'publish') {
        for (const exam of backend.exams) {
          const all = [exam.audio_media, ...exam.groups.flatMap((group) => [group.media, ...group.questions.flatMap((question) => [question.media, ...question.options.map((option) => option.media)])])]
          for (const file of all) if (file !== null && file.id === body.id) file.status = 'published'
        }
        return route.fulfill({ json: { id: body.id } })
      }
      return route.fulfill({ status: 400, json: { error: { code: 'invalid_request', message: 'unknown' } } })
    })
  }
  return backend
}

/** Fails with a readable summary when axe finds WCAG 2.1 AA violations on the current page. */
export async function expectNoViolations(page: Page, label: string) {
  // Dialogs fade in; axe measured the colour mid-transition and reported a contrast below the token's. Wait for the animations to finish.
  // An infinite animation (a skeleton's pulse) never finishes: wait only for the finite ones.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity).map((animation) => animation.finished)))
  // Every WCAG 2.1 AA rule runs, color-contrast included (the official shadcn neutral theme replaced the Lucian
  // theme, whose colours were exempted, on 2026-11-15).
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const summary = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => `${node.target.join(' ')} ${node.failureSummary ?? ''}`.replace(/\s+/g, ' ')).slice(0, 5),
  }))
  expect(summary, `${label}: ${JSON.stringify(summary, null, 2)}`).toEqual([])
}

/**
 * Declares the tests of `define` once per color scheme: light in a development run, light and dark in a full run
 * (e2e/run-mode.ts). Reduced motion: axe samples colors, and text caught mid fade-in reads as a false low contrast.
 */
export function describeEachColorScheme(define: () => void) {
  const schemes = FULL_RUN ? (['light', 'dark'] as const) : (['light'] as const)
  for (const scheme of schemes) {
    test.describe(`${scheme} theme`, () => {
      test.use({ colorScheme: scheme, reducedMotion: 'reduce' })
      define()
    })
  }
}

/** Skips all but the first configured project, for a test that sets its own viewports and needs to run once. */
export function runInFirstProjectOnly(testInfo: TestInfo) {
  test.skip(testInfo.project.name !== testInfo.config.projects[0]?.name, 'the viewports are set here; one project is enough')
}

/** A list of the admin site by its name: rows on a phone, a table from md (admin list pattern, SCR-A-USERS). */
export function adminList(page: Page, name: string): Locator {
  return page.getByRole('list', { name, exact: true }).or(page.getByRole('table', { name, exact: true }))
}
