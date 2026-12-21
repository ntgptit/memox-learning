import { HandIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useT } from '@/shared/hooks/use-t'

const SWAY = '10%'
const SWAY_MS = 500

export function ReviewSwipeHint({ open, onDismiss }: { open: boolean; onDismiss: () => void }) {
  const t = useT()
  const hand = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const element = hand.current
    if (element === null || typeof element.animate !== 'function' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const sway = element.animate([{ transform: `translateX(-${SWAY})` }, { transform: `translateX(${SWAY})` }], { duration: SWAY_MS, iterations: Infinity, direction: 'alternate', easing: 'linear' })
    return () => sway.cancel()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopPropagation()
      onDismiss()
    }
    const onPointerDown = () => onDismiss()
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [open, onDismiss])

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onDismiss()}>
      <DialogContent showCloseButton={false} className="w-auto items-center">
        <DialogTitle className="sr-only">{t('study.review.navigationHint')}</DialogTitle>
        <span ref={hand} aria-hidden="true" className="flex size-24 items-center justify-center text-primary">
          <HandIcon className="size-24" strokeWidth={1.25} />
        </span>
      </DialogContent>
    </Dialog>
  )
}
