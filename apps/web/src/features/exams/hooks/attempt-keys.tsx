import { useEffect, useRef } from 'react'

export interface AttemptKeysProps {
  enabled: boolean
  onDigit: (position: number) => void
  onPrimary: () => void
  onPrevious: () => void
  onNext: () => void
  onFlag: () => void
  onExit: () => void
}

const OVERLAY = '[role="dialog"], [role="alertdialog"], [role="menu"]'

function overlayOpen(target: EventTarget | null): boolean {
  if (target instanceof HTMLElement && target.closest(OVERLAY) !== null) return true
  return document.querySelector(OVERLAY) !== null
}

function ownsKey(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target.matches('input, textarea, select, [role="slider"]')) return true
  return key === 'Enter' && target.matches('button, a, summary, [role="radio"], [role="tab"], [role="menuitem"]')
}

export function AttemptKeys(props: AttemptKeysProps) {
  const latest = useRef(props)
  useEffect(() => {
    latest.current = props
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { enabled, onDigit, onPrimary, onPrevious, onNext, onFlag, onExit } = latest.current
      if (!enabled || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || overlayOpen(event.target) || ownsKey(event.target, event.key)) return
      if (/^[1-8]$/.test(event.key)) {
        if (event.repeat) return
        onDigit(Number(event.key))
      } else if (event.key === 'Enter') {
        if (event.repeat) return
        onPrimary()
      } else if (event.key === 'ArrowLeft') onPrevious()
      else if (event.key === 'ArrowRight') onNext()
      else if (event.code === 'KeyF' || event.key === 'f' || event.key === 'F') {
        if (event.repeat) return
        onFlag()
      } else if (event.key === 'Escape') {
        if (event.repeat) return
        onExit()
      } else return
      event.preventDefault()
    }
    const onAnswerArrow = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (!(event.target instanceof HTMLElement) || !event.target.matches('[role="radio"]')) return
      const { enabled, onPrevious, onNext } = latest.current
      if (!enabled || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || overlayOpen(event.target)) return
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'ArrowLeft') onPrevious()
      else onNext()
    }
    document.addEventListener('keydown', onAnswerArrow, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onAnswerArrow, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return null
}
