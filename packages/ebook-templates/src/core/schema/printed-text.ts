import type { EbookBlock, EbookCueTableCell } from './blocks.ts'
import { assertNever } from './blocks.ts'
import { translationKey } from './ids.ts'

/** Gets a printed text and its translation key; answers with the text to draw, or `undefined` to keep it. */
export type PrintedTextVisitor = (key: string, text: string | undefined) => string | undefined

type TextField<T> = { [K in keyof T]-?: string extends T[K] ? K : never }[keyof T]

function withText<T extends object>(owner: T, field: TextField<T>, key: string, visit: PrintedTextVisitor): T {
  const text = owner[field] as string | undefined
  const next = visit(key, text)
  return next === undefined || next === text ? owner : { ...owner, [field]: next }
}

/** Like `withText`, for a field whose key exists only when the book prints the text. */
function withPrintedText<T extends object>(owner: T, field: TextField<T>, key: string, visit: PrintedTextVisitor): T {
  return owner[field] === undefined ? owner : withText(owner, field, key, visit)
}

/** Keeps the array when no entry changed, so an untouched block and page keep their identity. */
function mapSame<T>(list: readonly T[], map: (entry: T, idx: number) => T): T[] {
  let changed = false
  const next = list.map((entry, idx) => {
    const mapped = map(entry, idx)
    if (mapped !== entry) changed = true
    return mapped
  })
  return changed ? next : (list as T[])
}

function withList<T extends object, K extends keyof T, E>(owner: T, field: K, list: readonly E[] | undefined, map: (entry: E, idx: number) => E): T {
  if (list === undefined) return owner
  const next = mapSame(list, map)
  return next === list ? owner : { ...owner, [field]: next }
}

function withPayload<B extends EbookBlock>(block: B, payload: B['payload']): B {
  return payload === block.payload ? block : { ...block, payload }
}

const withLine =
  (visit: PrintedTextVisitor) =>
  <L extends { lineId: string; text: string }>(line: L): L =>
    withText(line as { lineId: string; text: string }, 'text', translationKey.line(line.lineId), visit) as L

function withCell(blockId: string, visit: PrintedTextVisitor) {
  return (cell: EbookCueTableCell): EbookCueTableCell => {
    if (typeof cell === 'string') return cell
    const texted = cell.cellId === undefined ? cell : withText(cell, 'text', translationKey.cell(blockId, cell.cellId), visit)
    return withList(texted, 'lines', texted.lines, withLine(visit))
  }
}

interface PromptedPayload {
  prompt?: string
  items?: ReadonlyArray<{ itemId: string; prompt?: string }>
  groups?: ReadonlyArray<{ groupId?: string; prompt?: string; items?: ReadonlyArray<{ itemId: string; prompt?: string }> }>
}

/** The prompts of the groups and items of a block or of a set part, whose payload prints no prompt of its own. The groups of a match block hold no text. */
function withItemPrompts<P extends PromptedPayload>(blockId: string, payload: P, visit: PrintedTextVisitor): P {
  const itemPrompt = <I extends { itemId: string; prompt?: string }>(item: I): I =>
    withText(item as { itemId: string; prompt?: string }, 'prompt', translationKey.itemPrompt(blockId, item.itemId), visit) as I
  const itemed = withList(payload as PromptedPayload, 'items', payload.items, itemPrompt)
  return withList(itemed, 'groups', itemed.groups, (group) => {
    if (group.items === undefined || group.groupId === undefined) return group
    const own = withPrintedText(group, 'prompt', translationKey.groupPrompt(blockId, group.groupId), visit)
    return withList(own, 'items', own.items, itemPrompt)
  }) as P
}

/** The prompts of a block, of its groups and of its items. */
function withPrompts<P extends PromptedPayload>(blockId: string, payload: P, visit: PrintedTextVisitor): P {
  return withItemPrompts(blockId, withText(payload as PromptedPayload, 'prompt', translationKey.prompt(blockId), visit), visit) as P
}

