// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  centreOf,
  coveringRadius,
  deckCoverTransitionName,
  guardViewTransitions,
  markCounterpart,
  objectTransitionName,
  pickSharedObject,
  rememberPressedObject,
  SHARED_OBJECT_WAIT_MS,
  settleSharedObject,
  sharedObjectProps,
  storyCoverTransitionName,
  withThemeReveal,
} from './view-transition'

function stubMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: reduce }))
  window.matchMedia = (() => ({ matches: reduce })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'startViewTransition')
  document.documentElement.removeAttribute('data-theme-reveal')
})

describe('coveringRadius', () => {
  it('reaches the farthest corner', () => {
    expect(coveringRadius({ x: 0, y: 0 }, 300, 400)).toBe(500)
    expect(coveringRadius({ x: 300, y: 400 }, 300, 400)).toBe(500)
    expect(coveringRadius({ x: 150, y: 200 }, 300, 400)).toBe(250)
  })
})

describe('centreOf', () => {
  it('is the middle of the element box', () => {
    const element = document.createElement('div')
    element.getBoundingClientRect = () => ({ left: 10, top: 20, width: 100, height: 40 }) as DOMRect
    expect(centreOf(element)).toEqual({ x: 60, y: 40 })
  })
})

describe('withThemeReveal', () => {
  it('only runs the update when the browser has no view transitions', () => {
    stubMotion(false)
    const update = vi.fn()
    withThemeReveal(update, { x: 1, y: 1 })
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('skips the animation for a learner who asks for reduced motion', () => {
    stubMotion(true)
    const startViewTransition = vi.fn()
    Object.assign(document, { startViewTransition })
    const update = vi.fn()
    withThemeReveal(update, { x: 1, y: 1 })
    expect(update).toHaveBeenCalledTimes(1)
    expect(startViewTransition).not.toHaveBeenCalled()
  })

  it('marks the page while the transition runs and clears the mark after', async () => {
    stubMotion(false)
    let finish: () => void = () => undefined
    const finished = new Promise<void>((resolve) => { finish = resolve })
    const animate = vi.fn()
    document.documentElement.animate = animate as unknown as typeof document.documentElement.animate
    Object.assign(document, {
      startViewTransition: (update: () => void) => {
        update()
        return { ready: Promise.resolve(), finished }
      },
    })
    const update = vi.fn()
    withThemeReveal(update, { x: 5, y: 6 })
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.documentElement.hasAttribute('data-theme-reveal')).toBe(true)
    await Promise.resolve()
    await Promise.resolve()
    expect(animate).toHaveBeenCalledWith(
      expect.objectContaining({ clipPath: expect.arrayContaining(['circle(0 at 5px 6px)']) as unknown }),
      expect.objectContaining({ pseudoElement: '::view-transition-new(root)' }),
    )
    finish()
    await finished
    await Promise.resolve()
    expect(document.documentElement.hasAttribute('data-theme-reveal')).toBe(false)
  })
})

describe('guardViewTransitions', () => {
  const aborted = () => Object.assign(new Error('Transition was aborted because of invalid state. Viewport size changed'), { name: 'InvalidStateError' })
  const fakeTransition = () => {
    const ready = Promise.reject(aborted())
    const finished = Promise.reject(aborted())
    return { ready, finished, updateCallbackDone: Promise.resolve(), skipTransition: () => undefined, types: new Set<string>() }
  }

  it('handles the ready and finished of every transition, so an aborted one is no unhandled rejection', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => unhandled.push(reason)
    process.on('unhandledRejection', onUnhandled)
    const update = vi.fn()
    Object.defineProperty(document, 'startViewTransition', { configurable: true, writable: true, value: (callback: () => void) => {
      callback()
      return fakeTransition()
    } })
    guardViewTransitions()
    const transition = document.startViewTransition(update)
    await new Promise((resolve) => setTimeout(resolve, 0))
    process.off('unhandledRejection', onUnhandled)
    expect(update).toHaveBeenCalledTimes(1)
    expect(unhandled).toEqual([])
    await expect(transition.ready).rejects.toThrow('Viewport size changed')
  })

  it('wraps once, and does nothing without view transitions', () => {
    guardViewTransitions()
    expect('startViewTransition' in document).toBe(false)
    const original = () => fakeTransition()
    Object.defineProperty(document, 'startViewTransition', { configurable: true, writable: true, value: original })
    guardViewTransitions()
    const wrapped = document.startViewTransition
    guardViewTransitions()
    expect(document.startViewTransition).toBe(wrapped)
    expect(wrapped).not.toBe(original)
  })
})

