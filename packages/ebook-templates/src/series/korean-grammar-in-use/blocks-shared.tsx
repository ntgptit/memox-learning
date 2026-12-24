import type { ReactNode } from 'react'

import { explanationLangAttrs } from '../../core/explanation/lang-attrs.ts'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookIllustrationGalleryItem } from '../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type { EbookBlockFrameStyle } from '../../core/schema/index.ts'
import { KgiuComicStrip, KgiuTimeline } from './comic-galleries.tsx'
import { parseMultilineDialogue, type ParsedSpeakerTurn } from './fill-prompt-helpers.tsx'

export function shouldShowKgiuHeadingTranslation(
  translationLang: string | undefined,
  opts: { level?: number; appearance?: string },
): boolean {
  if (translationLang !== 'en') return true
  if (opts.appearance?.startsWith('label-')) return false
  if (opts.level === 2) return false
  return true
}

export function KgiuHeadingTranslation({
  translation,
  level,
  appearance,
  className = 'kgiu-translation-line text-pretty',
}: {
  translation?: string
  level?: number
  appearance?: string
  className?: string
}): ReactNode {
  const host = useHost()
  if (!translation) return null
  if (!shouldShowKgiuHeadingTranslation(host.translationLang, { level, appearance })) return null
  return (
    <p lang={host.translationLang} className={className}>
      {renderInlineEmphasis(translation)}
    </p>
  )
}

export function KgiuLessonBand({
  title,
  titleLang,
  subtitle,
  translation,
  audioCue,
  bandClassName,
  badgeNode,
}: {
  title: string
  titleLang?: string
  subtitle?: string
  translation?: string
  audioCue?: ReactNode
  bandClassName: string
  badgeNode?: ReactNode
}): ReactNode {
  const host = useHost()
  const showTr = Boolean(translation) && shouldShowKgiuHeadingTranslation(host.translationLang, { level: 2 })
  return (
    <div data-kgiu-heading="lesson" className="flex flex-col gap-2">
      <div data-kgiu-lesson-band="" className={`${bandClassName} flex flex-col justify-center gap-1`}>
        <div className="flex min-w-0 items-center gap-4">
          {badgeNode}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h2 {...explanationLangAttrs(titleLang)} className="kgiu-lesson-title min-w-0 text-balance font-extrabold leading-tight tracking-tight">
              {renderInlineEmphasis(title)}
            </h2>
            {subtitle ? <p className="text-sm opacity-90">{renderInlineEmphasis(subtitle)}</p> : null}
            {showTr && translation ? (
              <p lang={host.translationLang} className="kgiu-translation-line kgiu-band-tr text-pretty">
                {renderInlineEmphasis(translation)}
              </p>
            ) : null}
          </div>
        </div>
      </div>
      {audioCue ? <div className="kgiu-band-audio flex justify-end">{audioCue}</div> : null}
    </div>
  )
}

