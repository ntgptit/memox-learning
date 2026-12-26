import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from 'react'

import { useEbookRenderContext } from '../../../core/kit/context.tsx'
import type { EbookCoreKit } from '../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import type { EbookPageSide } from '../../../core/schema/index.ts'
import { isSejongPageKind, sejongPartOfPageKind } from '../model/tokens.ts'
import { applySejongPageDomEffects } from '../model/wave3-dom-effects.ts'

export interface SejongPageContextValue {
  readonly pageKind: string
  readonly side?: EbookPageSide
  readonly pageLabel?: string
  readonly runningText?: string
}

const SejongPageContext = createContext<SejongPageContextValue>({ pageKind: 'standard' })

export function useSejongPageContext(): SejongPageContextValue {
  return useContext(SejongPageContext)
}

function SejongOpenerBackdropSvg(): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 532.913 720"
      preserveAspectRatio="xMidYMin slice"
      className="sj-opener-backdrop pointer-events-none absolute inset-0 size-full"
    >
      <path
        transform="translate(0 87.17)"
        d="M38.33 0.00C24.19 0.00 11.02 4.18 0.00 11.38L0.00 129.07C11.02 136.26 24.19 140.44 38.33 140.44C59.21 140.44 77.96 131.33 90.83 116.86C79.80 104.46 73.10 88.12 73.10 70.22C73.10 52.32 79.80 35.98 90.83 23.58C77.96 9.11 59.21 0.00 38.33 0.00Z"
        className="sj-opener-circle-1"
      />
      <path
        transform="translate(90.83 87.17)"
        d="M52.49 0.00C31.61 0.00 12.86 9.11 0.00 23.58C11.03 35.98 17.73 52.32 17.73 70.22C17.73 88.12 11.03 104.46 0.00 116.86C12.86 131.33 31.61 140.44 52.49 140.44C91.28 140.44 122.72 109.00 122.72 70.22C122.72 31.44 91.28 0.00 52.49 0.00Z"
        className="sj-opener-circle-2"
      />
      <path
        transform="translate(73.10 110.74)"
        d="M17.73 0.00C6.70 12.40 0.00 28.74 0.00 46.64C0.00 64.54 6.70 80.88 17.73 93.28C28.75 80.88 35.45 64.54 35.45 46.64C35.45 28.74 28.75 12.40 17.73 0.00Z"
        className="sj-opener-circle-mix"
      />
      <path
        transform="translate(500.75 98.36)"
        d="M32.17 0.00C12.81 12.50 0.00 34.27 0.00 59.03C0.00 83.78 12.81 105.55 32.17 118.05L32.17 0.00Z"
        className="sj-opener-circle-3"
      />
    </svg>
  )
}

function SejongPartBadge({ part, variant }: { part: '01' | '02' | '03'; variant: 'dark' | 'review' }): ReactNode {
  return (
    <span
      aria-hidden="true"
      data-sj-part-badge={part}
      className={
        variant === 'review'
          ? 'sj-part-disc sj-part-disc-review inline-flex shrink-0 flex-col items-center justify-center leading-none'
          : `sj-part-disc sj-part-disc-${part} inline-flex shrink-0 flex-col items-center justify-start leading-none`
      }
    >
      <span className="sj-part-disc-label">Part</span>
      <span className="sj-part-disc-num tabular-nums">{part}</span>
    </span>
  )
}

export function SejongRunningFooter({
  pageLabel,
  side,
  runningText,
}: {
  pageLabel: string
  side?: EbookPageSide
  runningText?: string
}): ReactNode {
  if (!pageLabel && !runningText) return null
  const isRight = side === 'right'
  return (
    <footer
      data-sj-footer=""
      data-sj-footer-side={isRight ? 'right' : 'left'}
      className={`sj-page-footer flex items-baseline tabular-nums ${isRight ? 'justify-end' : 'justify-start'}`}
    >
      {isRight ? (
        <>
          {runningText ? <span className="sj-running-text">{renderInlineEmphasis(runningText)}</span> : null}
          {pageLabel ? <span className="sj-page-num">{pageLabel}</span> : null}
        </>
      ) : (
        pageLabel ? <span className="sj-page-num">{pageLabel}</span> : null
      )}
    </footer>
  )
}

