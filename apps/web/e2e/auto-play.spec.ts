import { expect, test } from '@playwright/test'

import { deckMoreMode, openMoreModes, createDeckWithCards, openSignedIn, seedCatalogue } from './support.js'

// WBS 5.5 / 5.10: Tự phát shows the cards and reads them aloud, one after another, without grading.
test('Auto play reads the first side of each card in a loop, shows both sides, and pauses with a tap', async ({ page }) => {
  // A speech engine that records what is read and finishes at once, whatever voices the browser has.
  await page.addInitScript(() => {
    const spoken: string[] = []
    ;(window as unknown as { __spoken: string[] }).__spoken = spoken
    class FakeUtterance {
      lang = ''
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      text: string
      constructor(text: string) {
        this.text = text
      }
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true })
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speak: (utterance: FakeUtterance) => {
          spoken.push(`${utterance.lang}:${utterance.text}`)
          setTimeout(() => utterance.onend?.(), 10)
        },
        cancel: () => undefined,
      },
    })
  })
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [
    ['harvest', 'mùa gặt'],
    ['meadow', 'đồng cỏ'],
  ])

  await openMoreModes(page)
  await deckMoreMode(page, 'Tự phát').click()
  await expect(page).toHaveURL(/\/auto-play$/)
  // The deck page shows the word too (preview, list) and stays while the route's code loads: wait for Auto play's own control.
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible()
  // Both sides are on screen from the start.
  await expect(page.getByText('harvest', { exact: true })).toBeVisible()
  await expect(page.getByText('mùa gặt', { exact: true })).toBeVisible()

  const spoken = () => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)
  // Defaults: 2 s to hold a card and 0.5 s between the cards, so the loop is back at card one in about 5 s. Only the first side is read.
  await expect.poll(spoken, { timeout: 15_000 }).toEqual(expect.arrayContaining(['en:harvest', 'en:meadow', 'en:harvest']))
  expect((await spoken()).some((line) => line.startsWith('vi:'))).toBe(false)

  await page.getByRole('button', { name: 'Tạm dừng' }).click()
  await expect(page.getByText(/Đã tạm dừng/)).toBeVisible()
  const heard = (await spoken()).length
  await page.waitForTimeout(1500)
  expect((await spoken()).length).toBe(heard)
  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await expect.poll(async () => (await spoken()).length).toBeGreaterThan(heard)
})
