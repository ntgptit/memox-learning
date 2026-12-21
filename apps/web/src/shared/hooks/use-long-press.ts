import { useRef, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react'

import { haptic } from '@/shared/lib/haptics'

const HOLD_MS = 500
const MOVE_TOLERANCE_PX = 10

export function useLongPress(onLongPress: () => void) {
  const timer = useRef<number | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)
  const touching = useRef(false)

  const cancel = () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    origin.current = null
  }

  return {
    onPointerDown(event: ReactPointerEvent<HTMLElement>) {
      fired.current = false
      touching.current = event.pointerType !== 'mouse'
      if (!touching.current) return
      if (!(event.target instanceof Element)) return
      if (!event.currentTarget.contains(event.target)) return
      const control = event.target.closest('button:not([data-main]), a:not([data-main]), input')
      if (control !== null) return
      origin.current = { x: event.clientX, y: event.clientY }
      timer.current = window.setTimeout(() => {
        fired.current = true
        timer.current = null
        haptic('hold')
        onLongPress()
      }, HOLD_MS)
    },
    onPointerMove(event: ReactPointerEvent<HTMLElement>) {
      const start = origin.current
      if (start !== null && Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_TOLERANCE_PX) cancel()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (!fired.current) return
      fired.current = false
      event.preventDefault()
      event.stopPropagation()
    },
    onContextMenu(event: MouseEvent<HTMLElement>) {
      if (touching.current) event.preventDefault()
    },
  }
}