export const SejongPageFrame: EbookCoreKit['PageFrame'] = ({
  pageLabel,
  side,
  pageKind,
  runningText,
  children,
}) => {
  const { chapterMeta } = useEbookRenderContext()
  const sectionRef = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const el = sectionRef.current
    if (!el) return
    return applySejongPageDomEffects(el)
  })
  const knownKind = isSejongPageKind(pageKind) ? pageKind : 'standard'
  const part = sejongPartOfPageKind(pageKind)
  const isOpener = knownKind === 'chapter-opener' || knownKind === 'unit-opener'
  const isReview = knownKind === 'review'
  const isLeftPartPage = side === 'left' && (part === '01' || part === '02')
  const isRightPartPage = side === 'right' && (part === '01' || part === '02')
  const headerUnitText = chapterMeta?.badge && chapterMeta?.title
    ? `${chapterMeta.badge} · ${chapterMeta.title}`
    : (chapterMeta?.title ?? runningText)

  if (isOpener) {
    return (
      <SejongPageContext.Provider value={{ pageKind, side, pageLabel, runningText }}>
        <section
          ref={sectionRef}
          data-object=""
          data-page-kind={pageKind}
          data-sj-page={pageKind}
          data-sj-page-variant={knownKind}
          data-sj-side={side}
          className="sj-page sj-page-opener relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-x-clip"
        >
          <div className="sj-page-canvas sj-page-canvas-opener relative flex flex-1 flex-col">
            <SejongOpenerBackdropSvg />
            <div className="sj-opener-review-badge-wrap relative z-10 hidden justify-end px-4 pt-4 sm:px-8">
              <SejongPartBadge part="03" variant="review" />
            </div>
            <div className="sj-opener-surface relative z-10 flex flex-1 flex-col">
              {children}
            </div>
          </div>
        </section>
      </SejongPageContext.Provider>
    )
  }

  if (isReview) {
    return (
      <SejongPageContext.Provider value={{ pageKind, side }}>
        <section
          ref={sectionRef}
          data-object=""
          data-page-kind={pageKind}
          data-sj-page={pageKind}
          data-sj-page-variant="review"
          data-sj-part="03"
          data-sj-side={side}
          className="sj-page sj-page-review relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-x-clip"
        >
          <div className="sj-page-canvas sj-page-canvas-review relative flex flex-1 flex-col gap-4 px-3 py-5 sm:px-7 sm:py-7">
            <div className="flex items-center justify-end">
              <SejongPartBadge part="03" variant="review" />
            </div>
            <div className="sj-page-body flex flex-1 flex-col gap-5">{children}</div>
            <SejongRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} />
          </div>
        </section>
      </SejongPageContext.Provider>
    )
  }

  return (
    <SejongPageContext.Provider value={{ pageKind, side }}>
      <section
        ref={sectionRef}
        data-object=""
        data-page-kind={pageKind}
        data-sj-page={pageKind}
        data-sj-page-variant={knownKind}
        data-sj-part={part}
        data-sj-side={side}
        className="sj-page sj-page-sheet relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-x-clip"
      >
        <div className="sj-page-canvas sj-page-canvas-sheet relative flex flex-1 flex-col">
          {isLeftPartPage ? (
            <div
              aria-hidden="true"
              data-sj-even-band={part === '02' ? 'part-2' : 'part-1'}
              className={`sj-even-band sj-even-band-${part === '02' ? 'part-2' : 'part-1'}`}
            />
          ) : null}
          {isRightPartPage ? (
            <>
              <div
                aria-hidden="true"
                data-sj-odd-back={part === '02' ? 'part-2' : 'part-1'}
                className={`sj-odd-band-back sj-odd-band-back-${part === '02' ? 'part-2' : 'part-1'}`}
              />
              <div
                aria-hidden="true"
                data-sj-odd-front={part === '02' ? 'part-2' : 'part-1'}
                className={`sj-odd-band-front sj-odd-band-front-${part === '02' ? 'part-2' : 'part-1'}`}
              />
              {headerUnitText ? (
                <span data-sj-running-head="" className="sj-odd-running-head">
                  {renderInlineEmphasis(headerUnitText)}
                </span>
              ) : null}
              <SejongPartBadge part={part} variant="dark" />
            </>
          ) : null}
          <div className="sj-page-stage relative flex flex-1 flex-col">
            {children}
          </div>
          <SejongRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} />
        </div>
      </section>
    </SejongPageContext.Provider>
  )
}
