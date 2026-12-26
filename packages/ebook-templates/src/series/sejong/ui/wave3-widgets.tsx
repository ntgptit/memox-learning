import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

export { SejongBodyMapOverlay } from './wave3-body-map.tsx'

const CHOOSE_BOX_COUNT = 3

interface SelectedChip {
  readonly index: number
  readonly text: string
}

export function SejongChooseBoxesList({
  groupProps,
  children,
}: {
  groupProps: Record<string, unknown>
  children: ReactNode
}): ReactNode {
  const bankRef = useRef<HTMLDivElement | null>(null)
  const [selected, setSelected] = useState<readonly SelectedChip[]>([])

  const syncSelected = useCallback(() => {
    const root = bankRef.current
    if (!root) return
    const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('.eb-choice-btn'))
    const picked: SelectedChip[] = []
    buttons.forEach((btn, idx) => {
      if (btn.hasAttribute('data-choice-selected') || btn.getAttribute('aria-pressed') === 'true') {
        const text = (btn.textContent ?? '').trim()
        if (text.length > 0) picked.push({ index: idx, text })
      }
    })
    setSelected((prev) =>
      prev.length === picked.length && prev.every((p, i) => p.index === picked[i]?.index && p.text === picked[i]?.text)
        ? prev
        : picked,
    )
  }, [])

  useLayoutEffect(() => {
    syncSelected()
    const root = bankRef.current
    if (!root || typeof MutationObserver === 'undefined') return
    const obs = new MutationObserver(() => syncSelected())
    obs.observe(root, { attributes: true, subtree: true, attributeFilter: ['data-choice-selected', 'aria-pressed'] })
    return () => obs.disconnect()
  }, [syncSelected, children])

  const clearSlot = (slotIdx: number) => {
    const chip = selected[slotIdx]
    const root = bankRef.current
    if (!chip || !root) return
    const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('.eb-choice-btn'))
    const target = buttons[chip.index]
    if (target && !target.disabled) target.click()
  }

  return (
    <div data-sj-choose-boxes="true" className="sj-choose-boxes-wrap flex flex-col">
      <div data-sj-boxes-row="" className="sj-choose-boxes-row grid grid-cols-3">
        {Array.from({ length: CHOOSE_BOX_COUNT }, (_, idx) => {
          const entry = selected[idx]
          return (
            <button
              key={idx}
              type="button"
              disabled={!entry}
              data-sj-choose-box={String(idx + 1)}
              data-filled={entry ? 'true' : undefined}
              aria-hidden={!entry ? 'true' : undefined}
              tabIndex={entry ? 0 : -1}
              onClick={() => clearSlot(idx)}
              className="sj-choose-box inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {entry ? <span>{entry.text}</span> : null}
            </button>
          )
        })}
      </div>
      <div ref={bankRef} {...groupProps} data-sj-items="" data-sj-bank="" data-choice-layout="options-wrap" className="sj-choose-boxes-bank flex flex-wrap items-center justify-center">
        {children}
      </div>
    </div>
  )
}

export function SejongAnswerBoxFrame({
  itemId,
  sourceLabel,
  number,
  media,
  prompt,
  audioCue,
  gradeBadge,
  hint,
  materials,
  children,
}: {
  itemId: string
  sourceLabel?: string
  number: ReactNode
  media?: ReactNode
  prompt?: ReactNode
  audioCue?: ReactNode
  gradeBadge?: ReactNode
  hint?: ReactNode
  materials?: ReactNode
  children: ReactNode
}): ReactNode {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [chosenCaption, setChosenCaption] = useState('')

  const syncChosen = useCallback(() => {
    const root = wrapRef.current
    if (!root) return
    const sel = root.querySelector<HTMLButtonElement>('.sj-visual-option-btn[data-choice-selected], .sj-visual-option-btn[aria-pressed="true"]')
    const cap = sel?.querySelector<HTMLElement>('[data-sj-caption]')?.textContent?.trim()
      ?? (sel?.getAttribute('aria-label') ?? '').replace(/^[\u2460-\u2473]\s*/, '').trim()
    setChosenCaption((prev) => (prev === cap ? prev : cap))
  }, [])

  useLayoutEffect(() => {
    syncChosen()
    const root = wrapRef.current
    if (!root || typeof MutationObserver === 'undefined') return
    const obs = new MutationObserver(() => syncChosen())
    obs.observe(root, { attributes: true, subtree: true, attributeFilter: ['data-choice-selected', 'aria-pressed'] })
    return () => obs.disconnect()
  }, [syncChosen, children])

  return (
    <div ref={wrapRef} data-sj-item={itemId} data-item-label={sourceLabel} data-sj-answer-box="true" className="sj-answer-box-wrap flex flex-col">
      {number ? <span className={sourceLabel ? 'sj-answer-box-num shrink-0' : 'sr-only'}>{number}</span> : null}
      {prompt || audioCue || gradeBadge ? <div className="flex flex-wrap items-center gap-2">{prompt}{audioCue}{gradeBadge}</div> : null}
      <div className="sj-answer-box-top flex items-center justify-center">
        {media ? <div data-sj-picture="" className="sj-answer-box-media shrink-0">{media}</div> : null}
        <div data-sj-answer-slot="" aria-live="polite" className="sj-answer-box-slot inline-flex items-center justify-center">
          {chosenCaption ? <span>{chosenCaption}</span> : null}
        </div>
      </div>
      {hint}{materials}{children}
    </div>
  )
}

export function SejongMapOptionsFrame({
  itemId,
  sourceLabel,
  number,
  media,
  prompt,
  audioCue,
  gradeBadge,
  hint,
  materials,
  children,
}: {
  itemId: string
  sourceLabel?: string
  number: ReactNode
  media?: ReactNode
  prompt?: ReactNode
  audioCue?: ReactNode
  gradeBadge?: ReactNode
  hint?: ReactNode
  materials?: ReactNode
  children: ReactNode
}): ReactNode {
  return (
    <div data-sj-item={itemId} data-item-label={sourceLabel} data-sj-map-options="true" className="sj-map-options-wrap flex flex-col">
      {number ? <span className={sourceLabel ? 'sj-map-options-num shrink-0' : 'sr-only'}>{number}</span> : null}
      {prompt || audioCue || gradeBadge ? <div className="flex flex-wrap items-center gap-2">{prompt}{audioCue}{gradeBadge}</div> : null}
      <div className="sj-map-frame flex flex-col items-center">
        <div className="sj-map-stage relative w-full">
          {media ? <div data-sj-picture="" className="sj-map-media w-full">{media}</div> : null}
          <div className="sj-map-pins-host">{children}</div>
        </div>
      </div>
      {hint}{materials}
    </div>
  )
}