export function KgiuImagePlaceholder({
  alt,
  aspect = '4 / 3',
  assetId,
}: {
  alt: string
  aspect?: string
  assetId?: string
}): ReactNode {
  const host = useHost()
  const meta = assetId ? host.resolveMediaMeta?.(assetId) : undefined
  const resolvedAspect =
    meta?.width && meta?.height ? `${String(meta.width)} / ${String(meta.height)}` : aspect
  const useMetaAlt = host.showTranslation && Boolean(meta?.alt)
  const resolvedAlt = useMetaAlt ? meta!.alt! : (alt || meta?.alt || '')
  const isPortrait = meta?.width !== undefined && meta?.height !== undefined && meta.height > meta.width
  const widthLimit = isPortrait ? 'max-w-xs' : 'kgiu-illustration-max'
  return (
    <div
      role="img"
      aria-label={stripInlineEmphasis(resolvedAlt)}
      lang={useMetaAlt ? host.translationLang : undefined}
      data-media-slot={assetId}
      style={{ aspectRatio: resolvedAspect }}
      className={`kgiu-img-placeholder mx-auto flex min-h-24 w-full ${widthLimit} flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-dashed p-3 text-center`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-8 shrink-0 opacity-50"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9.5" r="1.5" />
        <path d="m21 15-4.5-4.5a2 2 0 0 0-2.8 0L7 17" />
      </svg>
      {resolvedAlt ? (
        <span data-slot="placeholder-label" className="line-clamp-4 max-w-prose text-pretty text-xs leading-relaxed">
          {renderInlineEmphasis(resolvedAlt)}
        </span>
      ) : null}
    </div>
  )
}

/** A dialogue printed under its picture: every turn on its own line, its translation right below it. */
function GalleryTurns({ turns, translated }: { turns: readonly ParsedSpeakerTurn[]; translated: string }): ReactNode {
  const host = useHost()
  const translatedLines = parseMultilineDialogue(translated)?.map((turn) => turn.text) ?? translated.split('\n')
  const paired = translatedLines.length === turns.length ? translatedLines : null
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2 gap-y-1.5">
      {turns.map((turn, idx) => (
        <div key={idx} className="contents">
          <span className="kgiu-speaker font-sans font-bold">{renderInlineEmphasis(turn.speaker)}</span>
          <div className="min-w-0">
            <p className="text-pretty">{renderInlineEmphasis(turn.text)}</p>
            {paired ? <p lang={host.translationLang} className="kgiu-translation-line text-pretty text-sm">{renderInlineEmphasis(paired[idx]!)}</p> : null}
          </div>
        </div>
      ))}
      {translated && !paired ? <p lang={host.translationLang} className="kgiu-translation-line col-span-2 whitespace-pre-line text-sm">{renderInlineEmphasis(translated)}</p> : null}
    </div>
  )
}

interface KgiuGalleryProps {
  items: readonly EbookIllustrationGalleryItem[]
  columns?: 2 | 3
  appearance?: string
  frameStyle?: EbookBlockFrameStyle
  captionAboveBilingual?: boolean
}

export function KgiuIllustrationGallery({ frameStyle, ...props }: KgiuGalleryProps): ReactNode {
  const body =
    props.appearance === 'comic-5' ? (
      <KgiuComicStrip items={props.items} />
    ) : props.appearance === 'timeline' ? (
      <KgiuTimeline items={props.items} />
    ) : (
      <GalleryGrid {...props} />
    )
  return frameStyle === undefined ? body : <div data-frame-style={frameStyle}>{body}</div>
}

