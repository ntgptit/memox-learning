import type { ReactNode } from 'react'

import { defineEbookKit } from '../../core/kit/builder.ts'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookCoreKit, EbookOptionalCapabilities, EbookTemplateKit } from '../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type { EbookBlock } from '../../core/schema/index.ts'
import type { PageLayoutStrategy } from '../../core/strategies/contracts.ts'
import { defaultStrategies } from '../../core/strategies/defaults.tsx'
import { createStackedPageLayout, type FrameRenderProps } from '../../core/strategies/page-frames.tsx'
import { kgiuDiscAudioStrategy } from './audio-disc.tsx'
import { KgiuCueTable } from './cue-table.tsx'
import { createKgiuQuestionStrategy } from './question-strategy.tsx'
import { KgiuDrillTipContext, KgiuSpeakingDrill } from './speaking-drill.tsx'

export function shouldShowKgiuHeadingTranslation(
  translationLang: string | undefined,
  opts: { level?: number; appearance?: string },
): boolean {
  if (translationLang !== 'en') return true
  if (opts.appearance?.startsWith('label-')) return false
  if (opts.level === 2) return false
  return true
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
  const resolvedAlt = alt || meta?.alt || ''
  const isPortrait = meta?.width !== undefined && meta?.height !== undefined && meta.height > meta.width
  const widthLimit = isPortrait ? 'max-w-xs' : 'max-w-xl'
  return (
    <div
      role="img"
      aria-label={stripInlineEmphasis(resolvedAlt)}
      data-media-slot={assetId}
      style={{ aspectRatio: resolvedAspect }}
      className={`kgiu-img-placeholder mx-auto flex min-h-28 w-full ${widthLimit} flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-4 text-center`}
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
      {resolvedAlt ? <span className="max-w-prose text-pretty text-xs leading-relaxed">{renderInlineEmphasis(resolvedAlt)}</span> : null}
    </div>
  )
}

export function KgiuFrameGroup({ frame, ariaLabel, children }: FrameRenderProps): ReactNode {
  const kindClass =
    frame.kind === 'exercise'
      ? 'kgiu-frame-exercise gap-6 px-4 py-6 sm:px-8 sm:py-8'
      : frame.kind === 'note'
        ? 'kgiu-frame-note gap-4 rounded-lg border p-4 sm:p-6'
        : frame.kind === 'compare'
          ? 'kgiu-frame-compare gap-8 rounded-lg border p-4 sm:p-6'
          : 'gap-4 rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-surface-soft)]/50 p-4 sm:p-6'
  return (
    <section
      role="group"
      aria-label={ariaLabel}
      data-frame-id={frame.frameId}
      data-frame-kind={frame.kind}
      data-frame-continued={frame.continued ? 'true' : undefined}
      className={`kgiu-frame flex flex-col ${kindClass}`}
    >
      {children}
    </section>
  )
}

const stackedKgiuBaseLayout = createStackedPageLayout({ renderFrame: KgiuFrameGroup })

export const kgiuPageLayout: PageLayoutStrategy = {
  id: 'kgiu-stacked-with-drill-tips',
  Render: ({ page, blocks, renderBlock }) => {
    const tipMap = new Map<string, Extract<EbookBlock, { kind: 'glossary-box' }>>()
    const consumedTipIds = new Set<string>()
    for (let i = 0; i < blocks.length - 1; i += 1) {
      const curr = blocks[i]!
      const next = blocks[i + 1]!
      if (
        curr.kind === 'speaking-drill' &&
        next.kind === 'glossary-box' &&
        (next.payload.title ?? '').trim().toLowerCase() === 'tip'
      ) {
        tipMap.set(curr.blockId, next)
        consumedTipIds.add(next.blockId)
      }
    }
    const visibleBlocks = consumedTipIds.size > 0 ? blocks.filter((b) => !consumedTipIds.has(b.blockId)) : blocks
    return (
      <KgiuDrillTipContext.Provider value={tipMap}>
        <stackedKgiuBaseLayout.Render page={page} blocks={visibleBlocks} renderBlock={renderBlock} />
      </KgiuDrillTipContext.Provider>
    )
  },
}

