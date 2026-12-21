import { useEffect, useRef, type ReactNode } from 'react'

export interface BookInlineResetConfirmProps {
  prompt: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}

export function BookInlineResetConfirm({
  prompt,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: BookInlineResetConfirmProps): ReactNode {
  const cancelRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    cancelRef.current?.focus()
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onCancel])

  return (
    <div
      role="group"
      aria-label={prompt}
      data-inline-reset-confirm=""
      className="eb-inline-reset flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-1 text-sm"
    >
      <span className="font-medium">{prompt}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onConfirm}
          className="eb-inline-reset-confirm inline-flex min-h-8 items-center rounded-md px-3 py-1 text-sm font-medium shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {confirmLabel}
        </button>
        <button
          ref={cancelRef}
          type="button"
          onClick={onCancel}
          className="eb-inline-reset-cancel inline-flex min-h-8 items-center rounded-md px-3 py-1 text-sm font-medium shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {cancelLabel}
        </button>
      </div>
    </div>
  )
}
