import { Fragment, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import { useHost } from '../../../core/kit/context.tsx'
import { BookGradeBadge } from '../../../core/primitives/index.ts'
import type { EbookItemGradeStatus } from '../../../core/schema/index.ts'

interface SlotSnapshot {
  readonly selected: string
  readonly options: readonly string[]
  readonly disabled: boolean
  readonly status?: EbookItemGradeStatus
  readonly groupLabel: string
  readonly revealed: string
}

function parseGradeStatus(raw: string | null | undefined): EbookItemGradeStatus | undefined {
  if (raw === 'correct' || raw === 'incorrect' || raw === 'draft' || raw === 'unavailable_media') return raw
  return undefined
}

export function useOrderDomSync(
  ref: React.RefObject<HTMLDivElement | null>,
  onSync: () => void,
  deps: unknown,
): void {
  useLayoutEffect(() => {
    onSync()
    const el = ref.current
    if (!el || typeof MutationObserver === 'undefined') return
    const obs = new MutationObserver(() => onSync())
    obs.observe(el, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'disabled',
        'data-choice-selected',
        'aria-pressed',
        'data-grade-status',
        'data-grade-badge',
        'data-choice-correct-revealed',
      ],
    })
    return () => obs.disconnect()
  }, [ref, onSync, deps])
}

export function SejongOrderSlotsWrap({ children }: { children: ReactNode }): ReactNode {
  const host = useHost()
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const slotBtnRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [openIdx, setOpenIdx] = useState<number | null>(null)
  const [slots, setSlots] = useState<readonly SlotSnapshot[]>([])

  const syncChoices = useCallback(() => {
    const root = wrapRef.current
    if (!root) return
    const groups = Array.from(root.querySelectorAll<HTMLElement>('.sj-order-slots-core [data-fill-choice]'))
    const next: SlotSnapshot[] = groups.map((g) => {
      const btns = Array.from(g.querySelectorAll<HTMLButtonElement>('.eb-choice-btn'))
      const sel = btns.find((b) => b.hasAttribute('data-choice-selected') || b.getAttribute('aria-pressed') === 'true')
      const badgeEl = g.querySelector<HTMLElement>('[data-grade-badge]')
      const status = parseGradeStatus(g.getAttribute('data-grade-status') ?? badgeEl?.getAttribute('data-grade-badge'))
      const groupLabel = (g.querySelector<HTMLElement>('[role="group"]')?.getAttribute('aria-label') ?? '').trim()
      const revBtn = g.querySelector<HTMLElement>('[data-choice-correct-revealed]')
      const revNode = g.querySelector<HTMLElement>('[data-revealed-answer]')
      const revealed = (revNode?.textContent ?? revBtn?.textContent ?? '').trim()
      return {
        selected: (sel?.textContent ?? '').trim(),
        options: btns.map((b) => (b.textContent ?? '').trim()),
        disabled: btns.length > 0 && btns.every((b) => b.disabled),
        status,
        groupLabel,
        revealed,
      }
    })
    setSlots((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }, [])

  useOrderDomSync(wrapRef, syncChoices, children)

  const pickOption = (slotIdx: number, optIdx: number) => {
    const root = wrapRef.current
    if (!root) return
    const group = root.querySelectorAll<HTMLElement>('.sj-order-slots-core [data-fill-choice]')[slotIdx]
    const btn = group?.querySelectorAll<HTMLButtonElement>('.eb-choice-btn')[optIdx]
    if (btn && !btn.disabled) btn.click()
    setOpenIdx(null)
    slotBtnRefs.current[slotIdx]?.focus()
  }

  return (
    <div
      ref={wrapRef}
      data-sj-order-slots-wrap="true"
      className="sj-order-slots-wrap flex flex-col items-center gap-2"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && openIdx !== null) {
          const prevIdx = openIdx
          setOpenIdx(null)
          slotBtnRefs.current[prevIdx]?.focus()
        }
      }}
    >
      <div hidden aria-hidden="true" className="sj-order-slots-core">{children}</div>
      <div data-sj-order-slots="" className="sj-op-slots sj-os-slots flex flex-wrap items-center justify-center">
        {slots.map((slot, sIdx) => {
          const baseLabel = slot.groupLabel || `${host.t('ebook.exercise.answerPrefix')} ${String(sIdx + 1)}`
          const ariaLabel = slot.selected ? `${baseLabel}: ${slot.selected}` : baseLabel
          return (
            <Fragment key={sIdx}>
              {sIdx > 0 ? <span aria-hidden="true" className="sj-op-arrow">→</span> : null}
              <span className="sj-os-slot-cell inline-flex flex-col items-center gap-1">
                <span className="sj-op-bracket-group sj-os-bracket-group relative inline-flex items-center">
                  <span aria-hidden="true" className="sj-op-paren">(</span>
                  <button
                    ref={(el) => { slotBtnRefs.current[sIdx] = el }}
                    type="button"
                    disabled={slot.disabled}
                    aria-expanded={openIdx === sIdx}
                    aria-label={ariaLabel}
                    data-sj-slot={String(sIdx + 1)}
                    onClick={() => setOpenIdx((prev) => (prev === sIdx ? null : sIdx))}
                    className="sj-op-slot-btn sj-os-slot-btn inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {slot.selected ? <span>{slot.selected}</span> : null}
                  </button>
                  <span aria-hidden="true" className="sj-op-paren">)</span>
                  {openIdx === sIdx && !slot.disabled ? (
                    <div role="group" aria-label={baseLabel} className="sj-os-popover flex items-center">
                      {slot.options.map((opt, oIdx) => (
                        <button
                          key={opt}
                          type="button"
                          aria-pressed={slot.selected === opt}
                          data-choice-selected={slot.selected === opt ? '' : undefined}
                          onClick={() => pickOption(sIdx, oIdx)}
                          className="sj-os-opt-btn inline-flex items-center justify-center"
                        >
                          <span>{opt}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </span>
                {slot.status && slot.status !== 'unanswered' ? (
                  <BookGradeBadge status={slot.status} label={host.t(`ebook.grade.${slot.status}`)} />
                ) : null}
                {slot.revealed ? (
                  <span data-revealed-answer={`slot-${String(sIdx + 1)}`} className="sj-os-revealed eb-revealed-answer text-xs">
                    {slot.revealed.startsWith(host.t('ebook.exercise.answerPrefix')) ? slot.revealed : `${host.t('ebook.exercise.answerPrefix')}: ${slot.revealed}`}
                  </span>
                ) : null}
              </span>
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}
