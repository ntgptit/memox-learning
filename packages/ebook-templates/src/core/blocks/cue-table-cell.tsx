import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { BookTableCellText, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import { translationKey, type EbookCueTableCell } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { explanationAttrs, resolveTranslation, translationLangOf } from './translation-text.ts'

/** A remark in brackets without any Hangul explains the example above it. */
const FOREIGN_REMARK_RE = /^\s*\([^가-힣]+\)\s*$/
const LINE_MARKER_RE = /^\s*(?:•|\(\d+\))\s+/
const LONG_EXAMPLE = 12

/** An example sentence is a turn, or a line behind a bullet or a number, that is longer than a word or two. */
function isExampleLine(line: { readonly text: string; readonly speaker?: string }): boolean {
  if (line.speaker === undefined && !LINE_MARKER_RE.test(line.text)) return false
  return stripInlineEmphasis(line.text).replace(LINE_MARKER_RE, '').trim().length >= LONG_EXAMPLE
}

function joinLeadingDash(raw: string): string {
  return raw.replace(/(^|[\s(/*_=])([–—-])(?=\S)/g, '$1$2\u2060')
}

/** `readable` gives a long text the narrowest width it can still be read in. */
export type CueCellFloor = 'readable' | undefined

function withFloor(text: string, floor: CueCellFloor, content: ReactNode): ReactNode {
  return floor === 'readable' ? <BookTableCellText text={text}>{content}</BookTableCellText> : content
}

export function renderCueTableCell(
  host: EbookRuntimeHost,
  blockId: string,
  cell: EbookCueTableCell,
  opts?: { readonly joinLeadingDash?: boolean; readonly floor?: CueCellFloor },
): ReactNode {
  if (typeof cell === 'string') return withFloor(cell, opts?.floor, renderInlineEmphasis(opts?.joinLeadingDash ? joinLeadingDash(cell) : cell))
  const hasText = cell.text.trim().length > 0
  const cellTranslation = cell.cellId
    ? resolveTranslation(host, translationKey.cell(blockId, cell.cellId), hasText ? cell.text : undefined, {
        alwaysShow: !hasText,
      })
    : undefined
  const emptySourceEn =
    !hasText && cell.cellId && host.translationLang !== 'en'
      ? host.sourceTranslations?.['en']?.[translationKey.cell(blockId, cell.cellId)]?.trim()
      : undefined
  const showEmptySourceEn = Boolean(emptySourceEn && emptySourceEn !== cellTranslation)
  const cellAttrs = cell.cellId ? explanationAttrs(host, translationKey.cell(blockId, cell.cellId)) : {}
  const displayText = opts?.joinLeadingDash ? joinLeadingDash(cell.text) : cell.text
  const imgSrc = cell.assetId ? host.resolveMediaUrl(cell.assetId) : null
  const imgAlt = stripInlineEmphasis(cell.alt ?? cell.text)
  const label = hasText ? (
    cell.vocabId ? (
      <button
        type="button"
        className="eb-accent-ink whitespace-pre-line text-left font-semibold underline-offset-4 hover:underline"
        onClick={() =>
          host.onOpenVocab({
            vocabId: cell.vocabId as string,
            term: cell.text,
            meaning: host.translations[translationKey.vocab(cell.vocabId as string)],
            audioCue: cell.audioCue,
          })
        }
      >
        {renderInlineEmphasis(displayText)}
      </button>
    ) : (
      <span {...cellAttrs} className="whitespace-pre-line">{renderInlineEmphasis(displayText)}</span>
    )
  ) : null
  const mainLine =
    label !== null && cell.audioCue ? (
      <span className="inline-flex flex-nowrap items-center gap-3 whitespace-nowrap">
        {label}
        <AudioTrigger cue={cell.audioCue} compactIconOnly />
      </span>
    ) : label !== null ? (
      label
    ) : cell.audioCue ? (
      <AudioTrigger cue={cell.audioCue} compactIconOnly />
    ) : null

  const hasSpeakers = cell.lines?.some((line) => line.speaker !== undefined) ?? false
  const hasExtras = Boolean(cell.assetId || cell.lines?.length || cellTranslation || showEmptySourceEn)
  if (!hasExtras) return cell.audioCue ? mainLine : withFloor(cell.text, opts?.floor, mainLine)

  return (
    <div data-cue-cell-stack="" data-cell-examples={cell.lines?.some(isExampleLine) ? '' : undefined} className="flex flex-col gap-1">
      {cell.assetId ? (
        imgSrc ? (
          <img src={imgSrc} alt={imgAlt} className="max-h-24 w-auto self-start rounded object-contain" />
        ) : (
          <div role="img" aria-label={imgAlt} className="eb-image-placeholder overflow-hidden rounded border border-dashed border-border px-2 py-1 text-xs">
            <span className="line-clamp-3">{renderInlineEmphasis(cell.alt ?? '')}</span>
          </div>
        )
      ) : null}
      {mainLine}
      {cell.lines && cell.lines.length > 0 ? (
        <div
          data-cell-speakers={hasSpeakers ? '' : undefined}
          className={hasSpeakers ? 'grid grid-cols-[auto_minmax(0,1fr)] gap-x-1.5 gap-y-1.5' : 'flex flex-col gap-1.5'}
        >
          {cell.lines.map((line) => {
            const lineImg = line.assetId ? host.resolveMediaUrl(line.assetId) : null
            const lineMeta = line.assetId ? host.resolveMediaMeta?.(line.assetId) : undefined
            const useMetaAlt = host.showTranslation && Boolean(lineMeta?.alt)
            const rawLineAlt = useMetaAlt ? lineMeta!.alt! : (line.alt ?? lineMeta?.alt ?? line.text)
            const lineAlt = stripInlineEmphasis(rawLineAlt)
            const lineAspect =
              lineMeta?.width && lineMeta?.height
                ? { aspectRatio: `${String(lineMeta.width)} / ${String(lineMeta.height)}` }
                : undefined
            const lineTr = resolveTranslation(host, translationKey.line(line.lineId), line.text)
            const bulletMatch = line.text ? /^\s*(•)\s+([\s\S]*)$/.exec(line.text) : null
            const numMatch = !bulletMatch && line.text ? /^\s*(\(\d+\))\s+([\s\S]*)$/.exec(line.text) : null
            const leadMarker = bulletMatch?.[1] ?? numMatch?.[1]
            const bodyText = bulletMatch?.[2] ?? numMatch?.[2] ?? line.text
            const speakerNode = line.speaker ? (
              <span data-cell-line-speaker="" className="eb-cell-line-marker shrink-0 whitespace-nowrap">{renderInlineEmphasis(line.speaker)}</span>
            ) : null
            const lineKind = line.speaker ? 'speech' : bulletMatch ? 'bullet' : numMatch ? 'numbered' : line.text?.startsWith('☞') ? 'pointer' : line.text?.startsWith('→') ? 'arrow' : FOREIGN_REMARK_RE.test(line.text) ? 'remark' : undefined
            const lineClass = speakerNode !== null ? 'col-span-2 grid grid-cols-subgrid gap-y-0.5' : 'col-span-2 flex flex-col gap-0.5'
            const rowClass = speakerNode !== null ? 'col-span-2 grid grid-cols-subgrid items-baseline' : 'grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-1.5'
            return (
              <div key={line.lineId} data-cue-cell-stack="" data-cell-line-kind={lineKind} data-cell-group-start={line.groupStart ? '' : undefined} className={hasSpeakers ? lineClass : 'flex flex-col gap-0.5'}>
                {line.assetId ? (
                  lineImg ? (
                    <img src={lineImg} alt={lineAlt} data-media-slot={line.assetId} className="max-h-24 w-auto self-start rounded object-contain" />
                  ) : (
                    <div
                      role="img"
                      aria-label={lineAlt}
                      lang={useMetaAlt ? host.translationLang : undefined}
                      data-media-slot={line.assetId}
                      style={lineAspect}
                      className="eb-image-placeholder flex items-center justify-center overflow-hidden rounded border border-dashed border-border px-2 py-1 text-xs"
                    >
                      <span data-slot="placeholder-label" className="line-clamp-3">{renderInlineEmphasis(rawLineAlt)}</span>
                    </div>
                  )
                ) : null}
                {speakerNode !== null || leadMarker ? (
                  <div data-cell-line-row={speakerNode !== null ? 'speech' : 'marked'} className={rowClass}>
                    {speakerNode ?? <span className="eb-cell-line-marker shrink-0">{leadMarker}</span>}
                    <div data-cell-line-body="" className="flex min-w-0 flex-col gap-0.5">
                      {bodyText ? <p {...explanationAttrs(host, translationKey.line(line.lineId))} className="whitespace-pre-line text-pretty">{renderInlineEmphasis(line.speaker ? line.text : bodyText)}</p> : null}
                      {lineTr ? (
                        <p lang={host.translationLang} className="eb-muted-ink whitespace-pre-line text-pretty text-xs font-normal">
                          {renderInlineEmphasis(lineTr)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <>
                    {line.text ? <p {...explanationAttrs(host, translationKey.line(line.lineId))} className="whitespace-pre-line text-pretty">{renderInlineEmphasis(line.text)}</p> : null}
                    {lineTr ? (
                      <p lang={host.translationLang} className="eb-muted-ink whitespace-pre-line text-pretty text-xs font-normal">
                        {renderInlineEmphasis(lineTr)}
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            )
          })}
        </div>
      ) : null}
      {showEmptySourceEn && emptySourceEn ? (
        <span data-cell-source-empty="true" lang="en" className="whitespace-pre-line text-pretty text-sm">
          {renderInlineEmphasis(emptySourceEn)}
        </span>
      ) : null}
      {cellTranslation ? (
        <span
          data-cell-source-empty={!hasText ? 'true' : undefined}
          lang={cell.cellId ? translationLangOf(host, translationKey.cell(blockId, cell.cellId)) : host.translationLang}
          className={
            hasText || showEmptySourceEn
              ? 'eb-muted-ink whitespace-pre-line text-pretty text-xs font-normal'
              : 'whitespace-pre-line text-pretty text-sm'
          }
        >
          {renderInlineEmphasis(cellTranslation)}
        </span>
      ) : null}
    </div>
  )
}
