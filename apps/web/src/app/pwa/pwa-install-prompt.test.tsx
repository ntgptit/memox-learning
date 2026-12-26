import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { TestToasts } from '../../../tests/toast'
import { renderWithIntl } from '../../../tests/render'
import { assertScreenContracts } from '../../../tests/ui-contracts'

import { INSTALL_SNOOZE_MS, PwaInstallPrompt, type BeforeInstallPromptEvent, type PwaInstallEnvironment } from './pwa-install-prompt'

const TITLE = 'Cài MemoX lên máy'
const NOW = 1_800_000_000_000

function fakeEnvironment({ standalone = false, stored = {} as Record<string, string> } = {}) {
  const target = new EventTarget()
  const values = new Map(Object.entries(stored))
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }
  const environment: PwaInstallEnvironment = {
    target: target as unknown as PwaInstallEnvironment['target'],
    storage,
    isStandalone: () => standalone,
    now: () => NOW,
  }
  return { environment, target, values }
}

function installEvent(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const event = new Event('beforeinstallprompt', { cancelable: true })
  const prompt = vi.fn(async () => undefined)
  Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome }) })
  return { event, prompt }
}

function renderPrompt(environment: PwaInstallEnvironment) {
  return renderWithIntl(
    <TestToasts>
      <PwaInstallPrompt environment={environment} />
    </TestToasts>,
  )
}

const snoozeKey = 'studybloom.pwa-install-dismissed-at'

describe('PwaInstallPrompt', () => {
  it('offers the install when the browser says the app is installable, and opens the browser dialog on Install', async () => {
    const user = userEvent.setup()
    const { environment, target, values } = fakeEnvironment()
    renderPrompt(environment)
    const { event, prompt } = installEvent('accepted')

    act(() => void target.dispatchEvent(event))

    expect(event.defaultPrevented).toBe(true)
    expect(await screen.findByText(TITLE)).toBeInTheDocument()
    assertScreenContracts(document.body)
    await user.click(screen.getByRole('button', { name: 'Cài đặt', hidden: true }))
    expect(prompt).toHaveBeenCalledTimes(1)
    await waitFor(() => {
      expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    })
    expect(values.has(snoozeKey)).toBe(false)
  })

  it('shows one offer when the browser fires the event again', async () => {
    const { environment, target } = fakeEnvironment()
    renderPrompt(environment)
    act(() => void target.dispatchEvent(installEvent().event))
    act(() => void target.dispatchEvent(installEvent().event))
    expect(await screen.findAllByText(TITLE)).toHaveLength(1)
  })

  it('snoozes the offer when it is closed or the browser dialog is declined', async () => {
    const user = userEvent.setup()
    const closed = fakeEnvironment()
    const { unmount } = renderPrompt(closed.environment)
    act(() => void closed.target.dispatchEvent(installEvent().event))
    await user.click(await screen.findByLabelText('Dismiss notification'))
    expect(closed.values.get(snoozeKey)).toBe(String(NOW))
    unmount()

    const declined = fakeEnvironment()
    renderPrompt(declined.environment)
    act(() => void declined.target.dispatchEvent(installEvent('dismissed').event))
    await user.click(await screen.findByRole('button', { name: 'Cài đặt', hidden: true }))
    await waitFor(() => expect(declined.values.get(snoozeKey)).toBe(String(NOW)))
  })

  it('stays quiet while snoozed or when running as the installed app, and offers again after the snooze', async () => {
    const snoozed = fakeEnvironment({ stored: { [snoozeKey]: String(NOW - INSTALL_SNOOZE_MS + 1000) } })
    const { unmount } = renderPrompt(snoozed.environment)
    act(() => void snoozed.target.dispatchEvent(installEvent().event))
    const standalone = fakeEnvironment({ standalone: true })
    unmount()
    const second = renderPrompt(standalone.environment)
    act(() => void standalone.target.dispatchEvent(installEvent().event))
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    second.unmount()

    const expired = fakeEnvironment({ stored: { [snoozeKey]: String(NOW - INSTALL_SNOOZE_MS - 1) } })
    renderPrompt(expired.environment)
    act(() => void expired.target.dispatchEvent(installEvent().event))
    expect(await screen.findByText(TITLE)).toBeInTheDocument()
    assertScreenContracts(document.body)
  })

  it('closes the offer once the app is installed', async () => {
    const { environment, target, values } = fakeEnvironment()
    renderPrompt(environment)
    act(() => void target.dispatchEvent(installEvent().event))
    await screen.findByText(TITLE)
    act(() => void target.dispatchEvent(new Event('appinstalled')))
    await waitFor(() => {
      expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    })
    expect(values.has(snoozeKey)).toBe(false)
  })

  it('offers the install when beforeinstallprompt fired before mount', async () => {
    const user = userEvent.setup()
    const { event, prompt } = installEvent('accepted')
    let pending: BeforeInstallPromptEvent | null = event as BeforeInstallPromptEvent
    const { environment } = fakeEnvironment()
    environment.takePendingPrompt = () => {
      const next = pending
      pending = null
      return next
    }

    renderPrompt(environment)

    expect(await screen.findByText(TITLE)).toBeInTheDocument()
    expect(pending).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Cài đặt', hidden: true }))
    expect(prompt).toHaveBeenCalledTimes(1)
  })

  it('captures beforeinstallprompt in index.html before React mounts and clears it on appinstalled', async () => {
    const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../index.html'), 'utf8')
    const captureScript = new DOMParser()
      .parseFromString(html, 'text/html')
      .head.querySelector('script[data-pwa-install-capture]')?.textContent
    expect(captureScript).toBeTruthy()

    const win = window as Window & { __pwaInstallPrompt?: BeforeInstallPromptEvent | null }
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    window.localStorage.removeItem(snoozeKey)
    try {
      window.eval(captureScript!)
      const early = installEvent('accepted')
      window.dispatchEvent(early.event)
      expect(early.event.defaultPrevented).toBe(true)
      expect(win.__pwaInstallPrompt).toBe(early.event)

      window.dispatchEvent(new Event('appinstalled'))
      expect(win.__pwaInstallPrompt).toBeNull()

      const second = installEvent('accepted')
      window.dispatchEvent(second.event)
      expect(win.__pwaInstallPrompt).toBe(second.event)

      const { unmount } = renderWithIntl(
        <TestToasts>
          <PwaInstallPrompt />
        </TestToasts>,
      )
      expect(await screen.findByText(TITLE)).toBeInTheDocument()
      expect(win.__pwaInstallPrompt).toBeNull()
      unmount()
    } finally {
      win.__pwaInstallPrompt = null
      window.localStorage.removeItem(snoozeKey)
      vi.unstubAllGlobals()
    }
  })
})
