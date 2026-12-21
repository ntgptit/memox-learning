// `--speech fake` (WP 24.2x): headless Chromium has no voice, so a screen that reads aloud (Auto-play, and Learn and Review when they speak) stops
// on its "could not read" notice and a run measures that notice instead of the card. The fake, installed before the app starts, lists one voice
// for each language the seeds use and ends every reading after READ_MS, as a device with those voices would. It never makes a sound.

/** The voices the fake lists: the languages of the seeds (English, Vietnamese, Korean). */
export const FAKE_VOICE_LANGS = ['en-US', 'vi-VN', 'ko-KR']

/** Runs in the page before the app (context.addInitScript): replaces window.speechSynthesis with a silent one that has `langs` voices. */
export function installFakeSpeech({ langs }) {
  const READ_MS = 600
  const voices = langs.map((lang) => ({ voiceURI: `verify-${lang}`, name: `Verify ${lang}`, lang, localService: true, default: lang === langs[0] }))
  const target = new EventTarget()
  let queue = []
  let timer = null
  const fire = (utterance, type, extra = {}) => {
    const event = Object.assign(new Event(type), { utterance, charIndex: 0, elapsedTime: 0, name: '', ...extra })
    // A SpeechSynthesisUtterance is an EventTarget: dispatching also calls its on<type> handler.
    if (typeof utterance.dispatchEvent === 'function') utterance.dispatchEvent(event)
    else utterance[`on${type}`]?.(event)
  }
  const next = () => {
    timer = null
    const utterance = queue[0]
    if (utterance === undefined) return
    fire(utterance, 'start')
    timer = setTimeout(() => {
      queue.shift()
      fire(utterance, 'end')
      next()
    }, READ_MS)
  }
  const synthesis = {
    get speaking() { return queue.length > 0 },
    get pending() { return queue.length > 1 },
    paused: false,
    getVoices: () => voices,
    speak(utterance) {
      queue.push(utterance)
      if (timer === null && queue.length === 1) next()
    },
    cancel() {
      const dropped = queue
      queue = []
      if (timer !== null) clearTimeout(timer)
      timer = null
      for (const utterance of dropped) fire(utterance, 'error', { error: 'canceled' })
    },
    pause() {},
    resume() {},
    addEventListener: (...args) => target.addEventListener(...args),
    removeEventListener: (...args) => target.removeEventListener(...args),
    dispatchEvent: (event) => target.dispatchEvent(event),
    onvoiceschanged: null,
  }
  Object.defineProperty(window, 'speechSynthesis', { value: synthesis, configurable: true })
}
