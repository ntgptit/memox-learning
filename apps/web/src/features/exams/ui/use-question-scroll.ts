import { useEffect, useRef, type RefObject } from 'react'

function scrollPageTop() {
  window.scrollTo({ top: 0, behavior: 'instant' })
}

function scrollBelowTopBar(target: HTMLElement, behavior: ScrollBehavior) {
  const bar = document.querySelector('[data-slot="sticky-bar"]')
  target.style.scrollMarginTop = `${bar === null ? 0 : Math.ceil(bar.getBoundingClientRect().height)}px`
  target.scrollIntoView({ block: 'start', behavior })
}

export function usePageTopOnChange(pageKey: string | null) {
  const shown = useRef(pageKey)
  useEffect(() => {
    const previous = shown.current
    shown.current = pageKey
    if (previous === null || previous === pageKey) return
    scrollPageTop()
  }, [pageKey])
}

export interface RoomScrollKeys {
  contextKey: string | null
  questionKey: string | null
  activeRef: string | null
}

export function useRoomScroll(pane: RefObject<HTMLElement | null>, { contextKey, questionKey, activeRef }: RoomScrollKeys, reduced: boolean) {
  const shown = useRef<RoomScrollKeys>({ contextKey, questionKey, activeRef })
  useEffect(() => {
    const previous = shown.current
    shown.current = { contextKey, questionKey, activeRef }
    if (pane.current === null || previous.questionKey === null) return
    if (previous.questionKey !== questionKey) {
      if (contextKey !== null && previous.contextKey === contextKey) scrollBelowTopBar(pane.current, 'instant')
      else scrollPageTop()
      return
    }
    if (activeRef === null || previous.activeRef === activeRef) return
    const active = [...pane.current.querySelectorAll<HTMLElement>('[data-question-ref]')].find((section) => section.dataset.questionRef === activeRef)
    if (active !== undefined) scrollBelowTopBar(active, reduced ? 'instant' : 'smooth')
  }, [pane, contextKey, questionKey, activeRef, reduced])
}
