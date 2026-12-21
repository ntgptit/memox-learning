// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, expect, it, vi } from 'vitest'

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../index.html'), 'utf8')

function launch({ motion = true, navigation = 'navigate', mobile = false, coarse = false } = {}) {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') ? motion : coarse }))
  vi.stubGlobal('navigator', { userAgentData: { mobile }, userAgent: mobile ? 'Android' : 'Windows' })
  vi.stubGlobal('performance', { getEntriesByType: () => [{ type: navigation }] })
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML
  const splash = document.getElementById('launch')!
  const root = document.getElementById('root')!
  const fade = { onfinish: () => {}, cancel: vi.fn() }
  const animate = vi.fn(() => fade)
  Object.assign(splash, { animate })
  const script = splash.nextElementSibling!.textContent!
  window.eval(script)
  return { splash, root, animate, fade }
}

afterEach(() => {
  vi.runOnlyPendingTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

it('waits through an empty redirect and authentication before fading out', async () => {
  const { splash, root, animate, fade } = launch()
  root.innerHTML = '<main></main>'
  await Promise.resolve()
  expect(animate).not.toHaveBeenCalled()
  root.innerHTML = '<main data-slot="app-loading">Loading</main>'
  await Promise.resolve()
  expect(animate).not.toHaveBeenCalled()
  root.innerHTML = '<main>MemoX</main>'
  await vi.advanceTimersByTimeAsync(2199)
  expect(animate).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(100)
  expect(animate).toHaveBeenCalledOnce()
  expect(animate).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: 420 }))
  fade.onfinish()
  expect(splash.isConnected).toBe(false)
  expect(root.hasAttribute('inert')).toBe(false)
})

it('keeps the splash over navigation and the Home skeleton beyond the minimum duration', async () => {
  const { root, animate, splash } = launch()
  root.innerHTML = '<div data-slot="app-frame"><header>MemoX</header><main></main><nav>Học</nav></div>'
  await vi.advanceTimersByTimeAsync(2500)
  expect(animate).not.toHaveBeenCalled()
  const main = root.querySelector('main')!
  main.innerHTML = '<div data-launch-state="loading"><p role="status">Đang tải</p></div>'
  await vi.advanceTimersByTimeAsync(30000)
  expect(splash.isConnected).toBe(true)
  expect(animate).not.toHaveBeenCalled()
  main.firstElementChild!.setAttribute('data-launch-state', 'ready')
  await vi.advanceTimersByTimeAsync(50)
  expect(animate).toHaveBeenCalledOnce()
})

it('cancels an in-progress fade if loading resumes and reveals the retry screen', async () => {
  const { root, animate, fade } = launch()
  root.innerHTML = '<main>MemoX</main>'
  await vi.advanceTimersByTimeAsync(2400)
  expect(animate).toHaveBeenCalledOnce()
  root.innerHTML = '<main><div data-launch-state="loading">Đang tải</div></main>'
  await vi.advanceTimersByTimeAsync(50)
  expect(fade.cancel).toHaveBeenCalledOnce()
  root.innerHTML = '<main><div data-launch-state="error" role="alert">Thử lại</div></main>'
  await vi.advanceTimersByTimeAsync(50)
  expect(animate).toHaveBeenCalledTimes(2)
})

it('keeps a static logo for the full minimum after paint with reduced motion', async () => {
  const { splash, root, animate } = launch({ motion: false, navigation: 'reload' })
  root.textContent = 'MemoX'
  await vi.advanceTimersByTimeAsync(2200)
  expect(splash.isConnected).toBe(true)
  await vi.advanceTimersByTimeAsync(100)
  expect(animate).not.toHaveBeenCalled()
  expect(splash.isConnected).toBe(false)
})

it.each(['pointerdown', 'keydown'])('ignores accidental %s during launch', async (event) => {
  const { splash, root, animate } = launch()
  root.textContent = 'MemoX'
  splash.dispatchEvent(new Event(event, { bubbles: true }))
  await vi.advanceTimersByTimeAsync(1000)
  expect(root.hasAttribute('inert')).toBe(true)
  expect(splash.isConnected).toBe(true)
  expect(animate).not.toHaveBeenCalled()
})

it.each([
  { mobile: true, coarse: false },
  { mobile: false, coarse: true },
])('skips mobile reload before paint for %o', (device) => {
  const { splash, root } = launch({ ...device, navigation: 'reload' })
  expect(splash.isConnected).toBe(false)
  expect(root.hasAttribute('inert')).toBe(false)
})

it.each([
  { mobile: true, navigation: 'navigate' },
  { mobile: false, navigation: 'reload' },
])('shows the logo for %o', ({ mobile, navigation }) => {
  const { splash } = launch({ mobile, navigation })
  expect(splash.isConnected).toBe(true)
  expect(splash.hidden).toBe(false)
})

it('unblocks an unresponsive document when no page reports a state', async () => {
  const { splash } = launch()
  await vi.advanceTimersByTimeAsync(12500)
  expect(splash.isConnected).toBe(false)
})

it('announces loading status, reveals slow cue at 3500 ms and reload action at 12000 ms when stuck', async () => {
  document.documentElement.lang = 'vi'
  const { splash, root } = launch()
  root.innerHTML = '<main><div data-launch-state="loading">Đang tải</div></main>'
  const status = splash.querySelector('[role="status"]')!
  const retry = splash.querySelector<HTMLButtonElement>('.launch-retry')!
  expect(splash.getAttribute('aria-hidden')).toBeNull()
  expect(status.textContent).toContain('Đang chuẩn bị dữ liệu')
  expect(splash.hasAttribute('data-launch-slow')).toBe(false)
  expect(retry.hidden).toBe(true)
  await vi.advanceTimersByTimeAsync(3600)
  expect(splash.hasAttribute('data-launch-slow')).toBe(true)
  expect(retry.hidden).toBe(true)
  await vi.advanceTimersByTimeAsync(8500)
  expect(splash.isConnected).toBe(true)
  expect(retry.hidden).toBe(false)
  expect(retry.textContent).toBe('Tải lại')
})

it('localizes status and retry text for English and cleans up __launchReplay on finish', async () => {
  document.documentElement.lang = 'en'
  const { splash, root, fade } = launch()
  expect(splash.querySelector('[role="status"]')?.textContent).toContain('Preparing your study space')
  expect(splash.querySelector('.launch-retry')?.textContent).toBe('Reload')
  expect(typeof (window as unknown as { __launchReplay?: () => void }).__launchReplay).toBe('function')
  root.innerHTML = '<main>MemoX</main>'
  await vi.advanceTimersByTimeAsync(2400)
  fade.onfinish()
  expect((window as unknown as { __launchReplay?: () => void }).__launchReplay).toBeUndefined()
})

it('syncs theme-color meta tags when explicit theme is cached in sb.appearance', () => {
  vi.useFakeTimers()
  const doc = new DOMParser().parseFromString(html, 'text/html')
  document.head.innerHTML = doc.head.innerHTML
  localStorage.setItem('sb.appearance', JSON.stringify({ theme: 'dark', locale: 'en' }))
  const headScript = document.head.querySelector('script')!.textContent!
  window.eval(headScript)
  const metas = [...document.head.querySelectorAll('meta[name="theme-color"]')]
  expect(metas.length).toBe(2)
  expect(metas.every((meta) => meta.getAttribute('content') === '#121024')).toBe(true)
  localStorage.removeItem('sb.appearance')
  document.head.replaceChildren()
  document.documentElement.classList.remove('dark')
  document.documentElement.lang = 'vi'
})
