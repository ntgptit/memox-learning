import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { FAKE_VOICE_LANGS, installFakeSpeech } from './verify-screen-speech.mjs'
import { parseArgs } from './verify-screen.mjs'

describe('--speech fake', () => {
  it('parseArgs takes --speech fake only', () => {
    assert.equal(parseArgs(['--route', '/decks']).speech, '')
    assert.equal(parseArgs(['--route', '/decks', '--speech', 'fake']).speech, 'fake')
    assert.throws(() => parseArgs(['--route', '/decks', '--speech', 'real']), /--speech takes fake/)
  })

  describe('in the browser', () => {
    let browser
    before(async () => {
      browser = await requirePlaywright().chromium.launch()
    })
    after(async () => browser?.close())

    it('lists a voice for every seeded language and ends a reading without an error, so a screen that reads aloud shows its card, not "could not read"', async () => {
      const context = await browser.newContext()
      await context.addInitScript(installFakeSpeech, { langs: FAKE_VOICE_LANGS })
      const page = await context.newPage()
      await page.goto('about:blank')
      const seen = await page.evaluate(() => new Promise((done) => {
        const langs = speechSynthesis.getVoices().map((voice) => voice.lang)
        const utterance = new SpeechSynthesisUtterance('tree')
        utterance.lang = 'en'
        const events = []
        utterance.onstart = () => events.push('start')
        utterance.onerror = (event) => done({ langs, events: [...events, `error ${event.error}`] })
        utterance.onend = () => done({ langs, events: [...events, 'end'] })
        speechSynthesis.speak(utterance)
      }))
      assert.deepEqual(seen.events, ['start', 'end'])
      for (const lang of ['en-US', 'vi-VN', 'ko-KR']) assert.ok(seen.langs.includes(lang), lang)
      await context.close()
    })
  })
})
