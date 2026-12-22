import { createContext, useContext, type ReactNode } from 'react'

import { DEFAULT_EBOOK_I18N, type EbookRuntimeHost } from '../host/runtime-host.ts'
import type { EbookAudioCue } from '../schema/index.ts'
import type {
  EbookCustomBlockRenderer,
  EbookIllustrationGalleryItem,
  EbookOptionalCapabilities,
  EbookRenderMode,
  EbookTemplateKit,
  HangeulStrokeRow,
} from './contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../primitives/book-inline-text.tsx'
import { BookTableColumnGroupRow, type BookTableColumnGroup } from '../primitives/book-table-groups.tsx'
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

function DefaultCueTable({
  caption,
  badge,
  footnote,
  audioCue,
  appearance,
  headers,
  rows,
  columnGroups,
  firstCellSpans,
  secondCellSpans,
  headerHidden = false,
}: {
  caption?: string
  badge?: string
  footnote?: string
  audioCue?: ReactNode
  appearance?: string
  headers: readonly string[]
  rows: readonly (readonly ReactNode[])[]
  columnGroups?: readonly BookTableColumnGroup[]
  firstCellSpans?: readonly number[]
  secondCellSpans?: readonly number[]
  headerHidden?: boolean
}) {
  const ctx = useContext(EbookRenderContext)
  const label = caption ?? (ctx ? ctx.host.t('ebook.table.label') : DEFAULT_EBOOK_I18N['ebook.table.label'])
  return (
    <div tabIndex={0} role="region" aria-label={stripInlineEmphasis(label)} data-appearance={appearance} className="flex flex-col gap-1.5 overflow-x-auto">
      {audioCue && !caption && !badge ? <div className="flex justify-end">{audioCue}</div> : null}
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-left text-sm">
          {caption || badge ? (
            <caption className="border-b border-border bg-muted/40 px-3 py-2 text-left font-semibold text-foreground">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {caption ? <span>{renderInlineEmphasis(caption)}</span> : null}
                <div className="flex flex-wrap items-center gap-2">
                  {badge ? <span className="text-xs font-medium text-muted-foreground">{renderInlineEmphasis(badge)}</span> : null}
                  {audioCue}
                </div>
              </div>
            </caption>
          ) : null}
          <thead>
            <BookTableColumnGroupRow groups={columnGroups} rowClassName="border-b border-border bg-muted/50" cellClassName="whitespace-nowrap px-3 py-2 font-semibold text-foreground" />
            <tr className={headerHidden ? 'sr-only' : 'border-b border-border bg-muted/50'}>
              {headers.map((header, idx) => (
                <th key={`${header}-${String(idx)}`} className="whitespace-nowrap px-3 py-2 font-semibold text-foreground">
                  {renderInlineEmphasis(header)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, rowIdx) => {
              const span0 = firstCellSpans?.[rowIdx] ?? 1
              const span1 = secondCellSpans?.[rowIdx] ?? 1
              return (
                <tr key={rowIdx} className="border-b border-border last:border-b-0">
                  {cells.map((cell, cellIdx) => {
                    if (cellIdx === 0 && span0 === 0) return null
                    if (cellIdx === 1 && span1 === 0) return null
                    const rowSpan =
                      cellIdx === 0 && span0 > 1
                        ? span0
                        : cellIdx === 1 && span1 > 1
                          ? span1
                          : undefined
                    return (
                      <td key={cellIdx} rowSpan={rowSpan} className="px-3 py-2 text-foreground">
                        {cell}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {footnote ? <p className="text-xs text-muted-foreground">{renderInlineEmphasis(footnote)}</p> : null}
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
  const gridCols =
    appearance === 'grid-4'
      ? 'grid-cols-2 sm:grid-cols-4'
      : appearance === 'grid-5' || appearance === 'grid-6'
        ? 'grid-cols-2 sm:grid-cols-3'
        : columns === 3
          ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2'
  return (
    <div data-appearance={appearance} className={`grid gap-4 ${gridCols}`}>
      {items.map((item) => (
        <div key={item.itemId}>
          <IllustrationFrame src={item.src} alt={item.alt} caption={item.caption} />
        </div>
      ))}
    </div>
  )
}

export const defaultOptionalCapabilities: Required<EbookOptionalCapabilities> = {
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
  CueTable: ({ caption, badge, footnote, audioCue, appearance, headers, rows, columnGroups, firstCellSpans, secondCellSpans, headerHidden }) => (
    <DefaultCueTable
      caption={caption}
      badge={badge}
      footnote={footnote}
      audioCue={audioCue}
      appearance={appearance}
      headers={headers}
      rows={rows}
      columnGroups={columnGroups}
      firstCellSpans={firstCellSpans}
      secondCellSpans={secondCellSpans}
      headerHidden={headerHidden}
    />
  ),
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

export interface EbookRenderContextValue {
  kit: EbookTemplateKit
  capabilities: Required<EbookOptionalCapabilities>
  strategies: EbookStrategies
  host: EbookRuntimeHost
  mode: EbookRenderMode
  templateKey?: string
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
  customBlockRenderers?: Readonly<Record<string, EbookCustomBlockRenderer>>
  availableMediaAssetIds?: ReadonlySet<string>
  availableTrackKeys?: ReadonlySet<string>
  replayCues?: ReadonlyMap<string, EbookAudioCue>
  children: ReactNode
}) {
  const effectiveKit = kit ?? fallbackReadingKit
  const capabilities: Required<EbookOptionalCapabilities> = {
    ...defaultOptionalCapabilities,
    ...(effectiveKit.optionalCapabilities ?? {}),
  }
  const strategies: EbookStrategies = effectiveKit.strategies
  return (
    <EbookRenderContext.Provider
      value={{
        kit: effectiveKit,
        capabilities,
        strategies,
        host,
        mode,
        templateKey,
        customBlockRenderers: customBlockRenderers ?? {},
        availableMediaAssetIds,
        availableTrackKeys,
        replayCues,
      }}
    >
      {children}
    </EbookRenderContext.Provider>
  )
}

export function useEbookRenderContext(): EbookRenderContextValue {
  const ctx = useContext(EbookRenderContext)
  if (!ctx) throw new Error('useEbookRenderContext must be used inside EbookRenderProvider')
  return ctx
}

export function useKit(): EbookTemplateKit & { capabilities: Required<EbookOptionalCapabilities>; strategies: EbookStrategies } {
  const ctx = useEbookRenderContext()
  return { ...ctx.kit, capabilities: ctx.capabilities, strategies: ctx.strategies }
}

export function useHost(): EbookRuntimeHost {
  return useEbookRenderContext().host
}

export function useRenderMode(): EbookRenderMode {
  return useEbookRenderContext().mode
}
