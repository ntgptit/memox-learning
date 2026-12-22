import { z } from 'zod'

import {
  exerciseBlockItems,
  exerciseFillItemSegments,
  exerciseSetPartBlocks,
  tableRowGroupSpans,
  tableRowSubGroupSpans,
  type EbookBlock,
} from './blocks.ts'
import { scopedIdSchema } from './ids.ts'
import { extractInlineAnchorIds, textHasEvidenceMarkup } from './inline-text.ts'

export { extractInlineAnchorIds, textHasEvidenceMarkup }

export const STUDY_GUIDE_MODES = ['worked-example', 'after-check'] as const
export type EbookStudyGuideMode = (typeof STUDY_GUIDE_MODES)[number]
export const studyGuideModeSchema = z.enum(STUDY_GUIDE_MODES)

export const EVIDENCE_LINK_SIDES = ['left', 'right', 'top'] as const
export type EbookEvidenceLinkSide = (typeof EVIDENCE_LINK_SIDES)[number]

export const EVIDENCE_VERDICTS = ['correct', 'incorrect', 'neutral'] as const
export type EbookEvidenceVerdict = (typeof EVIDENCE_VERDICTS)[number]

export const EVIDENCE_LINK_TONES = ['reading', 'writing'] as const
export type EbookEvidenceLinkTone = (typeof EVIDENCE_LINK_TONES)[number]

export const EVIDENCE_ANCHOR_MAX = 280
export const MAX_PAGE_EVIDENCE_LINKS = 20

const anchorRefSchema = z.string().trim().min(1).max(EVIDENCE_ANCHOR_MAX)

export const ebookEvidenceLinkSchema = z
  .object({
    linkId: scopedIdSchema,
    fromAnchor: anchorRefSchema,
    toAnchors: z.array(anchorRefSchema).min(1).max(4),
    side: z.enum(EVIDENCE_LINK_SIDES).optional(),
    verdict: z.enum(EVIDENCE_VERDICTS).optional(),
    label: z.string().trim().min(1).max(12).optional(),
    targetSummary: z.string().trim().min(1).max(80).optional(),
    tone: z.enum(EVIDENCE_LINK_TONES).optional(),
  })
  .strict()

export type EbookEvidenceLink = z.infer<typeof ebookEvidenceLinkSchema>

export interface PageEvidenceAnchorReport {
  anchors: Set<string>
  duplicateInlineIds: string[]
  duplicateAnchors: string[]
}

function registerAnchor(ref: string, anchors: Set<string>, duplicateAnchors: Set<string>): void {
  if (anchors.has(ref)) {
    duplicateAnchors.add(ref)
  } else {
    anchors.add(ref)
  }
}

function addInlineAnchorsFromText(
  text: string | undefined,
  anchors: Set<string>,
  duplicateInlineIds: Set<string>,
  duplicateAnchors: Set<string>,
): void {
  for (const id of extractInlineAnchorIds(text)) {
    const ref = `inline:${id}`
    if (anchors.has(ref)) {
      duplicateInlineIds.add(id)
      duplicateAnchors.add(ref)
    } else {
      anchors.add(ref)
    }
  }
}

