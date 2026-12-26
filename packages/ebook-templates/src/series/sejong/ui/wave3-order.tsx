import { Fragment, useCallback, useRef, useState, type ReactNode } from 'react'

import { AudioTrigger } from '../../../core/blocks/audio-trigger.tsx'
import { useHost } from '../../../core/kit/context.tsx'
import { BookGradeBadge, BookItemHint, renderInlineEmphasis, stripInlineEmphasis } from '../../../core/primitives/index.ts'
import type { EbookBlock, EbookItemGradeStatus } from '../../../core/schema/index.ts'
import { useOrderDomSync } from './wave3-order-slots.tsx'

export { SejongOrderSlotsWrap } from './wave3-order-slots.tsx'

type OrderBlock = Extract<EbookBlock, { kind: 'exercise-order' }>

function parseGradeStatus(raw: string | null | undefined): EbookItemGradeStatus | undefined {
  if (raw === 'correct' || raw === 'incorrect' || raw === 'draft' || raw === 'unavailable_media') return raw
  return undefined
}

export function SejongOrderDecorator({ block, children }: { block: OrderBlock; children: ReactNode }): ReactNode {
  const host = useHost()
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const isWords = block.appearance === 'sj-order-words'
  const isPictures = block.appearance === 'sj-order-pictures'
  const [placedByItem, setPlacedByItem] = useState<readonly (readonly string[])[]>(() => block.payload.items.map(() => []))
  const [lockedByItem, setLockedByItem] = useState<readonly boolean[]>(() => block.payload.items.map(() => false))
  const [statusByItem, setStatusByItem] = useState<readonly (EbookItemGradeStatus | undefined)[]>(() => block.payload.items.map(() => undefined))

  const syncFromCore = useCallback(() => {
    const root = wrapRef.current
    if (!root) return
    const placedZones = Array.from(root.querySelectorAll<HTMLElement>('.sj-order-core [data-order-placed]'))
    const orderSection = placedZones[0]?.closest('section')
    if (orderSection instanceof HTMLElement) orderSection.dataset.sjOrderSection = 'true'
    const itemsHost = placedZones[0]?.parentElement?.parentElement
    if (itemsHost instanceof HTMLElement) itemsHost.dataset.sjOrderCoreItems = 'true'
    const nextPlaced = block.payload.items.map((_, idx) => {
      const zone = placedZones[idx]
      if (!zone) return []
      return Array.from(zone.querySelectorAll<HTMLButtonElement>('button')).map((b) => (b.textContent ?? '').trim())
    })
    const nextLocked = block.payload.items.map((_, idx) => {
      const zone = placedZones[idx]
      const tokZone = root.querySelectorAll<HTMLElement>('.sj-order-core [data-order-tokens]')[idx]
      const anyBtn = zone?.querySelector<HTMLButtonElement>('button') ?? tokZone?.querySelector<HTMLButtonElement>('button')
      return Boolean(anyBtn?.disabled)
    })
    const nextStatus = block.payload.items.map((_, idx) => {
      const rowWrap = placedZones[idx]?.parentElement
      const badgeEl = rowWrap?.querySelector<HTMLElement>('[data-grade-badge]')
      return parseGradeStatus(badgeEl?.getAttribute('data-grade-badge'))
    })
    setPlacedByItem((prev) => (JSON.stringify(prev) === JSON.stringify(nextPlaced) ? prev : nextPlaced))
    setLockedByItem((prev) => (JSON.stringify(prev) === JSON.stringify(nextLocked) ? prev : nextLocked))
    setStatusByItem((prev) => (JSON.stringify(prev) === JSON.stringify(nextStatus) ? prev : nextStatus))
  }, [block.payload.items])

  useOrderDomSync(wrapRef, syncFromCore, block.blockId)

  if (!isWords && !isPictures) return children

  const clickCoreToken = (itemIdx: number, text: string) => {
    const root = wrapRef.current
    if (!root) return
    const tokZone = root.querySelectorAll<HTMLElement>('.sj-order-core [data-order-tokens]')[itemIdx]
    const btn = Array.from(tokZone?.querySelectorAll<HTMLButtonElement>('button') ?? []).find((b) => (b.textContent ?? '').trim() === text)
    if (btn && !btn.disabled) btn.click()
  }

  const clickCorePlaced = (itemIdx: number, placedIdx: number) => {
    const root = wrapRef.current
    if (!root) return
    const zone = root.querySelectorAll<HTMLElement>('.sj-order-core [data-order-placed]')[itemIdx]
    const btn = zone?.querySelectorAll<HTMLButtonElement>('button')[placedIdx]
    if (btn && !btn.disabled) btn.click()
  }

  if (isPictures) {
    return (
      <div ref={wrapRef} data-sj-order-decorated="pictures" className="sj-order-decorated sj-order-pictures-dec flex flex-col">
        <div className="sj-order-core">{children}</div>
        {block.payload.items.map((item, itemIdx) => {
          const placed = placedByItem[itemIdx] ?? []
          const locked = lockedByItem[itemIdx] === true
          const st = statusByItem[itemIdx]
          const count = item.tokens.length
          return (
            <div key={item.itemId} data-sj-order-ui={item.itemId} className="sj-op-ui flex flex-col">
              {item.prompt || item.audioCue ? (
                <div className="flex flex-wrap items-center gap-2">
                  {item.prompt ? <span className="text-sm">{renderInlineEmphasis(item.prompt)}</span> : null}
                  {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
                </div>
              ) : null}
              <BookItemHint id={`sj-ord-hint-${item.itemId}`} text={item.hint} />
              <div data-sj-items="" className="sj-op-row grid grid-cols-3">
                {item.tokens.map((tok) => {
                  const src = tok.assetId ? host.resolveMediaUrl(tok.assetId) : null
                  const used = placed.includes(tok.text.trim())
                  const alt = stripInlineEmphasis(tok.text)
                  return (
                    <button
                      key={tok.optionId}
                      type="button"
                      disabled={locked || used}
                      data-sj-used={used ? 'true' : undefined}
                      onClick={() => clickCoreToken(itemIdx, tok.text.trim())}
                      className="sj-op-pic-btn flex items-start text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span data-sj-number="" className="sj-op-pic-num shrink-0">{renderInlineEmphasis(tok.text)}</span>
                      <span data-sj-picture="" className="sj-op-pic-box flex min-w-0 flex-1 overflow-hidden">
                        {src ? <img src={src} alt={alt} data-media-slot={tok.assetId} className="sj-op-pic-img" /> : <span className="eb-image-placeholder sj-op-pic-img" />}
                      </span>
                    </button>
                  )
                })}
              </div>
              <div data-sj-order-slots="" className="sj-op-slots flex flex-wrap items-center justify-center">
                {Array.from({ length: count }, (_, slotIdx) => {
                  const val = placed[slotIdx]
                  return (
                    <Fragment key={slotIdx}>
                      {slotIdx > 0 ? <span aria-hidden="true" className="sj-op-arrow">→</span> : null}
                      <span className="sj-op-bracket-group inline-flex items-center">
                        <span aria-hidden="true" className="sj-op-paren">(</span>
                        <button
                          type="button"
                          disabled={locked || !val}
                          data-sj-slot={String(slotIdx + 1)}
                          aria-label={val ? `${val}` : undefined}
                          aria-hidden={!val ? 'true' : undefined}
                          tabIndex={val && !locked ? 0 : -1}
                          onClick={() => clickCorePlaced(itemIdx, slotIdx)}
                          className="sj-op-slot-btn inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          {val ? <span>{val}</span> : null}
                        </button>
                        <span aria-hidden="true" className="sj-op-paren">)</span>
                      </span>
                    </Fragment>
                  )
                })}
                {st && st !== 'unanswered' ? <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} /> : null}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div ref={wrapRef} data-sj-order-decorated="words" className="sj-order-decorated sj-order-words-dec flex flex-col">
      <div className="sj-order-core">{children}</div>
      <div data-sj-items="" className="sj-ow-list flex flex-col">
        {block.payload.items.map((item, itemIdx) => {
          const placed = placedByItem[itemIdx] ?? []
          const locked = lockedByItem[itemIdx] === true
          const st = statusByItem[itemIdx]
          const src = item.assetId ? host.resolveMediaUrl(item.assetId) : null
          const numText = `${String(itemIdx + 1)})`
          const isFour = item.tokens.length >= 4
          return (
            <div key={item.itemId} data-sj-item={item.itemId} data-sj-ow-count={String(item.tokens.length)} className="sj-ow-row flex flex-col sm:flex-row sm:items-start">
              <div className="sj-ow-left flex items-start shrink-0">
                <span data-sj-number="" className="sj-ow-num shrink-0">{numText}</span>
                {item.assetId ? (
                  <div data-sj-picture="" className="sj-ow-media overflow-hidden">
                    {src ? <img src={src} alt={stripInlineEmphasis(item.alt ?? numText)} data-media-slot={item.assetId} className="sj-ow-img" /> : <span className="eb-image-placeholder sj-ow-img" />}
                  </div>
                ) : null}
              </div>
              <div className="sj-ow-right flex min-w-0 flex-1 flex-col">
                {item.prompt || item.audioCue ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {item.prompt ? <span className="text-sm">{renderInlineEmphasis(item.prompt)}</span> : null}
                    {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
                  </div>
                ) : null}
                <BookItemHint id={`sj-ord-hint-${item.itemId}`} text={item.hint} />
                <div className="sj-ow-line-row flex flex-wrap items-end gap-1.5">
                  <div data-sj-order-line="" className="sj-ow-line flex min-w-0 flex-1 flex-wrap items-center">
                    {placed.map((word, pIdx) => (
                      <button
                        key={`${word}-${String(pIdx)}`}
                        type="button"
                        disabled={locked}
                        onClick={() => clickCorePlaced(itemIdx, pIdx)}
                        className="sj-ow-placed-word inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <span>{word}</span>
                      </button>
                    ))}
                  </div>
                  <span aria-hidden="true" className="sj-ow-period">.</span>
                  {st && st !== 'unanswered' ? <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} /> : null}
                </div>
                <div data-sj-bank="" className={isFour ? 'sj-ow-bar sj-ow-bar-4 grid grid-cols-2' : 'sj-ow-bar sj-ow-bar-3 grid grid-cols-3'}>
                  {item.tokens.map((tok) => {
                    const text = tok.text.trim()
                    const used = placed.includes(text)
                    return (
                      <button
                        key={tok.optionId}
                        type="button"
                        disabled={locked || used}
                        data-sj-used={used ? 'true' : undefined}
                        onClick={() => clickCoreToken(itemIdx, text)}
                        className="sj-ow-chip inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <span>{renderInlineEmphasis(tok.text)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
