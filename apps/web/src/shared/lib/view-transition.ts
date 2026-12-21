export interface RevealOrigin {
  x: number
  y: number
}

const GUARDED = Symbol.for('studybloom.view-transition-guard')

export function guardViewTransitions(): void {
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function') return
  const current = document.startViewTransition as typeof document.startViewTransition & { [GUARDED]?: true }
  if (current[GUARDED]) return
  const original = current.bind(document)
  const guarded = ((callbackOptions?: Parameters<typeof document.startViewTransition>[0]) => {
    const transition = original(withSharedObjects(callbackOptions))
    const mine = generation
    transition.ready.catch(() => undefined)
    transition.finished.finally(() => forgetSharedObjects(mine)).catch(() => undefined)
    return transition
  }) as typeof document.startViewTransition & { [GUARDED]?: true }
  guarded[GUARDED] = true
  document.startViewTransition = guarded
  document.addEventListener('pointerdown', rememberPressedObject, true)
  document.addEventListener('click', rememberPressedObject, true)
}

const REVEAL_ATTRIBUTE = 'data-theme-reveal'
const REVEAL_MS = 450

function canAnimate(): boolean {
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function') return false
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === false
}

export type SharedObjectKind = 'deck-cover' | 'story-cover'

export interface SharedObjectProps {
  'data-vt-object'?: ''
  'data-vt-pair'?: string
  style?: { [property: `--${string}`]: string }
}

const UNSAFE_IDENT = /[^a-zA-Z0-9_-]/g

export function objectTransitionName(kind: SharedObjectKind, id: string): string {
  return `${kind}-${id.replace(UNSAFE_IDENT, '_')}`
}

export function deckCoverTransitionName(deckId: string): string {
  return objectTransitionName('deck-cover', deckId)
}

export function storyCoverTransitionName(storyId: string): string {
  return objectTransitionName('story-cover', storyId)
}

export function sharedObjectProps(name: string, pairedPaths: readonly string[]): SharedObjectProps {
  if (!canAnimate() || pairedPaths.length === 0) return {}
  return { 'data-vt-object': '', 'data-vt-pair': pairedPaths.join(' '), style: { '--vt-object': name } }
}

export const SHARED_OBJECT_WAIT_MS = 200
const OBJECT_SELECTOR = '[data-vt-object]'
const ACTIVE_ATTRIBUTE = 'data-vt-active'
const LOADING_SELECTOR = '#main-content [aria-busy="true"]'

let pressed: Element | null = null
let generation = 0
const returnSlots = new Map<string, number>()

const nameOf = (element: HTMLElement) => element.style.getPropertyValue('--vt-object')
const pairsOf = (element: HTMLElement) => (element.dataset.vtPair ?? '').split(' ').filter((path) => path !== '')

function shownObjects(name?: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(OBJECT_SELECTOR)].filter(
    (element) => nameOf(element) !== '' && (name === undefined || nameOf(element) === name) && element.getClientRects().length > 0,
  )
}

function clearActive(): void {
  for (const element of document.querySelectorAll(`[${ACTIVE_ATTRIBUTE}]`)) element.removeAttribute(ACTIVE_ATTRIBUTE)
}

export function rememberPressedObject(event: Event): void {
  const target = event.target instanceof Element ? event.target : null
  pressed = target?.closest(OBJECT_SELECTOR) ?? target?.closest('a[href]')?.querySelector(OBJECT_SELECTOR) ?? null
}

export function pickSharedObject(destination: string, preferred: Element | null = pressed): HTMLElement | null {
  const candidates = shownObjects().filter((element) => pairsOf(element).includes(destination))
  return candidates.find((element) => element === preferred) ?? candidates[0] ?? null
}

export function markCounterpart(name: string): HTMLElement | null {
  const matches = shownObjects(name)
  const counterpart = matches[returnSlots.get(name) ?? 0] ?? matches[0] ?? null
  counterpart?.setAttribute(ACTIVE_ATTRIBUTE, '')
  return counterpart
}

export function settleSharedObject(name: string, timeoutMs = SHARED_OBJECT_WAIT_MS): Promise<void> {
  const settled = () => shownObjects(name).length > 0 || document.querySelector(LOADING_SELECTOR) === null
  if (settled()) return Promise.resolve()
  return new Promise((resolve) => {
    const finish = () => {
      observer.disconnect()
      clearTimeout(timer)
      resolve()
    }
    const observer = new MutationObserver(() => {
      if (settled()) finish()
    })
    const timer = setTimeout(finish, timeoutMs)
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-busy', 'data-vt-object', 'class', 'hidden'] })
  })
}

function withSharedObjects(callbackOptions?: ViewTransitionUpdateCallback | StartViewTransitionOptions): ViewTransitionUpdateCallback | StartViewTransitionOptions | undefined {
  if (typeof callbackOptions !== 'object' || callbackOptions === null || !callbackOptions.types?.includes('page')) return callbackOptions
  generation += 1
  clearActive()
  const destination = window.location.pathname
  const picked = pickSharedObject(destination)
  pressed = null
  if (picked === null) return callbackOptions
  const name = nameOf(picked)
  const twins = shownObjects(name).filter((element) => pairsOf(element).includes(destination))
  if (twins.length > 1) returnSlots.set(name, twins.indexOf(picked))
  picked.setAttribute(ACTIVE_ATTRIBUTE, '')
  const update = callbackOptions.update
  return {
    ...callbackOptions,
    update: async () => {
      await update?.()
      clearActive()
      await settleSharedObject(name)
      markCounterpart(name)
    },
  }
}

function forgetSharedObjects(of: number): void {
  if (of === generation) clearActive()
}

export function centreOf(element: Element): RevealOrigin {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

export function coveringRadius(origin: RevealOrigin, width: number, height: number): number {
  return Math.hypot(Math.max(origin.x, width - origin.x), Math.max(origin.y, height - origin.y))
}

export function withThemeReveal(update: () => void, origin: RevealOrigin): void {
  if (!canAnimate()) {
    update()
    return
  }
  const root = document.documentElement
  root.setAttribute(REVEAL_ATTRIBUTE, '')
  const transition = document.startViewTransition(update)
  const radius = coveringRadius(origin, window.innerWidth, window.innerHeight)
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0 at ${origin.x}px ${origin.y}px)`, `circle(${radius}px at ${origin.x}px ${origin.y}px)`] },
        { duration: REVEAL_MS, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => undefined)
  transition.finished.finally(() => root.removeAttribute(REVEAL_ATTRIBUTE)).catch(() => undefined)
}