function collectAnchorsFromBlock(
  block: EbookBlock,
  anchors: Set<string>,
  duplicateInlineIds: Set<string>,
  duplicateAnchors: Set<string>,
): void {
  switch (block.kind) {
    case 'section-heading':
      addInlineAnchorsFromText(block.payload.badge, anchors, duplicateInlineIds, duplicateAnchors)
      addInlineAnchorsFromText(block.payload.title, anchors, duplicateInlineIds, duplicateAnchors)
      addInlineAnchorsFromText(block.payload.subtitle, anchors, duplicateInlineIds, duplicateAnchors)
      return
    case 'page-note':
      addInlineAnchorsFromText(block.payload.title, anchors, duplicateInlineIds, duplicateAnchors)
      addInlineAnchorsFromText(block.payload.body, anchors, duplicateInlineIds, duplicateAnchors)
      return
    case 'dialogue':
      addInlineAnchorsFromText(block.payload.title, anchors, duplicateInlineIds, duplicateAnchors)
      for (const line of block.payload.lines) addInlineAnchorsFromText(line.text, anchors, duplicateInlineIds, duplicateAnchors)
      return
    case 'reading-passage':
      addInlineAnchorsFromText(block.payload.title, anchors, duplicateInlineIds, duplicateAnchors)
      for (const para of block.payload.paragraphs) addInlineAnchorsFromText(para.text, anchors, duplicateInlineIds, duplicateAnchors)
      return
    case 'grammar-box':
      addInlineAnchorsFromText(block.payload.pattern, anchors, duplicateInlineIds, duplicateAnchors)
      addInlineAnchorsFromText(block.payload.explanation, anchors, duplicateInlineIds, duplicateAnchors)
      for (const ex of block.payload.examples) addInlineAnchorsFromText(ex.text, anchors, duplicateInlineIds, duplicateAnchors)
      return
    case 'example-box':
      addInlineAnchorsFromText(block.payload.label, anchors, duplicateInlineIds, duplicateAnchors)
      for (const line of block.payload.lines) addInlineAnchorsFromText(line.text, anchors, duplicateInlineIds, duplicateAnchors)
      return
    case 'cue-table': {
      addInlineAnchorsFromText(block.payload.caption, anchors, duplicateInlineIds, duplicateAnchors)
      addInlineAnchorsFromText(block.payload.badge, anchors, duplicateInlineIds, duplicateAnchors)
      addInlineAnchorsFromText(block.payload.footnote, anchors, duplicateInlineIds, duplicateAnchors)
      for (const cell of block.payload.headerCells ?? []) {
        if (typeof cell === 'string') {
          addInlineAnchorsFromText(cell, anchors, duplicateInlineIds, duplicateAnchors)
        } else {
          addInlineAnchorsFromText(cell.text, anchors, duplicateInlineIds, duplicateAnchors)
          for (const line of cell.lines ?? []) addInlineAnchorsFromText(line.text, anchors, duplicateInlineIds, duplicateAnchors)
        }
      }
      const firstSpans = block.payload.rows.some((row) => row.group !== undefined)
        ? tableRowGroupSpans(block.payload.rows)
        : undefined
      const secondSpans = block.payload.rows.some((row) => row.subGroup !== undefined)
        ? tableRowSubGroupSpans(block.payload.rows)
        : undefined
      block.payload.rows.forEach((row, rowIdx) => {
        row.cells.forEach((cell, cellIdx) => {
          if (cellIdx === 0 && (firstSpans?.[rowIdx] ?? 1) === 0) return
          if (cellIdx === 1 && (secondSpans?.[rowIdx] ?? 1) === 0) return
          if (typeof cell === 'string') {
            addInlineAnchorsFromText(cell, anchors, duplicateInlineIds, duplicateAnchors)
          } else {
            addInlineAnchorsFromText(cell.text, anchors, duplicateInlineIds, duplicateAnchors)
            for (const line of cell.lines ?? []) addInlineAnchorsFromText(line.text, anchors, duplicateInlineIds, duplicateAnchors)
          }
        })
      })
      return
    }
    case 'artifact-card':
      addInlineAnchorsFromText(block.payload.title, anchors, duplicateInlineIds, duplicateAnchors)
      for (const field of block.payload.fields ?? []) {
        addInlineAnchorsFromText(field.label, anchors, duplicateInlineIds, duplicateAnchors)
        addInlineAnchorsFromText(field.value, anchors, duplicateInlineIds, duplicateAnchors)
      }
      for (const line of block.payload.lines ?? []) addInlineAnchorsFromText(line.text, anchors, duplicateInlineIds, duplicateAnchors)
      return
    case 'chart':
      for (const category of block.payload.categories) {
        registerAnchor(`chart:${block.blockId}:${category.categoryId}`, anchors, duplicateAnchors)
      }
      return
    case 'exercise-choice':
      addInlineAnchorsFromText(block.payload.prompt, anchors, duplicateInlineIds, duplicateAnchors)
      for (const item of exerciseBlockItems(block.payload)) {
        addInlineAnchorsFromText(item.prompt, anchors, duplicateInlineIds, duplicateAnchors)
        addInlineAnchorsFromText(item.correction, anchors, duplicateInlineIds, duplicateAnchors)
        for (const line of item.lines ?? []) addInlineAnchorsFromText(line.text, anchors, duplicateInlineIds, duplicateAnchors)
        for (const opt of item.options) {
          registerAnchor(`option:${item.itemId}:${opt.optionId}`, anchors, duplicateAnchors)
          registerAnchor(`option-end:${item.itemId}:${opt.optionId}`, anchors, duplicateAnchors)
          addInlineAnchorsFromText(opt.label, anchors, duplicateInlineIds, duplicateAnchors)
        }
      }
      return
    case 'exercise-write':
      addInlineAnchorsFromText(block.payload.prompt, anchors, duplicateInlineIds, duplicateAnchors)
      for (const item of block.payload.items) {
        addInlineAnchorsFromText(item.prompt, anchors, duplicateInlineIds, duplicateAnchors)
        addInlineAnchorsFromText(item.sampleAnswer, anchors, duplicateInlineIds, duplicateAnchors)
        addInlineAnchorsFromText(item.exampleGridLabel, anchors, duplicateInlineIds, duplicateAnchors)
        addInlineAnchorsFromText(item.exampleGridText, anchors, duplicateInlineIds, duplicateAnchors)
      }
      return
    case 'exercise-fill':
      addInlineAnchorsFromText(block.payload.prompt, anchors, duplicateInlineIds, duplicateAnchors)
      for (const item of exerciseBlockItems(block.payload)) {
        addInlineAnchorsFromText(item.promptBefore, anchors, duplicateInlineIds, duplicateAnchors)
        addInlineAnchorsFromText(item.promptAfter, anchors, duplicateInlineIds, duplicateAnchors)
        for (const seg of exerciseFillItemSegments(item)) {
          if (seg.kind === 'text') addInlineAnchorsFromText(seg.text, anchors, duplicateInlineIds, duplicateAnchors)
        }
      }
      return
    case 'exercise-set':
      addInlineAnchorsFromText(block.payload.prompt, anchors, duplicateInlineIds, duplicateAnchors)
      for (const part of exerciseSetPartBlocks(block)) {
        collectAnchorsFromBlock(part, anchors, duplicateInlineIds, duplicateAnchors)
      }
      return
    case 'custom': {
      if (block.payload.payloadVersion !== 1) return
      const data = block.payload.data
      const addStr = (val: unknown): void => {
        if (typeof val === 'string') addInlineAnchorsFromText(val, anchors, duplicateInlineIds, duplicateAnchors)
      }
      switch (block.payload.customTypeId) {
        case 'topik/topik-2-recipe:q53-infographic': {
          if (Array.isArray(data.meta)) {
            for (const item of data.meta) {
              if (item && typeof item === 'object') {
                addStr((item as Record<string, unknown>).label)
                addStr((item as Record<string, unknown>).value)
              }
            }
          }
          if (Array.isArray(data.panels)) {
            data.panels.forEach((panel, panelIdx) => {
              if (!panel || typeof panel !== 'object') return
              const rec = panel as Record<string, unknown>
              addStr(rec.title)
              if (rec.kind === 'chart' && rec.chart && typeof rec.chart === 'object') {
                const categories = (rec.chart as { categories?: unknown }).categories
                if (Array.isArray(categories)) {
                  for (const cat of categories) {
                    if (cat && typeof cat === 'object' && typeof (cat as { categoryId?: unknown }).categoryId === 'string') {
                      registerAnchor(
                        `chart:${block.blockId}-p${String(panelIdx)}:${(cat as { categoryId: string }).categoryId}`,
                        anchors,
                        duplicateAnchors,
                      )
                    }
                  }
                }
              } else if (rec.kind === 'ranked-table') {
                if (Array.isArray(rec.columns)) {
                  for (const col of rec.columns) addStr(col)
                }
                if (Array.isArray(rec.rows)) {
                  for (const row of rec.rows) {
                    if (!row || typeof row !== 'object') continue
                    const r = row as Record<string, unknown>
                    addStr(r.rank)
                    if (Array.isArray(r.cells)) {
                      for (const cell of r.cells) addStr(cell)
                    }
                  }
                }
              } else if (rec.kind === 'bullets' && Array.isArray(rec.items)) {
                for (const item of rec.items) addStr(item)
              }
            })
          }
          return
        }
        case 'topik/topik-2-recipe:level-opener': {
          addStr(data.levelNumber)
          addStr(data.levelUnit)
          addStr(data.scoreLabel)
          addStr(data.scoreValue)
          if (Array.isArray(data.groups)) {
            for (const group of data.groups) {
              if (!group || typeof group !== 'object') continue
              const rows = (group as { rows?: unknown }).rows
              if (!Array.isArray(rows)) continue
              for (const row of rows) {
                if (!row || typeof row !== 'object') continue
                const nodes = (row as { nodes?: unknown }).nodes
                if (!Array.isArray(nodes)) continue
                for (const node of nodes) {
                  if (!node || typeof node !== 'object') continue
                  addStr((node as Record<string, unknown>).label)
                  addStr((node as Record<string, unknown>).sublabel)
                }
              }
            }
          }
          return
        }
        case 'topik/topik-2-recipe:recipe-pattern': {
          addStr(data.title)
          addStr(data.tip)
          addStr(data.lead)
          addStr(data.formula)
          if (data.summaryPair && typeof data.summaryPair === 'object') {
            const sp = data.summaryPair as Record<string, unknown>
            addStr(sp.leftSpeaker)
            addStr(sp.leftText)
            addStr(sp.rightSpeaker)
            addStr(sp.rightText)
          }
          if (Array.isArray(data.turns)) {
            for (const turn of data.turns) {
              if (!turn || typeof turn !== 'object') continue
              const exprs = (turn as { expressions?: unknown }).expressions
              if (Array.isArray(exprs)) {
                for (const expr of exprs) addStr(expr)
              }
            }
          }
          if (Array.isArray(data.choices)) {
            for (const choice of data.choices) addStr(choice)
          }
          if (Array.isArray(data.steps)) {
            for (const step of data.steps) addStr(step)
          }
          return
        }
        case 'topik/topik-2-recipe:listening-transcript': {
          addStr(data.title)
          if (Array.isArray(data.lines)) {
            for (const line of data.lines) {
              if (line && typeof line === 'object') addStr((line as Record<string, unknown>).text)
            }
          }
          return
        }
        default:
          return
      }
    }
    case 'vocab-grid':
    case 'vocab-strip':
    case 'glossary-box':
    case 'divider':
    case 'illustration':
    case 'illustration-gallery':
    case 'labeled-diagram':
    case 'hangeul-stroke-table':
    case 'exercise-match':
    case 'exercise-order':
    case 'exercise-table':
    case 'speaking-drill':
      return
  }
}