export const kgiuSeriesCoreKit: EbookCoreKit = {
  PageFrame: ({ pageLabel, pageKind, runningText, children }) => (
    <section
      data-object=""
      data-page-kind={pageKind}
      className="kgiu-page relative mx-auto flex w-full max-w-215 break-keep flex-col gap-6 rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] px-4 py-6 sm:rounded-lg sm:border sm:px-8 sm:py-8 sm:shadow-xs"
    >
      <div className="flex flex-col gap-6">{children}</div>
      {pageLabel.length > 0 ? (
        <footer className="mt-2 flex items-center justify-between pt-3 text-xs text-[var(--eb-ink-muted)]">
          <span>{runningText ?? ''}</span>
          <span className="font-semibold tabular-nums">{pageLabel}</span>
        </footer>
      ) : null}
    </section>
  ),
  ChapterHeader: ({ title, subtitle, translation, badge, audioCue }) => (
    <header className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-3">
          {badge ? <span className="kgiu-chapter-badge rounded-full px-3 py-1 text-sm font-extrabold">{renderInlineEmphasis(badge)}</span> : null}
          <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">{renderInlineEmphasis(title)}</h1>
        </div>
        {audioCue}
      </div>
      {subtitle ? <p className="text-base opacity-90">{renderInlineEmphasis(subtitle)}</p> : null}
      {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
    </header>
  ),
  SectionHeading: ({ title, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
    const host = useHost()
    const Tag = level === 1 ? 'h1' : level === 3 ? 'h3' : 'h2'
    const showTr = Boolean(translation) && shouldShowKgiuHeadingTranslation(host.translationLang, { level, appearance })
    return (
      <div data-kgiu-heading={appearance ?? `level-${String(level)}`} className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            {badge ? <span className="kgiu-heading-badge inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-bold">{renderInlineEmphasis(badge)}</span> : null}
            <Tag className="text-balance text-xl font-bold tracking-tight">{renderInlineEmphasis(title)}</Tag>
          </div>
          {subtitle ? <p className="text-sm text-[var(--eb-ink-muted)]">{renderInlineEmphasis(subtitle)}</p> : null}
          {showTr && translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
        {audioCue}
      </div>
    )
  },
  ExampleFrame: ({ label, variant, appearance, children }) => {
    if (appearance === 'prose') {
      return (
        <div data-kgiu-example="prose" className="flex flex-col gap-2">
          {children}
        </div>
      )
    }
    if (appearance === 'warmup') {
      return (
        <div data-kgiu-example="warmup" className="kgiu-warmup-box flex flex-col gap-4">
          {children}
        </div>
      )
    }
    if (appearance === 'formula') {
      return (
        <div data-kgiu-example="formula" className="kgiu-formula-box grid grid-cols-1 gap-2 rounded-lg border px-4 py-3 font-medium sm:grid-cols-2 sm:gap-6">
          {label ? <span className="col-span-full text-xs font-bold uppercase tracking-wide text-[var(--eb-ink-muted)]">{renderInlineEmphasis(label)}</span> : null}
          {children}
        </div>
      )
    }
    if (variant === 'bogi') {
      return (
        <div data-kgiu-example="bogi" className="kgiu-bogi-box flex flex-col gap-2 rounded-lg border px-4 py-3">
          {label ? (
            <span className="kgiu-bogi-pill inline-flex self-start rounded px-3 py-1 text-xs font-bold leading-none">
              {renderInlineEmphasis(label)}
            </span>
          ) : null}
          <div className="flex flex-col gap-2">{children}</div>
        </div>
      )
    }
    return (
      <div
        data-kgiu-example={appearance ?? variant ?? 'default'}
        className="flex flex-col gap-2 rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)]/80 px-4 py-3"
      >
        {label ? <span className="text-xs font-bold text-[var(--eb-ink-muted)]">{renderInlineEmphasis(label)}</span> : null}
        {children}
      </div>
    )
  },
  DialogueItem: ({ speaker, children, translation, translationLang, appearance }) => (
    <div data-kgiu-dialogue-item={appearance} className="grid grid-cols-[minmax(1.75rem,auto)_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1">
      <strong className="kgiu-speaker eb-accent-ink font-bold">{renderInlineEmphasis(speaker)}</strong>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="text-pretty leading-relaxed">{children}</div>
        {translation ? (
          <p lang={translationLang} className="kgiu-translation-line text-pretty">
            {renderInlineEmphasis(translation)}
          </p>
        ) : null}
      </div>
    </div>
  ),
  VocabChip: ({ term, subtext, media, saved, onSelect }) => (
    <button
      type="button"
      data-slot="row"
      onClick={onSelect}
      aria-pressed={saved}
      className="kgiu-vocab-row flex min-h-11 w-full cursor-pointer items-baseline justify-between gap-2 rounded-lg px-2 py-1 text-left text-sm transition-colors hover:bg-[var(--eb-surface-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        {media}
        <strong className="shrink-0 font-bold text-[var(--eb-ink)]">{renderInlineEmphasis(term)}</strong>
        {subtext ? <span className="min-w-0 flex-1 text-pretty text-[var(--eb-ink-muted)]">{renderInlineEmphasis(subtext)}</span> : null}
      </span>
      {saved ? <span className="eb-accent-ink shrink-0 text-xs font-bold">✓</span> : null}
    </button>
  ),
  AnswerLine: ({ before, after, input }) => (
    <span className="inline-flex max-w-full flex-wrap items-baseline gap-x-1 gap-y-1 leading-relaxed">
      {before ? <span>{renderInlineEmphasis(before)}</span> : null}
      {input}
      {after ? <span>{renderInlineEmphasis(after)}</span> : null}
    </span>
  ),
  ItemNumber: ({ value, sourceLabel }) => {
    const display =
      sourceLabel !== undefined
        ? sourceLabel
        : typeof value === 'number'
          ? `(${String(value)})`
          : String(value)
    return (
      <span className="kgiu-item-num inline-flex shrink-0 items-baseline font-bold tabular-nums">
        {renderInlineEmphasis(display)}
      </span>
    )
  },
  NoteCallout: ({ tone, title, body, appearance, marker, level, children }) => {
    const indent = level === 2 ? 'pl-4' : level === 3 ? 'pl-8' : ''
    const sourceEmpty = !body ? 'true' : undefined
    if (appearance === 'prose') {
      return (
        <div
          data-kgiu-note="prose"
          data-note-source-empty={sourceEmpty}
          className={`flex items-baseline gap-3 leading-relaxed text-[var(--eb-ink)] ${indent}`}
        >
          {marker ? <span className="kgiu-note-marker shrink-0 font-bold">{marker}</span> : null}
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      )
    }
    if (appearance === 'reference') {
      return (
        <div
          data-kgiu-note="reference"
          data-note-source-empty={sourceEmpty}
          className="kgiu-note-reference flex items-start gap-2 py-1 font-medium"
        >
          <span aria-hidden="true" className="shrink-0">☞</span>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      )
    }
    if (appearance === 'erratum') {
      return (
        <div
          data-kgiu-note="erratum"
          data-note-source-empty={sourceEmpty}
          className="kgiu-note-erratum rounded-lg border px-4 py-2 text-xs leading-relaxed"
        >
          {children}
        </div>
      )
    }
    return (
      <aside
        data-kgiu-note={appearance ?? tone}
        data-note-source-empty={sourceEmpty}
        className="kgiu-frame-note flex flex-col gap-2 rounded-lg border p-4"
      >
        {title ? <p className="font-bold text-[var(--eb-ink)]">{renderInlineEmphasis(title)}</p> : null}
        <div className="text-pretty leading-relaxed">{children}</div>
      </aside>
    )
  },
  IllustrationFrame: ({ src, alt, caption, assetId }) => (
    <figure className="flex flex-col items-center gap-2">
      {src ? (
        <img src={src} alt={stripInlineEmphasis(alt)} data-media-slot={assetId} className="max-h-96 w-auto max-w-full rounded-lg object-contain" />
      ) : (
        <KgiuImagePlaceholder alt={alt} assetId={assetId} />
      )}
      {caption ? <figcaption className="text-center text-pretty text-sm text-[var(--eb-ink-muted)]">{renderInlineEmphasis(caption)}</figcaption> : null}
    </figure>
  ),
}

export const kgiuSeriesOptionalCapabilities: EbookOptionalCapabilities = {
  CueTable: (props) => <KgiuCueTable {...props} />,
  SpeakingDrill: (props) => <KgiuSpeakingDrill {...props} />,
  WordBank: ({ words }) => (
    <div className="kgiu-word-bank flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] px-4 py-3 text-base font-medium">
      {words.map((word) => (
        <span key={word} className="text-[var(--eb-ink)]">
          {renderInlineEmphasis(word)}
        </span>
      ))}
    </div>
  ),
  LabeledDiagramOverlay: ({ src, alt, appearance, assetId, children }) => (
    <div data-appearance={appearance} className="relative overflow-hidden rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)]">
      {src ? (
        <img src={src} alt={stripInlineEmphasis(alt)} data-media-slot={assetId} className="block h-auto w-full object-contain" />
      ) : (
        <KgiuImagePlaceholder alt={alt} aspect="16 / 9" assetId={assetId} />
      )}
      {children}
    </div>
  ),
}

export const kgiuSeriesKit: EbookTemplateKit = defineEbookKit({
  coreKit: kgiuSeriesCoreKit,
  optionalCapabilities: kgiuSeriesOptionalCapabilities,
  strategies: {
    ...defaultStrategies,
    pageLayout: kgiuPageLayout,
    question: createKgiuQuestionStrategy(),
    audioTrigger: kgiuDiscAudioStrategy,
  },
})
