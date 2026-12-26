import { BookTableGroupLabel, sizeOfTexts, tableColumns } from '../../primitives/index.ts'
import { cueTableCellText, cueTableRowHasCellTranslations, tableRowGroupSpans, tableRowSubGroupSpans, translationKey } from '../../schema/index.ts'
import { AudioTrigger } from '../audio-trigger.tsx'
import { renderCueTableCell } from '../cue-table-cell.tsx'
import { bilingualText, resolveTranslation } from '../translation-text.ts'
import { type ContentView, captionText } from './shared.tsx'

export const renderCueTable: ContentView<'cue-table'> = (ctx, block) => {
  const { capabilities, strategies, host, showTr, tr } = ctx
  const firstSpans = block.payload.rows.some((row) => row.group !== undefined)
    ? tableRowGroupSpans(block.payload.rows)
    : undefined
  const secondSpans = block.payload.rows.some((row) => row.subGroup !== undefined)
    ? tableRowSubGroupSpans(block.payload.rows)
    : undefined
  const badgeParts = block.payload.badge
    ? bilingualText(host, block.payload.badge, translationKey.badge(block.blockId))
    : undefined
  const resolvedBadge = badgeParts
    ? badgeParts.source && badgeParts.translated
      ? `${badgeParts.source} · ${badgeParts.translated}`
      : (badgeParts.source ?? badgeParts.translated)
    : undefined
  const footnoteParts = block.payload.footnote
    ? bilingualText(host, block.payload.footnote, translationKey.footnote(block.blockId))
    : undefined
  const resolvedFootnote = footnoteParts
    ? footnoteParts.source && footnoteParts.translated
      ? `${footnoteParts.source} · ${footnoteParts.translated}`
      : (footnoteParts.source ?? footnoteParts.translated)
    : undefined
  const resolvedColumnGroups = block.payload.columnGroups?.map((group, idx) => ({
    label: group.label,
    explanationLang: host.explanationLanguages?.get(translationKey.columnGroup(block.blockId, idx)),
    span: group.span,
    translated: group.label.length > 0 ? tr(translationKey.columnGroup(block.blockId, idx), group.label) : undefined,
  }))
  const resolvedHeaderCells = block.payload.headerCells?.map((cell) => ({
    content: renderCueTableCell(host, block.blockId, cell, { joinLeadingDash: true }),
    colSpan: typeof cell === 'string' ? undefined : cell.colSpan,
    tone: typeof cell === 'string' ? undefined : cell.tone,
  }))
  const cellMeta = block.payload.rows.map((row) =>
    row.cells.map((cell) =>
      typeof cell === 'string'
        ? {}
        : { rowSpan: cell.rowSpan, colSpan: cell.colSpan, tone: cell.tone },
    ),
  )
  const cellEmpty = block.payload.rows.map((row) =>
    row.cells.map((cell) => {
      if (typeof cell === 'string') return cell.trim().length === 0
      const hasText = cell.text.trim().length > 0
      const hasAsset = Boolean(cell.assetId)
      const hasLines = Boolean(cell.lines && cell.lines.length > 0)
      const hasCellTr =
        cell.cellId !== undefined &&
        Boolean(host.translations[translationKey.cell(block.blockId, cell.cellId)]?.trim())
      return !hasText && !hasAsset && !hasLines && !hasCellTr
    }),
  )
  return (
    <capabilities.CueTable
      caption={captionText(host, block.blockId, block.payload.caption)}
      badge={resolvedBadge}
      footnote={resolvedFootnote}
      footnoteParts={footnoteParts}
      audioCue={block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : undefined}
      layout={block.payload.layout}
      appearance={block.appearance}
      headers={block.payload.headers}
      headerCells={resolvedHeaderCells}
      headerColumns={block.payload.headerColumns}
      cellEmpty={cellEmpty}
      cellText={block.payload.rows.map((row) => row.cells.map((cell) => cueTableCellText(cell)))}
      rows={block.payload.rows.map((row) =>
        row.cells.map((cell, cellIdx) => {
          const rendered = renderCueTableCell(host, block.blockId, cell, { floor: strategies.wideTables === undefined ? 'readable' : undefined })
          if (cellIdx !== 0 || row.group === undefined) return rendered
          return (
            <BookTableGroupLabel
              key={`group-${row.lineId}`}
              translated={showTr ? resolveTranslation(host, translationKey.rowGroup(block.blockId, row.group)) : undefined}
              translationLang={host.translationLang}
            >
              {rendered}
            </BookTableGroupLabel>
          )
        }),
      )}
      rowNotes={block.payload.rows.map((row) => (cueTableRowHasCellTranslations(row) ? undefined : tr(translationKey.line(row.lineId))))}
      columns={tableColumns(
        block.payload.headers,
        (colIdx) => sizeOfTexts(block.payload.rows.map((row) => cueTableCellText(row.cells[colIdx] ?? ''))),
        block.payload.columnGroups,
      )}
      columnGroups={resolvedColumnGroups}
      firstCellSpans={firstSpans}
      secondCellSpans={secondSpans}
      cellMeta={cellMeta}
      headerHidden={block.payload.headerHidden}
      rowHeader={block.payload.rowHeader}
      translationLang={host.translationLang}
    />
  )
}

export const renderHangeulStrokeTable: ContentView<'hangeul-stroke-table'> = (ctx, block) => {
  const { capabilities, host, mode } = ctx
  return (
    <div data-hangeul-table={block.blockId}>
      <capabilities.HangeulStrokeTable
        caption={captionText(host, block.blockId, block.payload.caption)}
        rows={block.payload.rows.map((row) => ({
          glyph: row.glyph,
          name: row.name,
          romanization: row.romanization,
          strokes: row.strokes,
          practiceCount: mode === 'crafted' ? row.practiceCount : 0,
          audio: row.audioCue ? <AudioTrigger cue={row.audioCue} compactIconOnly /> : undefined,
        }))}
      />
    </div>
  )
}
