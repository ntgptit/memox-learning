import { afterEach } from 'vitest'

// Plain TypeScript tests run in node (vite.config.ts): load the DOM matchers and Testing Library only when there is a DOM.
if (typeof window !== 'undefined') {
  await import('@testing-library/jest-dom/vitest')
  const { cleanup } = await import('@testing-library/react')
  afterEach(() => {
    cleanup()
  })
  // jsdom has no scrolling; TanStack Router scrolls to top after each navigation.
  window.scrollTo = () => {}
  // jsdom has no matchMedia; a screen or helper that asks it (reduced motion, dark scheme, standalone) must not throw in a test that never meant to
  // test that (defect 2026-11-25-theme-reveal-needs-matchmedia). Every query answers "no"; a test of media behaviour stubs its own.
  window.matchMedia ??= (query: string) =>
    ({ matches: false, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false }) as MediaQueryList
  // jsdom has no layout; a rich text editor measures the caret to keep it in view.
  Range.prototype.getBoundingClientRect ??= () => new DOMRect()
  // jsdom has no modal <dialog>; a dialog drawn on <dialog> opens through showModal (NOTE-D6).
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.show ??= HTMLDialogElement.prototype.showModal
  // Base UI (shadcn components/ui, shadcn-rules SC42) measures popups and scrolls the highlighted item into view: jsdom has neither.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}