function GalleryGrid({ items, columns, appearance, captionAboveBilingual = false }: KgiuGalleryProps): ReactNode {
  const host = useHost()
  if (appearance === 'sequence-4') {
    return (
      <div
        data-appearance="sequence-4"
        className="kgiu-seq-4 rounded-xl border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] p-3 sm:p-4"
      >
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4 sm:gap-x-4 sm:gap-y-3">
          {items.map((item, idx) => {
            const rawCaption = (item.caption ?? '').trim()
            const isNumericCaption = /^\(?\d+\)?$/.test(rawCaption)
            const cornerLabel = isNumericCaption ? rawCaption : `(${String(idx + 1)})`
            return (
              <div key={item.itemId} className="kgiu-seq-4-cell relative flex flex-col gap-1.5">
                <span className="kgiu-seq-4-num absolute top-1.5 left-1.5 z-10 inline-flex min-w-6 items-center justify-center rounded-full bg-[var(--eb-paper)]/95 px-1.5 py-0.5 font-sans text-xs font-extrabold tabular-nums shadow-2xs">
                  {cornerLabel}
                </span>
                {idx > 0 && idx % 4 !== 0 ? (
                  <span aria-hidden="true" className="kgiu-seq-4-arrow hidden font-sans text-sm font-bold sm:inline">
                    →
                  </span>
                ) : null}
                {item.src ? (
                  <img
                    src={item.src}
                    alt={stripInlineEmphasis(item.alt)}
                    decoding="async"
                    className="aspect-4/3 w-full rounded-lg object-contain"
                  />
                ) : (
                  <div
                    role="img"
                    aria-label={stripInlineEmphasis(item.alt)}
                    lang={host.showTranslation ? host.translationLang : undefined}
                    className="kgiu-img-placeholder flex aspect-4/3 w-full items-center justify-center rounded-lg border border-dashed p-2 text-center text-xs"
                  >
                    {renderInlineEmphasis(item.alt)}
                  </div>
                )}
                {item.caption && !isNumericCaption ? (
                  <p className="text-center text-xs text-[var(--eb-ink-muted)]">{renderInlineEmphasis(item.caption)}</p>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    )
  }
  const isCompactGrid =
    appearance === 'grid-3' || appearance === 'grid-4' || appearance === 'grid-5' || appearance === 'grid-6'
  const gridCols =
    appearance === 'grid-3'
      ? 'grid-cols-2 sm:grid-cols-3'
      : appearance === 'grid-4'
        ? 'grid-cols-2 sm:grid-cols-4'
        : appearance === 'grid-5'
          ? 'grid-cols-2 sm:grid-cols-5'
          : appearance === 'grid-6'
            ? 'grid-cols-2 sm:grid-cols-6'
            : columns === 3
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2'
  const useCapAbove = captionAboveBilingual && appearance !== 'grid-3' && appearance !== 'grid-5'
  return (
    <div data-appearance={appearance} className={`grid ${isCompactGrid ? 'gap-3' : 'gap-4'} ${gridCols}`}>
      {items.map((item) => {
        const koCap = item.captionParts?.source ?? item.caption ?? ''
        const rawTrCap = item.captionParts?.translated ?? ''
        const capAttrs = explanationLangAttrs(item.captionParts?.explanationLang)
        const turns = parseMultilineDialogue(koCap)
        const trCap = /^[①-⑳]/.test(koCap) ? rawTrCap.replace(/^[①-⑳]\s*/, '') : rawTrCap
        const aboveCaptionNode =
          useCapAbove && turns === null && item.caption ? (
            <figcaption data-kgiu-gallery-cap="above" className="kgiu-beg-gal-cap flex flex-col items-center gap-0.5 text-center">
              <span {...capAttrs} className="text-pretty font-medium text-[var(--eb-ink)]">{renderInlineEmphasis(koCap)}</span>
              {trCap ? (
                <span lang={host.translationLang} className="text-pretty text-sm text-[var(--eb-ink-muted)]">
                  {renderInlineEmphasis(trCap)}
                </span>
              ) : null}
            </figcaption>
          ) : null
        return (
          <figure key={item.itemId} className="flex flex-col items-center gap-1.5">
            {aboveCaptionNode}
            {item.src ? (
              <img
                src={item.src}
                alt={stripInlineEmphasis(item.alt)}
                decoding="async"
                className={isCompactGrid ? 'max-h-36 w-full rounded-lg object-contain' : 'max-h-56 w-auto max-w-full rounded-lg object-contain'}
              />
            ) : (
              <KgiuImagePlaceholder alt={item.alt} aspect={isCompactGrid ? '1 / 1' : undefined} />
            )}
            {turns !== null ? (
              <figcaption className="w-full"><GalleryTurns turns={turns} translated={rawTrCap} /></figcaption>
            ) : !useCapAbove && item.caption ? (
              <figcaption {...capAttrs} className={`text-center text-pretty ${appearance === 'grid-5' ? 'text-sm font-medium text-[var(--eb-ink)]' : 'text-xs text-[var(--eb-ink-muted)]'}`}>
                {renderInlineEmphasis(item.caption)}
              </figcaption>
            ) : null}
          </figure>
        )
      })}
    </div>
  )
}