export function collectPageEvidenceAnchorReport(page: { blocks: ReadonlyArray<EbookBlock> }): PageEvidenceAnchorReport {
  const anchors = new Set<string>()
  const duplicateInlineIds = new Set<string>()
  const duplicateAnchors = new Set<string>()
  for (const block of page.blocks) {
    collectAnchorsFromBlock(block, anchors, duplicateInlineIds, duplicateAnchors)
  }
  return { anchors, duplicateInlineIds: [...duplicateInlineIds], duplicateAnchors: [...duplicateAnchors] }
}

export function collectPageEvidenceAnchors(page: { blocks: ReadonlyArray<EbookBlock> }): Set<string> {
  return collectPageEvidenceAnchorReport(page).anchors
}

export function blockHasEvidenceMarkup(block: EbookBlock): boolean {
  switch (block.kind) {
    case 'reading-passage':
      return block.payload.paragraphs.some((para) => textHasEvidenceMarkup(para.text))
    case 'dialogue':
      return block.payload.lines.some((line) => textHasEvidenceMarkup(line.text))
    case 'page-note':
      return textHasEvidenceMarkup(block.payload.body)
    case 'exercise-write':
      return block.payload.items.some((item) => item.displayModelInGrid === true || textHasEvidenceMarkup(item.sampleAnswer))
    case 'exercise-set':
      return exerciseSetPartBlocks(block).some(blockHasEvidenceMarkup)
    default:
      return false
  }
}
