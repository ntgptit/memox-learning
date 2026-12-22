import type { ReactNode } from 'react'

import { renderInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'

export type BrushBannerVariant = 'plum-brush' | 'olive-brush' | 'wine-brush' | 'slate-brush' | 'violet-brush'

function splitBannerCadence(title: string): { head: string; tail: string } {
  const idx = title.lastIndexOf(' ')
  if (idx <= 0 || idx >= title.length - 2) return { head: title, tail: '' }
  return { head: title.slice(0, idx), tail: title.slice(idx + 1) }
}

export function KgiuBrushBanner({
  title,
  chapterBadge,
  variant,
  showSplatter = false,
}: {
  title: string
  chapterBadge?: string
  variant: BrushBannerVariant
  showSplatter?: boolean
}): ReactNode {
  const { head, tail } = splitBannerCadence(title)
  const compactBadge = chapterBadge !== undefined && chapterBadge.trim().length >= 3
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
        {chapterBadge ? (
          <span
            className={`kgiu-brush-chapter-badge relative z-10 inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white/85 font-serif font-extrabold leading-none text-white tabular-nums ${
              compactBadge ? 'size-11 text-[16px]' : 'size-11 text-[20px]'
            }`}
          >
            {renderInlineEmphasis(chapterBadge)}
          </span>
        ) : null}
        <span className="kgiu-brush-text relative z-10 inline text-white">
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