describe('object transition names', () => {
  const IDENT = /^[a-zA-Z_-][a-zA-Z0-9_-]*$/

  it('names a deck cover and a story cover by the id, one name per object', () => {
    expect(deckCoverTransitionName('00000000-0000-4000-8000-00000000d002')).toBe('deck-cover-00000000-0000-4000-8000-00000000d002')
    expect(storyCoverTransitionName('00000000-0000-4000-8000-000000000501')).toBe('story-cover-00000000-0000-4000-8000-000000000501')
    expect(deckCoverTransitionName('a')).not.toBe(storyCoverTransitionName('a'))
    expect(deckCoverTransitionName('a')).not.toBe(deckCoverTransitionName('b'))
  })

  it.each(['00000000-0000-4000-8000-00000000d002', '42', 'deck one/✓', '', '--x', 'a.b:c'])('makes a valid custom ident from %j', (id) => {
    expect(objectTransitionName('deck-cover', id)).toMatch(IDENT)
    expect(objectTransitionName('story-cover', id)).toMatch(IDENT)
  })
})

describe('sharedObjectProps', () => {
  const supported = () => Object.defineProperty(document, 'startViewTransition', { configurable: true, writable: true, value: vi.fn() })

  it('marks the element with its name and the pages it is paired with when the page can morph', () => {
    stubMotion(false)
    supported()
    expect(sharedObjectProps('deck-cover-d1', ['/decks/d1'])).toEqual({ 'data-vt-object': '', 'data-vt-pair': '/decks/d1', style: { '--vt-object': 'deck-cover-d1' } })
  })

  it('gives nothing to a learner who asks for reduced motion', () => {
    stubMotion(true)
    supported()
    expect(sharedObjectProps('deck-cover-d1', ['/decks/d1'])).toEqual({})
  })

  it('gives nothing when the browser has no view transitions, or when the object has no partner page', () => {
    stubMotion(false)
    expect(sharedObjectProps('deck-cover-d1', ['/decks/d1'])).toEqual({})
    supported()
    expect(sharedObjectProps('deck-cover-d1', [])).toEqual({})
  })
})

function cover(name: string, pair: string, { hidden = false } = {}) {
  const link = document.createElement('a')
  link.href = '#'
  const element = document.createElement('div')
  element.setAttribute('data-vt-object', '')
  element.setAttribute('data-vt-pair', pair)
  element.style.setProperty('--vt-object', name)
  element.hidden = hidden
  const caption = document.createElement('span')
  link.append(element, caption)
  return { link, element, caption }
}

function stage(busy = false) {
  document.body.innerHTML = `<main id="main-content">${busy ? '<div aria-busy="true"></div>' : ''}</main>`
  return document.getElementById('main-content')!
}

const active = () => [...document.querySelectorAll('[data-vt-active]')]

describe('shared objects on the page', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    rememberPressedObject(new Event('click'))
    document.body.innerHTML = ''
  })

  function rendered() {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (this: HTMLElement) {
      return (this.closest('[hidden]') === null ? [{}] : []) as unknown as DOMRectList
    })
  }

  it('picks the cover the learner pressed, not its twin on another shelf', () => {
    rendered()
    const main = stage()
    const library = cover('story-cover-s1', '/stories/s1')
    const discover = cover('story-cover-s1', '/stories/s1')
    main.append(library.link, discover.link)
    rememberPressedObject({ target: discover.caption } as unknown as Event)
    expect(pickSharedObject('/stories/s1')).toBe(discover.element)
    rememberPressedObject({ target: library.element } as unknown as Event)
    expect(pickSharedObject('/stories/s1')).toBe(library.element)
  })

  it('picks nothing for a page the object is not paired with', () => {
    rendered()
    const main = stage()
    const tile = cover('deck-cover-d1', '/decks/d1')
    main.append(tile.link)
    rememberPressedObject({ target: tile.element } as unknown as Event)
    expect(pickSharedObject('/decks/d1/learn')).toBeNull()
    expect(pickSharedObject('/study')).toBeNull()
  })

  it('never picks a hidden copy', () => {
    rendered()
    const main = stage()
    const phone = cover('story-cover-s1', '/stories', { hidden: true })
    const desk = cover('story-cover-s1', '/stories')
    main.append(phone.link, desk.link)
    expect(pickSharedObject('/stories', null)).toBe(desk.element)
  })

  it('names one shown counterpart on the new page', () => {
    rendered()
    const main = stage()
    const hidden = cover('story-cover-s1', '/stories', { hidden: true })
    const shown = cover('story-cover-s1', '/stories')
    main.append(hidden.link, shown.link)
    expect(markCounterpart('story-cover-s1')).toBe(shown.element)
    expect(active()).toEqual([shown.element])
  })

  it('takes the new picture at once when the next page is not loading', async () => {
    rendered()
    stage(false)
    await expect(settleSharedObject('deck-cover-a')).resolves.toBeUndefined()
  })

  it('waits while the next page loads, until the counterpart is there', async () => {
    rendered()
    const main = stage(true)
    let settled = false
    const done = settleSharedObject('deck-cover-a').then(() => {
      settled = true
    })
    main.append(cover('deck-cover-b', '/decks').link)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(settled).toBe(false)
    main.append(cover('deck-cover-a', '/decks').link)
    await done
    expect(settled).toBe(true)
  })

  it('stops waiting when the page is no longer loading, even without the counterpart', async () => {
    rendered()
    const main = stage(true)
    const done = settleSharedObject('deck-cover-a')
    main.querySelector('[aria-busy]')!.setAttribute('aria-busy', 'false')
    await expect(done).resolves.toBeUndefined()
  })

  it('never holds the page longer than the cap', async () => {
    rendered()
    vi.useFakeTimers()
    stage(true)
    let settled = false
    void settleSharedObject('deck-cover-a').then(() => {
      settled = true
    })
    await vi.advanceTimersByTimeAsync(SHARED_OBJECT_WAIT_MS - 1)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(settled).toBe(true)
  })
})

