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
  variant,
  showSplatter = false,
}: {
  title: string
  variant: BrushBannerVariant
  showSplatter?: boolean
}): ReactNode {
  const { head, tail } = splitBannerCadence(title)
  return (
    <span className="inline-flex items-center gap-2">
      <span data-kgiu-brush={variant} className="kgiu-brush-banner relative inline-flex items-center px-6 py-2">
        <svg
          aria-hidden="true"
          viewBox="0 0 260 54"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full"
        >
          <path
            d="M12 10 C48 2, 118 4, 186 6 C218 7, 246 4, 254 14 C260 22, 258 38, 248 45 C232 52, 182 48, 126 50 C72 52, 24 50, 8 42 C1 36, 2 16, 12 10 Z"
            fill="currentColor"
          />
        </svg>
        <span className="relative z-10 inline-flex items-baseline gap-1 font-sans tracking-tight text-white">
          <span className="text-[20px] font-extrabold leading-tight sm:text-[22px]">{renderInlineEmphasis(head)}</span>
          {tail ? (
            <span className="text-[16px] font-bold leading-tight opacity-95 sm:text-[18px]">
              {renderInlineEmphasis(tail)}
            </span>
          ) : null}
        </span>
      </span>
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
          <path d="M5 17 11 5" />
          <path d="M12 19 18 7" />
          <path d="M19 17 24 10" />
        </svg>
      ) : null}
    </span>
  )
}
