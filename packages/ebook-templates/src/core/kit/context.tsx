import { createContext, useContext, useMemo, type ReactNode } from 'react'

import { DEFAULT_EBOOK_I18N, type EbookRuntimeHost } from '../host/runtime-host.ts'
import type { EbookAudioCue } from '../schema/index.ts'
import type {
  EbookCustomBlockRenderer,
  EbookIllustrationGalleryItem,
  EbookRenderMode,
  EbookTemplateKit,
  HangeulStrokeRow,
  ResolvedOptionalCapabilities,
} from './contract.ts'
import { DefaultCueTable } from '../primitives/book-cue-table.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../primitives/book-inline-text.tsx'
import { TextPresentationContext } from '../primitives/inline-text-run.tsx'
import { needsScrollingTable } from '../primitives/book-cue-table-parts.tsx'
import { StackingCueTable } from '../primitives/book-stacking-table.tsx'
import { fallbackReadingKit } from './reading/index.tsx'
import type { EbookStrategies } from '../strategies/contracts.ts'

function DefaultHangeulStrokeTable({ caption, rows }: { caption?: string; rows: readonly HangeulStrokeRow[] }) {
  const ctx = useContext(EbookRenderContext)
  const colGlyph = ctx ? ctx.host.t('ebook.hangeul.colGlyph') : DEFAULT_EBOOK_I18N['ebook.hangeul.colGlyph']
  const colSound = ctx ? ctx.host.t('ebook.hangeul.colSound') : DEFAULT_EBOOK_I18N['ebook.hangeul.colSound']
  const colStrokes = ctx ? ctx.host.t('ebook.hangeul.colStrokes') : DEFAULT_EBOOK_I18N['ebook.hangeul.colStrokes']
  return (
    <div tabIndex={0} role="region" aria-label={stripInlineEmphasis(caption) ?? colStrokes} className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full border-collapse text-left text-sm">
        {caption ? <caption className="border-b border-border bg-muted/40 px-3 py-2 text-left font-semibold text-foreground">{renderInlineEmphasis(caption)}</caption> : null}
        <thead>
          <tr className="border-b border-border bg-muted/50">
            <th className="whitespace-nowrap px-3 py-2 font-semibold text-foreground">{colGlyph}</th>
            <th className="whitespace-nowrap px-3 py-2 font-semibold text-foreground">{colSound}</th>
            <th className="whitespace-nowrap px-3 py-2 font-semibold text-foreground">{colStrokes}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIdx) => (
            <tr key={`${row.glyph}-${rowIdx}`} className="border-b border-border last:border-b-0">
              <td className="px-3 py-2 text-xl font-bold text-foreground">{row.glyph}</td>
              <td className="px-3 py-2 text-foreground">
                <div className="flex flex-col gap-1">
                  <span>{renderInlineEmphasis([row.name, row.romanization].filter(Boolean).join(' · '))}</span>
                  {row.audio ? <span>{row.audio}</span> : null}
                </div>
              </td>
              <td className="px-3 py-2">
                <div className="flex flex-wrap gap-2">
                  {(row.strokes ?? []).map((stroke, strokeIdx) => (
                    <span key={strokeIdx} className="rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground">
                      {stroke}
                    </span>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DefaultIllustrationGallery({
  items,
  columns,
  appearance,
}: {
  items: readonly EbookIllustrationGalleryItem[]
  columns?: 2 | 3
  appearance?: string
}) {
  const ctx = useContext(EbookRenderContext)
  const IllustrationFrame = ctx?.kit.coreKit.IllustrationFrame ?? fallbackReadingKit.coreKit.IllustrationFrame
  const gridCols = columns === 3 ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
  return (
    <div data-appearance={appearance} className={`grid gap-4 ${gridCols}`}>
      {items.map((item) => (
        <div key={item.itemId} className="grid">
          <IllustrationFrame src={item.src} alt={item.alt} caption={item.caption} />
        </div>
      ))}
    </div>
  )
}

export const defaultOptionalCapabilities: ResolvedOptionalCapabilities = {
  WritingGridCell: ({ glyph, guide, trace }) => (
    <div
      data-trace={trace ? 'true' : undefined}
      className="relative flex size-16 items-center justify-center rounded-md border border-border bg-background text-2xl font-medium text-foreground"
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border/60" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-border/60" />
      <span
        aria-hidden={trace ? 'true' : undefined}
        className={trace ? 'relative z-10 select-none text-muted-foreground opacity-30' : 'relative z-10'}
      >
        {glyph ?? ''}
      </span>
      {guide ? <span className="absolute right-1 bottom-0.5 text-sm text-muted-foreground">{renderInlineEmphasis(guide)}</span> : null}
    </div>
  ),
  HangeulStrokeTable: ({ caption, rows }) => <DefaultHangeulStrokeTable caption={caption} rows={rows} />,
  WordBank: ({ words }) => (
    <div className="flex flex-wrap gap-2 rounded-xl border border-dashed border-border bg-muted/30 p-3">
      {words.map((word) => (
        <span key={word} className="rounded-md border border-border bg-background px-2.5 py-1 text-sm font-medium text-foreground">
          {renderInlineEmphasis(word)}
        </span>
      ))}
    </div>
  ),
  CueTable: (props) => {
    const ctx = useContext(EbookRenderContext)
    const fallbackLabel = ctx ? ctx.host.t('ebook.table.label') : DEFAULT_EBOOK_I18N['ebook.table.label']
    return ctx?.strategies.wideTables !== undefined || needsScrollingTable(props) ? (
      <DefaultCueTable {...props} fallbackLabel={fallbackLabel} />
    ) : (
      <StackingCueTable {...props} fallbackLabel={fallbackLabel} />
    )
  },
  MatchConnector: ({ children }) => <div className="flex flex-col gap-3">{children}</div>,
  IllustrationGallery: ({ items, columns, appearance }) => (
    <DefaultIllustrationGallery items={items} columns={columns} appearance={appearance} />
  ),
  LabeledDiagramOverlay: ({ src, alt, appearance, children }) => (
    <div data-appearance={appearance} className="relative overflow-hidden rounded-xl border border-border bg-muted/20">
      {src ? (
        <img src={src} alt={stripInlineEmphasis(alt)} className="block h-auto w-full object-contain" />
      ) : (
        <div role="img" aria-label={stripInlineEmphasis(alt)} className="flex min-h-48 items-center justify-center p-6 text-center text-pretty text-sm text-muted-foreground">
          {renderInlineEmphasis(alt)}
        </div>
      )}
      {children}
    </div>
  ),
}

export interface EbookChapterMeta {
  badge?: string
  title?: string
  /** Language of `title` when it explains the lesson. */
  titleLang?: string
}

export interface EbookRenderContextValue {
  kit: EbookTemplateKit
  capabilities: ResolvedOptionalCapabilities
  strategies: EbookStrategies
  host: EbookRuntimeHost
  mode: EbookRenderMode
  templateKey?: string
  chapterMeta?: EbookChapterMeta
  customBlockRenderers: Readonly<Record<string, EbookCustomBlockRenderer>>
  availableMediaAssetIds?: ReadonlySet<string>
  availableTrackKeys?: ReadonlySet<string>
  replayCues?: ReadonlyMap<string, EbookAudioCue>
}

const EbookRenderContext = createContext<EbookRenderContextValue | null>(null)

export function EbookRenderProvider({
  kit,
  host,
  mode,
  templateKey,
  chapterMeta,
  customBlockRenderers,
  availableMediaAssetIds,
  availableTrackKeys,
  replayCues,
  children,
}: {
  kit?: EbookTemplateKit
  host: EbookRuntimeHost
  mode: EbookRenderMode
  templateKey?: string
  chapterMeta?: EbookChapterMeta
  customBlockRenderers?: Readonly<Record<string, EbookCustomBlockRenderer>>
  availableMediaAssetIds?: ReadonlySet<string>
  availableTrackKeys?: ReadonlySet<string>
  replayCues?: ReadonlyMap<string, EbookAudioCue>
  children: ReactNode
}) {
  const effectiveKit = kit ?? fallbackReadingKit
  const translationPolicy = effectiveKit.strategies.translations
  const value = useMemo<EbookRenderContextValue>(() => {
    const capabilities: ResolvedOptionalCapabilities = {
      ...defaultOptionalCapabilities,
      ...(effectiveKit.optionalCapabilities ?? {}),
    }
    return {
      kit: effectiveKit,
      capabilities,
      strategies: effectiveKit.strategies,
      host: translationPolicy === undefined ? host : { ...host, translationPolicy },
      mode,
      templateKey,
      chapterMeta,
      customBlockRenderers: customBlockRenderers ?? {},
      availableMediaAssetIds,
      availableTrackKeys,
      replayCues,
    }
  }, [
    availableMediaAssetIds,
    availableTrackKeys,
    chapterMeta,
    customBlockRenderers,
    effectiveKit,
    host,
    mode,
    replayCues,
    templateKey,
    translationPolicy,
  ])
  return (
    <EbookRenderContext.Provider value={value}>
      <TextPresentationContext.Provider value={effectiveKit.strategies.text}>{children}</TextPresentationContext.Provider>
    </EbookRenderContext.Provider>
  )
}

export function EbookHostOverrideProvider({
  host,
  children,
}: {
  host: EbookRuntimeHost
  children: ReactNode
}): ReactNode {
  const parent = useEbookRenderContext()
  return <EbookRenderContext.Provider value={{ ...parent, host }}>{children}</EbookRenderContext.Provider>
}

export function useEbookRenderContext(): EbookRenderContextValue {
  const ctx = useContext(EbookRenderContext)
  if (!ctx) throw new Error('useEbookRenderContext must be used inside EbookRenderProvider')
  return ctx
}

export function useKit(): EbookTemplateKit & { capabilities: ResolvedOptionalCapabilities; strategies: EbookStrategies } {
  const ctx = useEbookRenderContext()
  return { ...ctx.kit, capabilities: ctx.capabilities, strategies: ctx.strategies }
}

export function useHost(): EbookRuntimeHost {
  return useEbookRenderContext().host
}

export function useRenderMode(): EbookRenderMode {
  return useEbookRenderContext().mode
}
