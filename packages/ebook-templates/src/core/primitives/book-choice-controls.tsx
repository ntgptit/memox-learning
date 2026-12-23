import type { ReactNode } from 'react'

import { EbookFlagSvg } from '../blocks/flags.tsx'
import { BookCorrectMark } from './book-correct-mark.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from './book-inline-text.tsx'

const CIRCLED_START_RE = /^([ⓐ-ⓩ①-⑳])(?:\s+(.*))?$/u

export function splitOptionBadge(label: string, index: number): { badge: string; caption?: string } {
  const trimmed = label.trim()
  const match = CIRCLED_START_RE.exec(trimmed)
  if (match && match[1]) {
    const rest = match[2]?.trim()
    return { badge: match[1], caption: rest && rest.length > 0 ? rest : undefined }
  }
  const fallbackBadge = index >= 0 && index < 26 ? String.fromCodePoint(0x24d0 + index) : String(index + 1)
  return { badge: fallbackBadge, caption: trimmed.length > 0 ? trimmed : undefined }
}

function ImagePlaceholderIcon(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-8 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 15-4.5-4.5a2 2 0 0 0-2.8 0L7 17" />
    </svg>
  )
}

export interface BookChoiceButtonProps {
  children: ReactNode
  selected: boolean
  compact?: boolean
  disabled?: boolean
  ariaLabel?: string
  /** Set on the right option once the answers are shown. */
  correctMark?: string
  onClick: () => void
}

/** On a phone the words of the mark stand under the option, so they never narrow its text. */
function MarkedChoice({ mark, compact, children }: { mark: ReactNode; compact: boolean; children: ReactNode }): ReactNode {
  return (
    <span className={compact ? 'inline-flex items-center gap-2' : 'flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-2'}>
      <span className="min-w-0">{children}</span>
      {mark}
    </span>
  )
}

export function BookChoiceButton({
  children,
  selected,
  compact = false,
  disabled = false,
  ariaLabel,
  correctMark,
  onClick,
}: BookChoiceButtonProps): ReactNode {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel !== undefined && correctMark !== undefined ? `${stripInlineEmphasis(ariaLabel)} ${correctMark}` : stripInlineEmphasis(ariaLabel)}
      aria-pressed={selected}
      data-choice-selected={selected ? '' : undefined}
      data-choice-correct-revealed={correctMark === undefined ? undefined : ''}
      className={`eb-choice-btn inline-flex items-center gap-2 border shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-75 ${
        compact
          ? 'min-h-11 min-w-11 justify-center rounded-md px-3 py-1.5 text-sm font-semibold'
          : 'min-h-11 rounded-md px-3 py-1.5 text-left text-sm font-medium'
      } ${selected ? 'eb-choice-selected font-semibold' : ''}`}
    >
      {correctMark === undefined ? children : <MarkedChoice mark={<BookCorrectMark label={correctMark} look={compact ? 'tick' : 'words'} />} compact={compact}>{children}</MarkedChoice>}
    </button>
  )
}

export interface BookImageOptionCardProps {
  badge: string
  caption?: string
  src: string | null
  srcs?: ReadonlyArray<string | null>
  flagCode?: string
  alt: string
  selected: boolean
  disabled?: boolean
  onClick: () => void
}