describe('guardViewTransitions with shared objects', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    rememberPressedObject(new Event('click'))
    document.body.innerHTML = ''
    window.history.replaceState(null, '', '/')
  })

  function install() {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (this: HTMLElement) {
      return (this.closest('[hidden]') === null ? [{}] : []) as unknown as DOMRectList
    })
    const calls: unknown[] = []
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: (arg: unknown) => {
        calls.push(arg)
        return { ready: Promise.resolve(), finished: new Promise(() => undefined), updateCallbackDone: Promise.resolve(), skipTransition: () => undefined, types: new Set<string>() }
      },
    })
    guardViewTransitions()
    return calls
  }

  it('passes a transition through unchanged when it is not a page change', () => {
    const calls = install()
    const update = vi.fn()
    const theme = { update, types: ['theme'] }
    document.startViewTransition(theme)
    document.startViewTransition(update)
    expect(calls).toEqual([theme, update])
  })

  it('passes a page change through unchanged, without waiting, when no object on the page is paired with the destination', () => {
    const main = stage()
    const tile = cover('deck-cover-d1', '/decks/d1')
    main.append(tile.link)
    const calls = install()
    tile.element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    window.history.pushState(null, '', '/decks/d1/learn')
    const page = { update: vi.fn(), types: ['page'] }
    document.startViewTransition(page)
    expect(calls).toEqual([page])
    expect(active()).toEqual([])
  })

  it('names only the pressed cover, then waits for its counterpart on the destination and names that one', async () => {
    const main = stage()
    const library = cover('story-cover-s1', '/stories/s1')
    const discover = cover('story-cover-s1', '/stories/s1')
    main.append(library.link, discover.link)
    const calls = install()
    discover.caption.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    window.history.pushState(null, '', '/stories/s1')
    const update = vi.fn(() => {
      main.innerHTML = '<div aria-busy="true"></div>'
    })
    document.startViewTransition({ update, types: ['page'] })
    expect(active()).toEqual([discover.element])
    const wrapped = calls[0] as StartViewTransitionOptions
    expect(wrapped.types).toEqual(['page'])
    let settled = false
    const done = Promise.resolve(wrapped.update!()).then(() => {
      settled = true
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(update).toHaveBeenCalledTimes(1)
    expect(settled).toBe(false)
    const header = cover('story-cover-s1', '/stories')
    main.append(header.link)
    await done
    expect(active()).toEqual([header.element])
  })

  it('comes back to the shelf the learner left from', async () => {
    const main = stage()
    const first = cover('story-cover-s1', '/stories/s1')
    const second = cover('story-cover-s1', '/stories/s1')
    const header = cover('story-cover-s1', '/stories')
    main.append(first.link, second.link)
    const calls = install()
    second.element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    window.history.pushState(null, '', '/stories/s1')
    document.startViewTransition({
      update: () => {
        main.replaceChildren(header.link)
      },
      types: ['page'],
    })
    await (calls[0] as StartViewTransitionOptions).update!()
    expect(active()).toEqual([header.element])
    window.history.pushState(null, '', '/stories')
    document.startViewTransition({
      update: () => {
        main.replaceChildren(first.link, second.link)
      },
      types: ['page'],
    })
    expect(active()).toEqual([header.element])
    await (calls[1] as StartViewTransitionOptions).update!()
    expect(active()).toEqual([second.element])
  })
})