function withChoiceLines<P extends object>(payload: P, visit: PrintedTextVisitor): P {
  type Item = { lines?: ReadonlyArray<{ lineId: string; text: string }> }
  const lined = <I extends Item>(item: I): I => withList(item, 'lines', item.lines, withLine(visit))
  const source = payload as { items?: readonly Item[]; groups?: ReadonlyArray<{ items: readonly Item[] }> }
  const itemed = withList(source, 'items', source.items, lined)
  return withList(itemed, 'groups', itemed.groups, (group) => withList(group, 'items', group.items, lined)) as P
}

/**
 * The one place that knows which printed text a translation key stands for. Visits every such text of a block and
 * answers with a block that holds the new texts, or with the block itself when nothing changed.
 *
 * Not visited, because no single printed text can be replaced: meanings (`vocab`), the text a reader has to translate
 * (`translationSource`), names that are also ids (`rowGroup`), notes that exist only as a translation (`line` of a table row),
 * and sentences of a fill exercise (`item` and `line` there), which hold the blanks. Answers and options have no key.
 */
export function mapPrintedTexts(block: EbookBlock, visit: PrintedTextVisitor): EbookBlock {
  const { blockId } = block
  const titleKey = translationKey.block(blockId)
  const line = withLine(visit)
  switch (block.kind) {
    case 'divider':
      return block
    case 'section-heading': {
      const titled = withText(block.payload, 'title', titleKey, visit)
      return withPayload(block, withPrintedText(titled, 'badge', translationKey.badge(blockId), visit))
    }
    case 'page-note': {
      const titled = withText(block.payload, 'title', titleKey, visit)
      return withPayload(block, withText(titled, 'body', translationKey.note(blockId), visit))
    }
    case 'vocab-grid':
      return withPayload(block, withText(block.payload, 'title', titleKey, visit))
    case 'vocab-strip':
      return withPayload(block, withText(block.payload, 'title', titleKey, visit))
    case 'glossary-box':
      return withPayload(block, withText(block.payload, 'title', titleKey, visit))
    case 'dialogue': {
      const titled = withText(block.payload, 'title', titleKey, visit)
      return withPayload(block, withList(titled, 'lines', titled.lines, line))
    }
    case 'reading-passage': {
      const titled = withText(block.payload, 'title', titleKey, visit)
      return withPayload(block, withList(titled, 'paragraphs', titled.paragraphs, line))
    }
    case 'grammar-box': {
      const titled = withText(block.payload, 'title', titleKey, visit)
      const explained = withText(titled, 'explanation', translationKey.explain(blockId), visit)
      return withPayload(block, withList(explained, 'examples', explained.examples, line))
    }
    case 'example-box': {
      const labelled = withPrintedText(block.payload, 'label', translationKey.label(blockId), visit)
      return withPayload(block, withList(labelled, 'lines', labelled.lines, line))
    }
    case 'cue-table': {
      const cell = withCell(blockId, visit)
      let payload = withText(block.payload, 'caption', translationKey.caption(blockId), visit)
      payload = withPrintedText(payload, 'badge', translationKey.badge(blockId), visit)
      payload = withPrintedText(payload, 'footnote', translationKey.footnote(blockId), visit)
      payload = withList(payload, 'columnGroups', payload.columnGroups, (group, idx) =>
        group.label.length === 0 ? group : withText(group, 'label', translationKey.columnGroup(blockId, idx), visit),
      )
      payload = withList(payload, 'headerCells', payload.headerCells, cell)
      return withPayload(block, withList(payload, 'rows', payload.rows, (row) => withList(row, 'cells', row.cells, cell)))
    }
    case 'hangeul-stroke-table':
      return withPayload(block, withText(block.payload, 'caption', translationKey.caption(blockId), visit))
    case 'illustration': {
      const captioned = withText(block.payload, 'caption', translationKey.caption(blockId), visit)
      return withPayload(block, withText(captioned, 'alt', translationKey.alt(blockId), visit))
    }
    case 'illustration-gallery':
      return withPayload(
        block,
        withList(block.payload, 'items', block.payload.items, (item) => withText(item, 'caption', translationKey.item(item.itemId), visit)),
      )
    case 'labeled-diagram': {
      const captioned = withText(block.payload, 'caption', translationKey.caption(blockId), visit)
      const described = withText(captioned, 'alt', translationKey.alt(blockId), visit)
      return withPayload(
        block,
        withList(described, 'hotspots', described.hotspots, (spot) => withText(spot, 'label', translationKey.item(spot.itemId), visit)),
      )
    }
    case 'exercise-choice':
      return withPayload(block, withChoiceLines(withPrompts(blockId, block.payload, visit), visit))
    case 'exercise-fill':
      return withPayload(block, withPrompts(blockId, block.payload, visit))
    case 'exercise-order':
      return withPayload(block, withPrompts(blockId, block.payload, visit))
    case 'exercise-write':
      return withPayload(block, withPrompts(blockId, block.payload, visit))
    case 'exercise-match':
      return withPayload(block, withText(block.payload, 'prompt', translationKey.prompt(blockId), visit))
    case 'exercise-table':
      return withPayload(block, withText(block.payload, 'prompt', translationKey.prompt(blockId), visit))
    case 'exercise-set': {
      const prompted = withText(block.payload, 'prompt', translationKey.prompt(blockId), visit)
      const described = withPrintedText(prompted, 'alt', translationKey.alt(blockId), visit)
      return withPayload(
        block,
        withList(described, 'parts', described.parts, (part) => {
          const own = withPrintedText(part, 'prompt', translationKey.partPrompt(blockId, part.partId), visit)
          if (own.kind === 'exercise-match' || own.kind === 'exercise-table') return own
          const itemed = withItemPrompts(blockId, own.payload as PromptedPayload, visit)
          const payload = own.kind === 'exercise-choice' ? withChoiceLines(itemed, visit) : itemed
          return payload === own.payload ? own : ({ ...own, payload } as typeof own)
        }),
      )
    }
    case 'speaking-drill': {
      const prompted = withText(block.payload, 'prompt', translationKey.prompt(blockId), visit)
      return withPayload(block, withList(prompted, 'modelLines', prompted.modelLines, line))
    }
    case 'artifact-card': {
      const titled = withText(block.payload, 'title', titleKey, visit)
      return withPayload(block, withList(titled, 'lines', titled.lines, line))
    }
    case 'chart': {
      let payload = withText(block.payload, 'title', titleKey, visit)
      payload = withPrintedText(payload, 'sourceNote', translationKey.caption(blockId), visit)
      payload = withPrintedText(payload, 'captionBadge', translationKey.chartCaptionBadge(blockId), visit)
      payload = withList(payload, 'categories', payload.categories, (category) =>
        withText(category, 'label', translationKey.chartCategory(blockId, category.categoryId), visit),
      )
      return withPayload(
        block,
        withList(payload, 'series', payload.series, (series) => withText(series, 'label', translationKey.chartSeries(blockId, series.seriesId), visit)),
      )
    }
    case 'custom': {
      let data = block.payload.data
      for (const [field, value] of Object.entries(data)) {
        if (typeof value !== 'string') continue
        const next = visit(translationKey.customField(blockId, field), value)
        if (next !== undefined && next !== value) data = { ...data, [field]: next }
      }
      return data === block.payload.data ? block : withPayload(block, { ...block.payload, data })
    }
    default:
      return assertNever(block, 'block kind in mapPrintedTexts')
  }
}

/** Every key whose printed text can be marked as an explanation, with that text. */
export function extractPrintedTexts(doc: { pages: ReadonlyArray<{ blocks: readonly EbookBlock[] }> }): Map<string, string | undefined> {
  const texts = new Map<string, string | undefined>()
  for (const page of doc.pages) {
    for (const block of page.blocks) {
      mapPrintedTexts(block, (key, text) => {
        texts.set(key, text)
        return undefined
      })
    }
  }
  return texts
}
