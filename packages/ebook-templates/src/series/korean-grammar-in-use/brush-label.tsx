import type { ReactNode } from 'react'

import { explanationLangAttrs } from '../../core/explanation/lang-attrs.ts'
import { renderInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'

export type BrushBannerVariant = 'plum-brush' | 'olive-brush' | 'wine-brush' | 'slate-brush' | 'violet-brush'

function splitBannerCadence(title: string): { head: string; tail: string } {
  const idx = title.lastIndexOf(' ')
  if (idx <= 0 || idx >= title.length - 2) return { head: title, tail: '' }
  return { head: title.slice(0, idx), tail: title.slice(idx + 1) }
}

export function KgiuBrushBanner({
  title,
  titleLang,
  chapterBadge,
  variant,
  showSplatter = false,
}: {
  title: string
  titleLang?: string
  chapterBadge?: string
  variant: BrushBannerVariant
  showSplatter?: boolean
}): ReactNode {
  const { head, tail } = splitBannerCadence(title)
  if (chapterBadge) {
    const badgeParts = /^(\d+)(.*)$/.exec(chapterBadge.trim())
    const numPart = badgeParts?.[1] ?? chapterBadge.trim()
    const unitPart = badgeParts?.[2] ?? ''
    const isLongNum = numPart.length >= 2
    return (
      <span className="kgiu-chapter-test-banner-wrap inline-flex max-w-full items-center">
        <h3
          data-kgiu-brush={variant}
          data-chapter-test-banner="true"
          className="kgiu-brush-banner kgiu-chapter-test-banner relative inline-flex min-h-[76px] items-center gap-4 px-5 py-3 pr-10 font-sans tracking-tight text-white sm:min-h-[92px] sm:gap-5 sm:px-6 sm:pr-12"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 360 96"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full"
          >
            <path
              d="M16 14 C72 4, 210 3, 318 11 C344 13, 355 24, 352 44 C350 66, 338 82, 304 85 C224 91, 96 92, 24 84 C6 81, 3 62, 5 42 C6 24, 8 17, 16 14 Z"
              fill="currentColor"
            />
          </svg>
          <span className="kgiu-chapter-test-circle relative z-10 inline-flex size-14 shrink-0 items-baseline justify-center rounded-full bg-white pt-2.5 shadow-2xs sm:size-[68px] sm:pt-3">
            <span
              className={`font-serif font-extrabold leading-none tracking-tight text-[#1a1a1f] tabular-nums ${
                isLongNum ? 'text-[26px] sm:text-[34px]' : 'text-[30px] sm:text-[38px]'
              }`}
            >
              {numPart}
            </span>
            {unitPart ? (
              <span className="ml-0.5 font-sans text-[12px] font-bold leading-none text-[#1a1a1f] sm:text-[14px]">
                {unitPart}
              </span>
            ) : null}
          </span>
          <span {...explanationLangAttrs(titleLang)} className="kgiu-brush-text relative z-10 inline text-white">
            <span className="kgiu-brush-head font-extrabold leading-tight">{renderInlineEmphasis(head)}</span>
            {tail ? (
              <>
                {' '}
                <span className="kgiu-brush-tail font-bold leading-tight opacity-95">{renderInlineEmphasis(tail)}</span>
              </>
            ) : null}
          </span>
        </h3>
      </span>
    )
  }
  return (
    <span className="inline-flex max-w-full items-center gap-1.5">
      <h3
        data-kgiu-brush={variant}
        className="kgiu-brush-banner relative inline-flex items-center gap-2.5 px-6 py-2 pr-9 font-sans tracking-tight text-white"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 300 58"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full"
        >
          <path
            d="M10 11 C42 2, 128 4, 214 6 C252 7, 274 10, 296 15 C284 21, 290 28, 276 34 C286 40, 266 49, 232 50 C172 52, 68 53, 14 46 C2 41, 1 18, 10 11 Z"
            fill="currentColor"
          />
          <path
            d="M272 22 L299 19 L282 28 Z M268 38 L294 37 L277 44 Z"
            fill="currentColor"
            opacity="0.72"
          />
        </svg>
        <span {...explanationLangAttrs(titleLang)} className="kgiu-brush-text relative z-10 inline text-white">
          <span className="kgiu-brush-head font-extrabold leading-tight">{renderInlineEmphasis(head)}</span>
          {tail ? (
            <>
              {' '}
              <span className="kgiu-brush-tail font-bold leading-tight opacity-95">{renderInlineEmphasis(tail)}</span>
            </>
          ) : null}
        </span>
      </h3>
      {showSplatter ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 28 24"
          className="kgiu-brush-splatter size-6 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        >
          <path d="M4 17 10 6" />
          <path d="M12 19 18 7" />
          <path d="M20 17 25 10" />
        </svg>
      ) : null}
    </span>
  )
}