export function BookImageOptionCard({
  badge,
  caption,
  src,
  srcs,
  flagCode,
  alt,
  selected,
  disabled = false,
  onClick,
}: BookImageOptionCardProps): ReactNode {
  const bundle = srcs !== undefined && srcs.length > 1 ? srcs : null
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={stripInlineEmphasis(caption ? `${badge} ${caption}` : `${badge} ${alt}`.trim())}
      data-choice-selected={selected ? '' : undefined}
      className={`eb-image-card relative flex min-h-11 w-full flex-col overflow-hidden rounded-xl border p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-75 ${
        selected ? 'eb-choice-selected' : ''
      }`}
    >
      <span className="eb-option-badge absolute top-2 left-2 z-10 inline-flex min-h-7 min-w-7 items-center justify-center rounded-full px-1 text-sm font-bold leading-none shadow-2xs">
        {badge}
      </span>
      {selected ? (
        <span
          aria-hidden="true"
          className="eb-selected-check absolute top-2 right-2 z-10 inline-flex size-6 items-center justify-center rounded-full shadow-2xs"
        >
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </span>
      ) : null}
      <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg">
        {bundle ? (
          <div data-option-bundle={bundle.length} className={`grid size-full gap-1 p-1 ${bundle.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {bundle.map((bundleSrc, bundleIdx) =>
              bundleSrc ? (
                <img key={bundleIdx} src={bundleSrc} alt={`${stripInlineEmphasis(alt)} ${bundleIdx + 1}`} className="size-full object-contain" />
              ) : (
                <div key={bundleIdx} className="eb-image-placeholder flex size-full items-center justify-center rounded-md">
                  <ImagePlaceholderIcon />
                </div>
              ),
            )}
          </div>
        ) : flagCode ? (
          <EbookFlagSvg code={flagCode} className="h-auto w-2/3 max-w-28 rounded border border-border/60 shadow-2xs" />
        ) : src ? (
          <img src={src} alt={stripInlineEmphasis(alt)} className="size-full object-contain" />
        ) : (
          <div className="eb-image-placeholder flex size-full items-center justify-center rounded-lg">
            <ImagePlaceholderIcon />
          </div>
        )}
      </div>
      {caption ? <span className="mt-1.5 w-full text-center text-pretty text-sm font-semibold">{renderInlineEmphasis(caption)}</span> : null}
    </button>
  )
}

export interface BookChartOptionCardProps {
  badge: string
  caption?: string
  chartId: string
  chart: ReactNode
  selected: boolean
  disabled?: boolean
  onClick: () => void
}

export function BookChartOptionCard({
  badge,
  caption,
  chartId,
  chart,
  selected,
  disabled = false,
  onClick,
}: BookChartOptionCardProps): ReactNode {
  return (
    <div
      data-chart-option=""
      data-choice-selected={selected ? '' : undefined}
      className={`eb-image-card eb-chart-option relative flex w-full flex-col gap-2 overflow-hidden rounded-xl border p-2 transition-colors ${
        selected ? 'eb-choice-selected' : ''
      }`}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-pressed={selected}
        aria-describedby={chartId}
        aria-label={stripInlineEmphasis(caption ? `${badge} ${caption}` : badge)}
        className="eb-option-badge inline-flex min-h-11 min-w-11 self-start items-center justify-center rounded-full px-1 text-sm font-bold leading-none shadow-2xs after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default"
      >
        {badge}
      </button>
      {selected ? (
        <span
          aria-hidden="true"
          className="eb-selected-check absolute top-2 right-2 z-10 inline-flex size-6 items-center justify-center rounded-full shadow-2xs"
        >
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </span>
      ) : null}
      <div id={chartId} className="pointer-events-none w-full">
        {chart}
      </div>
      {caption ? <span className="w-full text-center text-pretty text-sm font-semibold">{renderInlineEmphasis(caption)}</span> : null}
    </div>
  )
}

export const BOOK_VISUAL_LEGEND_FRAME = 'mx-auto w-full max-w-2xl px-2 sm:px-4'

export interface BookVisualLegendOption {
  optionId: string
  label: string
  labelHidden?: boolean
  assetId?: string
  alt?: string
  flagCode?: string
}

export interface BookVisualLegendProps {
  options: readonly BookVisualLegendOption[]
  resolveMediaUrl: (assetId: string) => string | null
}

export function BookVisualLegend({ options, resolveMediaUrl }: BookVisualLegendProps): ReactNode {
  return (
    <div
      data-visual-legend=""
      className={`${BOOK_VISUAL_LEGEND_FRAME} grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3`}
    >
      {options.map((opt, idx) => {
        const { badge, caption } = splitOptionBadge(opt.label, idx)
        const src = opt.assetId ? resolveMediaUrl(opt.assetId) : null
        return (
          <div
            key={opt.optionId}
            data-legend-option={opt.optionId}
            className="eb-image-card relative flex flex-col overflow-hidden rounded-xl border p-2"
          >
            <span className="eb-option-badge absolute top-2 left-2 z-10 inline-flex min-h-7 min-w-7 items-center justify-center rounded-full px-1 text-sm font-bold leading-none shadow-2xs">
              {badge}
            </span>
            <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg">
              {opt.flagCode ? (
                <EbookFlagSvg code={opt.flagCode} className="h-auto w-2/3 max-w-28 rounded border border-border/60 shadow-2xs" />
              ) : src ? (
                <img src={src} alt={stripInlineEmphasis(opt.alt ?? caption ?? opt.label)} className="size-full object-contain" />
              ) : (
                <div className="eb-image-placeholder flex size-full items-center justify-center rounded-lg">
                  <ImagePlaceholderIcon />
                </div>
              )}
            </div>
            {caption && !opt.labelHidden ? <span className="mt-1.5 w-full text-center text-pretty text-sm font-medium">{renderInlineEmphasis(caption)}</span> : null}
          </div>
        )
      })}
    </div>
  )
}

export interface BookCheckToggleProps {
  checked: boolean
  ariaLabel: string
  disabled?: boolean
  onToggle: () => void
}

export function BookCheckToggle({ checked, ariaLabel, disabled = false, onToggle }: BookCheckToggleProps): ReactNode {
  return (
    <button
      type="button"
      data-table-check=""
      onClick={onToggle}
      disabled={disabled}
      aria-label={stripInlineEmphasis(ariaLabel)}
      aria-pressed={checked}
      className={`eb-choice-btn inline-flex size-9 shrink-0 items-center justify-center rounded-md border shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-75 ${
        checked ? 'eb-choice-selected' : ''
      }`}
    >
      {checked ? (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : null}
    </button>
  )
}
