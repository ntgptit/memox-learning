import { z } from 'zod'

import {
  assertNever,
  ebookBlockSchema,
  exerciseBlockGroups,
  exerciseBlockItemPaths,
  exerciseBlockItems,
  exerciseFillItemSegments,
  exerciseSetPartBlocks,
  hasGivenFillTarget,
  hasNonGivenFillTarget,
  isExerciseBlock,
  type EbookBlock,
  type EbookContentBlock,
  type EbookCueTableCell,
} from './blocks.ts'
import {
  MAX_PAGE_EVIDENCE_LINKS,
  collectPageEvidenceAnchorReport,
  ebookEvidenceLinkSchema,
  studyGuideModeSchema,
} from './evidence.ts'
import { explanationSchema, refineExplanation } from './explanation.ts'
import { parseTranslationKey, scopedIdSchema, templateKeySchema, translationKey } from './ids.ts'
import { extractQuestionTranslationKeys, questionFallbackKeys } from './question-keys.ts'

export const PAGE_SIDES = ['left', 'right', 'spread'] as const
export type EbookPageSide = (typeof PAGE_SIDES)[number]

export const CHAPTER_ACCENTS = ['primary', 'secondary', 'tertiary', 'quaternary'] as const
export type EbookChapterAccent = (typeof CHAPTER_ACCENTS)[number]
export const chapterAccentSchema = z.enum(CHAPTER_ACCENTS)

export const ebookPageSchema = z
  .object({
    pageId: scopedIdSchema,
    pageOrder: z.number().int().min(1),
    pageLabel: z.string().max(40),
    side: z.enum(PAGE_SIDES).optional(),
    pageKind: scopedIdSchema,
    studyGuideMode: studyGuideModeSchema.optional(),
    evidenceLinks: z.array(ebookEvidenceLinkSchema).max(MAX_PAGE_EVIDENCE_LINKS).optional(),
    blocks: z.array(ebookBlockSchema),
  })
  .strict()

export type EbookPageModel = z.infer<typeof ebookPageSchema>

function collectBlockIds(
  block: EbookBlock,
  emit: (scope: 'item' | 'option' | 'line' | 'vocab' | 'cue' | 'row' | 'field', id: string, path: (string | number)[]) => void,
  basePath: (string | number)[],
): void {
  switch (block.kind) {
    case 'vocab-grid':
    case 'vocab-strip':
    case 'glossary-box':
      block.payload.entries.forEach((entry, idx) => {
        emit('vocab', entry.vocabId, [...basePath, 'payload', 'entries', idx, 'vocabId'])
        if (entry.audioCue) emit('cue', entry.audioCue.cueId, [...basePath, 'payload', 'entries', idx, 'audioCue', 'cueId'])
      })
      break
    case 'dialogue':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      block.payload.lines.forEach((line, idx) => {
        emit('line', line.lineId, [...basePath, 'payload', 'lines', idx, 'lineId'])
        if (line.audioCue) emit('cue', line.audioCue.cueId, [...basePath, 'payload', 'lines', idx, 'audioCue', 'cueId'])
      })
      break
    case 'reading-passage':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      block.payload.paragraphs.forEach((para, idx) => {
        emit('line', para.lineId, [...basePath, 'payload', 'paragraphs', idx, 'lineId'])
        if (para.audioCue) emit('cue', para.audioCue.cueId, [...basePath, 'payload', 'paragraphs', idx, 'audioCue', 'cueId'])
      })
      break
    case 'grammar-box':
      block.payload.examples.forEach((ex, idx) => {
        emit('line', ex.lineId, [...basePath, 'payload', 'examples', idx, 'lineId'])
        if (ex.audioCue) emit('cue', ex.audioCue.cueId, [...basePath, 'payload', 'examples', idx, 'audioCue', 'cueId'])
      })
      break
    case 'example-box':
      block.payload.lines.forEach((line, idx) => {
        emit('line', line.lineId, [...basePath, 'payload', 'lines', idx, 'lineId'])
        if (line.audioCue) emit('cue', line.audioCue.cueId, [...basePath, 'payload', 'lines', idx, 'audioCue', 'cueId'])
      })
      break
    case 'cue-table':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      block.payload.headerCells?.forEach((cell, cellIdx) => {
        if (typeof cell === 'string') return
        if (cell.audioCue) emit('cue', cell.audioCue.cueId, [...basePath, 'payload', 'headerCells', cellIdx, 'audioCue', 'cueId'])
        cell.lines?.forEach((line, lineIdx) => {
          emit('line', line.lineId, [...basePath, 'payload', 'headerCells', cellIdx, 'lines', lineIdx, 'lineId'])
        })
      })
      block.payload.rows.forEach((row, idx) => {
        emit('line', row.lineId, [...basePath, 'payload', 'rows', idx, 'lineId'])
        row.cells.forEach((cell, cellIdx) => {
          if (typeof cell === 'string') return
          if (cell.audioCue) emit('cue', cell.audioCue.cueId, [...basePath, 'payload', 'rows', idx, 'cells', cellIdx, 'audioCue', 'cueId'])
          cell.lines?.forEach((line, lineIdx) => {
            emit('line', line.lineId, [...basePath, 'payload', 'rows', idx, 'cells', cellIdx, 'lines', lineIdx, 'lineId'])
          })
        })
      })
      break
    case 'hangeul-stroke-table':
      block.payload.rows.forEach((row, idx) => {
        if (row.rowId) emit('row', row.rowId, [...basePath, 'payload', 'rows', idx, 'rowId'])
        if (row.audioCue) emit('cue', row.audioCue.cueId, [...basePath, 'payload', 'rows', idx, 'audioCue', 'cueId'])
      })
      break
    case 'exercise-fill':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      {
        const itemPaths = exerciseBlockItemPaths(block.payload)
        exerciseBlockItems(block.payload).forEach((item, idx) => {
          const itemPath = [...basePath, ...(itemPaths[idx] ?? [])]
          emit('item', item.itemId, [...itemPath, 'itemId'])
          if (item.audioCue) emit('cue', item.audioCue.cueId, [...itemPath, 'audioCue', 'cueId'])
          const emitFillSegment = (segment: ReturnType<typeof exerciseFillItemSegments>[number], segPath: (string | number)[]) => {
            if (segment.kind === 'blank') {
              emit('item', segment.blankId, [...segPath, 'blankId'])
            }
            if (segment.kind === 'choice') {
              emit('item', segment.choiceId, [...segPath, 'choiceId'])
              segment.options.forEach((opt, optIdx) => {
                emit('option', opt.optionId, [...segPath, 'options', optIdx, 'optionId'])
              })
            }
          }
          item.segments?.forEach((segment, segIdx) => emitFillSegment(segment, [...itemPath, 'segments', segIdx]))
          item.lines?.forEach((line, lineIdx) => {
            emit('line', line.lineId, [...itemPath, 'lines', lineIdx, 'lineId'])
            line.segments.forEach((segment, segIdx) => emitFillSegment(segment, [...itemPath, 'lines', lineIdx, 'segments', segIdx]))
          })
        })
      }
      break
    case 'exercise-choice':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      {
        const itemPaths = exerciseBlockItemPaths(block.payload)
        exerciseBlockItems(block.payload).forEach((item, idx) => {
          const itemPath = [...basePath, ...(itemPaths[idx] ?? [])]
          emit('item', item.itemId, [...itemPath, 'itemId'])
          if (item.audioCue) emit('cue', item.audioCue.cueId, [...itemPath, 'audioCue', 'cueId'])
          item.lines?.forEach((line, lineIdx) => {
            emit('line', line.lineId, [...itemPath, 'lines', lineIdx, 'lineId'])
          })
          item.options.forEach((opt, optIdx) => {
            emit('option', opt.optionId, [...itemPath, 'options', optIdx, 'optionId'])
          })
        })
      }
      break
    case 'exercise-match':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      block.payload.leftItems.forEach((item, idx) => {
        emit('item', item.itemId, [...basePath, 'payload', 'leftItems', idx, 'itemId'])
        if (item.audioCue) emit('cue', item.audioCue.cueId, [...basePath, 'payload', 'leftItems', idx, 'audioCue', 'cueId'])
      })
      block.payload.rightOptions.forEach((opt, idx) => {
        emit('option', opt.optionId, [...basePath, 'payload', 'rightOptions', idx, 'optionId'])
      })
      break
    case 'exercise-order':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      block.payload.items.forEach((item, idx) => {
        emit('item', item.itemId, [...basePath, 'payload', 'items', idx, 'itemId'])
        if (item.audioCue) emit('cue', item.audioCue.cueId, [...basePath, 'payload', 'items', idx, 'audioCue', 'cueId'])
        item.tokens.forEach((tok, tokIdx) => {
          emit('option', tok.optionId, [...basePath, 'payload', 'items', idx, 'tokens', tokIdx, 'optionId'])
        })
      })
      break
    case 'exercise-write':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      block.payload.items.forEach((item, idx) => {
        emit('item', item.itemId, [...basePath, 'payload', 'items', idx, 'itemId'])
        if (item.audioCue) emit('cue', item.audioCue.cueId, [...basePath, 'payload', 'items', idx, 'audioCue', 'cueId'])
      })
      break
    case 'exercise-table':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      block.payload.rows.forEach((row, rowIdx) => {
        emit('row', row.rowId, [...basePath, 'payload', 'rows', rowIdx, 'rowId'])
        row.cells.forEach((cell, cellIdx) => {
          if (cell.kind !== 'static') {
            emit('item', cell.itemId, [...basePath, 'payload', 'rows', rowIdx, 'cells', cellIdx, 'itemId'])
          }
        })
      })
      break
    case 'speaking-drill':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      block.payload.modelLines.forEach((line, idx) => {
        emit('line', line.lineId, [...basePath, 'payload', 'modelLines', idx, 'lineId'])
        if (line.audioCue) emit('cue', line.audioCue.cueId, [...basePath, 'payload', 'modelLines', idx, 'audioCue', 'cueId'])
      })
      block.payload.cuePairs?.forEach((pair, idx) => {
        emit('item', pair.itemId, [...basePath, 'payload', 'cuePairs', idx, 'itemId'])
      })
      break
    case 'artifact-card':
      block.payload.fields?.forEach((field, idx) => {
        emit('field', field.fieldId, [...basePath, 'payload', 'fields', idx, 'fieldId'])
      })
      block.payload.lines?.forEach((line, idx) => {
        emit('line', line.lineId, [...basePath, 'payload', 'lines', idx, 'lineId'])
      })
      break
    case 'illustration-gallery':
      block.payload.items.forEach((item, idx) => {
        emit('item', item.itemId, [...basePath, 'payload', 'items', idx, 'itemId'])
      })
      break
    case 'labeled-diagram':
      block.payload.hotspots.forEach((spot, idx) => {
        emit('item', spot.itemId, [...basePath, 'payload', 'hotspots', idx, 'itemId'])
        if (spot.audioCue) emit('cue', spot.audioCue.cueId, [...basePath, 'payload', 'hotspots', idx, 'audioCue', 'cueId'])
      })
      break
    case 'exercise-set':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      exerciseSetPartBlocks(block).forEach((part, partIdx) => collectBlockIds(part, emit, [...basePath, 'payload', 'parts', partIdx]))
      break
    case 'section-heading':
      if (block.payload.audioCue) emit('cue', block.payload.audioCue.cueId, [...basePath, 'payload', 'audioCue', 'cueId'])
      break
    case 'page-note':
    case 'divider':
    case 'illustration':
    case 'chart':
      break
    case 'custom': {
      if (block.payload.customTypeId === 'topik/topik-2-recipe:listening-transcript' && block.payload.payloadVersion === 1) {
        const data = block.payload.data
        const audioCue = data.audioCue as { cueId?: unknown } | undefined
        if (typeof audioCue?.cueId === 'string') emit('cue', audioCue.cueId, [...basePath, 'payload', 'data', 'audioCue', 'cueId'])
        if (Array.isArray(data.lines)) {
          data.lines.forEach((line, idx) => {
            if (!line || typeof line !== 'object') return
            const rec = line as { lineId?: unknown; audioCue?: { cueId?: unknown } }
            if (typeof rec.lineId === 'string') emit('line', rec.lineId, [...basePath, 'payload', 'data', 'lines', idx, 'lineId'])
            if (typeof rec.audioCue?.cueId === 'string') {
              emit('cue', rec.audioCue.cueId, [...basePath, 'payload', 'data', 'lines', idx, 'audioCue', 'cueId'])
            }
          })
        }
      }
      break
    }
    default:
      assertNever(block, 'block kind in collectBlockIds')
  }
}

function collectBlockMaterialRefs(
  block: EbookBlock,
  basePath: (string | number)[],
): Array<{ id: string; path: (string | number)[]; level: 'block' | 'item' | 'grammar-table' | 'drill-table' }> {
  const refs: ReturnType<typeof collectBlockMaterialRefs> = []
  if (block.kind === 'speaking-drill') {
    for (const field of ['modelTableBlockId', 'cueTableBlockId'] as const) {
      const id = block.payload[field]
      if (id !== undefined) refs.push({ id, path: [...basePath, 'payload', field], level: 'drill-table' })
    }
    return refs
  }
  if (block.kind === 'grammar-box') {
    if (block.payload.tableBlockId !== undefined) {
      refs.push({ id: block.payload.tableBlockId, path: [...basePath, 'payload', 'tableBlockId'], level: 'grammar-table' })
    }
    return refs
  }
  if (
    block.kind === 'exercise-fill' ||
    block.kind === 'exercise-choice' ||
    block.kind === 'exercise-match' ||
    block.kind === 'exercise-order' ||
    block.kind === 'exercise-write' ||
    block.kind === 'exercise-table' ||
    block.kind === 'exercise-set'
  ) {
    block.payload.materialBlockIds?.forEach((id, idx) => {
      refs.push({ id, path: [...basePath, 'payload', 'materialBlockIds', idx], level: 'block' })
    })
  }
  if (block.kind === 'exercise-fill') {
    block.payload.groups?.forEach((group, groupIdx) => {
      group.materialBlockIds?.forEach((id, idx) => {
        refs.push({ id, path: [...basePath, 'payload', 'groups', groupIdx, 'materialBlockIds', idx], level: 'block' })
      })
    })
    return refs
  }
  if (block.kind === 'exercise-choice') {
    const itemPaths = exerciseBlockItemPaths(block.payload)
    exerciseBlockItems(block.payload).forEach((item, idx) => {
      const itemPath = [...basePath, ...(itemPaths[idx] ?? [])]
      for (const id of item.materialBlockIds ?? []) {
        refs.push({ id, path: [...itemPath, 'materialBlockIds'], level: 'item' })
      }
    })
    return refs
  }
  if (block.kind === 'exercise-write') {
    block.payload.items.forEach((item, itemIdx) => {
      for (const id of item.materialBlockIds ?? []) {
        refs.push({ id, path: [...basePath, 'payload', 'items', itemIdx, 'materialBlockIds'], level: 'item' })
      }
    })
    return refs
  }
  if (block.kind === 'exercise-set') {
    const partBlocks = exerciseSetPartBlocks(block)
    partBlocks.forEach((partBlock, partIdx) => {
      refs.push(...collectBlockMaterialRefs(partBlock, [...basePath, 'payload', 'parts', partIdx]))
    })
  }
  return refs
}

export function pageMaterialBlockIds(page: { blocks: ReadonlyArray<EbookBlock> }): Set<string> {
  const ids = new Set<string>()
  for (const block of page.blocks) {
    for (const ref of collectBlockMaterialRefs(block, [])) ids.add(ref.id)
  }
  return ids
}

export function collectPageMaterialBlocks(page: { blocks: ReadonlyArray<EbookBlock> }): Map<string, EbookContentBlock> {
  const materialIds = pageMaterialBlockIds(page)
  const materials = new Map<string, EbookContentBlock>()
  for (const block of page.blocks) {
    if (materialIds.has(block.blockId) && !isExerciseBlock(block)) {
      materials.set(block.blockId, block)
    }
  }
  return materials
}

export function collectImplicitArtifactMaterialPairs(blocks: ReadonlyArray<EbookBlock>): {
  materialBlocks: Map<string, EbookContentBlock>
  ownerByMaterialId: Map<string, string>
  materialIdsByExerciseId: Map<string, readonly string[]>
} {
  const explicitIds = pageMaterialBlockIds({ blocks })
  const materialBlocks = new Map<string, EbookContentBlock>()
  const ownerByMaterialId = new Map<string, string>()
  const materialIdsByExerciseId = new Map<string, readonly string[]>()

  for (let idx = 0; idx < blocks.length - 1; idx += 1) {
    const prev = blocks[idx]!
    const next = blocks[idx + 1]!
    const isImplicitArtifact = prev.kind === 'artifact-card'
    const isImplicitDialogue =
      prev.kind === 'dialogue' && prev.payload.title === undefined && prev.payload.audioCue === undefined
    if ((!isImplicitArtifact && !isImplicitDialogue) || prev.region === 'right-col' || explicitIds.has(prev.blockId)) continue
    if (next.kind !== 'exercise-choice' || next.region === 'right-col') continue
    if (exerciseBlockGroups(next.payload) !== undefined) continue
    const items = exerciseBlockItems(next.payload)
    if (items.length !== 1) continue
    const item = items[0]!
    if (item.prompt !== undefined && item.prompt.trim().length > 0) continue
    if (item.lines !== undefined && item.lines.length > 0) continue
    if (item.materialBlockIds !== undefined && item.materialBlockIds.length > 0) continue
    if (item.continuedFrom !== undefined) continue
    materialBlocks.set(prev.blockId, prev)
    ownerByMaterialId.set(prev.blockId, next.blockId)
    materialIdsByExerciseId.set(next.blockId, [prev.blockId])
  }

  return { materialBlocks, ownerByMaterialId, materialIdsByExerciseId }
}

const BLOCK_MATERIAL_KINDS: ReadonlySet<EbookBlock['kind']> = new Set([
  'illustration',
  'illustration-gallery',
  'labeled-diagram',
  'cue-table',
  'example-box',
  'reading-passage',
  'dialogue',
  'artifact-card',
])

function refineMaterialBlocks(page: { blocks: ReadonlyArray<EbookBlock> }, pageIdx: number, ctx: z.RefinementCtx): void {
  const blockById = new Map(page.blocks.map((block) => [block.blockId, block]))
  const indexById = new Map(page.blocks.map((block, idx) => [block.blockId, idx]))
  const used = new Set<string>()
  page.blocks.forEach((block, blockIdx) => {
    const refs = collectBlockMaterialRefs(block, ['pages', pageIdx, 'blocks', blockIdx])
    const blockLevelRefs: Array<{ id: string; path: (string | number)[]; matIdx: number }> = []
    for (const { id, path, level } of refs) {
      const target = blockById.get(id)
      if (target === undefined) {
        ctx.addIssue({ code: 'custom', path, message: `material block "${id}" is not on the same page` })
      } else if (level === 'grammar-table') {
        if (target.kind !== 'cue-table' || indexById.get(id) !== blockIdx + 1) {
          ctx.addIssue({ code: 'custom', path, message: `grammar table "${id}" must be the cue-table right after its grammar-box` })
        }
      } else if (level === 'drill-table') {
        if (target.kind !== 'cue-table') ctx.addIssue({ code: 'custom', path, message: `table "${id}" of a speaking-drill must be a cue-table` })
      } else if (level === 'block') {
        if (!BLOCK_MATERIAL_KINDS.has(target.kind)) {
          ctx.addIssue({
            code: 'custom',
            path,
            message: `block material "${id}" must be illustration, illustration-gallery, labeled-diagram, cue-table, example-box, reading-passage, dialogue or artifact-card`,
          })
        }
        if (target.frame?.frameId !== block.frame?.frameId) {
          ctx.addIssue({
            code: 'custom',
            path,
            message: `block material "${id}" must be in the same frame as its exercise`,
          })
        }
        const matIdx = indexById.get(id)
        if (matIdx !== undefined) blockLevelRefs.push({ id, path, matIdx })
      } else if (target.kind !== 'chart' && target.kind !== 'cue-table' && target.kind !== 'illustration') {
        ctx.addIssue({ code: 'custom', path, message: `material block "${id}" must be a chart, cue-table or illustration` })
      }
      if (used.has(id)) ctx.addIssue({ code: 'custom', path, message: `material block "${id}" is used by two items` })
      used.add(id)
    }
    if (blockLevelRefs.length > 0) {
      const uniqueIndices = new Set(blockLevelRefs.map((r) => r.matIdx))
      const expectedStart = blockIdx - uniqueIndices.size
      for (const ref of blockLevelRefs) {
        if (ref.matIdx < expectedStart || ref.matIdx >= blockIdx) {
          ctx.addIssue({
            code: 'custom',
            path: ref.path,
            message: `block material "${ref.id}" must stand immediately before its exercise`,
          })
        }
      }
    }
  })
}

function refineEvidenceLinks(
  page: { blocks: ReadonlyArray<EbookBlock>; evidenceLinks?: ReadonlyArray<z.infer<typeof ebookEvidenceLinkSchema>> },
  pageIdx: number,
  ctx: z.RefinementCtx,
): void {
  const { anchors: validAnchors, duplicateInlineIds, duplicateAnchors } = collectPageEvidenceAnchorReport(page)
  for (const dupId of duplicateInlineIds) {
    ctx.addIssue({
      code: 'custom',
      path: ['pages', pageIdx, 'blocks'],
      message: `Duplicate inline evidence anchor "${dupId}" on page`,
    })
  }
  const links = page.evidenceLinks
  if (links === undefined || links.length === 0) return
  const collidingSet = new Set(duplicateAnchors)
  const seenLinkIds = new Set<string>()
  links.forEach((link, linkIdx) => {
    const base = ['pages', pageIdx, 'evidenceLinks', linkIdx]
    if (seenLinkIds.has(link.linkId)) {
      ctx.addIssue({ code: 'custom', path: [...base, 'linkId'], message: `Duplicate linkId "${link.linkId}" on page` })
    }
    seenLinkIds.add(link.linkId)
    if (!validAnchors.has(link.fromAnchor) || collidingSet.has(link.fromAnchor)) {
      ctx.addIssue({ code: 'custom', path: [...base, 'fromAnchor'], message: `evidenceLink fromAnchor "${link.fromAnchor}" does not match a unique anchor on this page` })
    }
    link.toAnchors.forEach((target, targetIdx) => {
      if (!validAnchors.has(target) || collidingSet.has(target)) {
        ctx.addIssue({ code: 'custom', path: [...base, 'toAnchors', targetIdx], message: `evidenceLink target "${target}" does not match a unique anchor on this page` })
      }
    })
  })
}

function blockHasCheckableExercise(block: EbookBlock): boolean {
  switch (block.kind) {
    case 'exercise-choice':
      return exerciseBlockItems(block.payload).some((item) => item.ungraded !== true && item.given !== true)
    case 'exercise-fill':
      return exerciseBlockItems(block.payload).some((item) => {
        if (item.isContext === true) return false
        if (item.segments !== undefined || item.lines !== undefined) {
          return exerciseFillItemSegments(item).some(
            (seg) =>
              seg.kind !== 'text' &&
              seg.given !== true &&
              ((seg.kind === 'blank' && !(seg.open === true && seg.sampleAnswer === undefined)) || seg.kind === 'choice'),
          )
        }
        return true
      })
    case 'exercise-match':
      return block.payload.leftItems.some((item) => item.given !== true)
    case 'exercise-order':
      return block.payload.items.length > 0
    case 'exercise-write':
      return block.payload.items.some((item) => item.sampleAnswer !== undefined)
    case 'exercise-table':
      return block.payload.rows.some((row) =>
        row.cells.some((cell) => cell.kind === 'input' && (cell.acceptedAnswers?.length ?? 0) > 0),
      )
    case 'exercise-set':
      return exerciseSetPartBlocks(block).some(blockHasCheckableExercise)
    default:
      return false
  }
}

function refineBlockFrames(
  page: { blocks: ReadonlyArray<EbookBlock> },
  pageIdx: number,
  ctx: z.RefinementCtx,
): void {
  const closedFrameIds = new Set<string>()
  let previousFrameId: string | undefined
  page.blocks.forEach((block, blockIdx) => {
    const frameId = block.frame?.frameId
    if (frameId !== undefined && frameId !== previousFrameId && closedFrameIds.has(frameId)) {
      ctx.addIssue({
        code: 'custom',
        path: ['pages', pageIdx, 'blocks', blockIdx, 'frame', 'frameId'],
        message: `blocks with frameId "${frameId}" must be adjacent within the page`,
      })
    }
    if (previousFrameId !== undefined && previousFrameId !== frameId) {
      closedFrameIds.add(previousFrameId)
    }
    previousFrameId = frameId
  })
}

function refineProtectedTranscriptPages(
  page: { blocks: ReadonlyArray<EbookBlock> },
  pageIdx: number,
  ctx: z.RefinementCtx,
): void {
  const hasCheckable = page.blocks.some(blockHasCheckableExercise)
  if (hasCheckable) return
  page.blocks.forEach((block, blockIdx) => {
    if (
      block.kind === 'custom' &&
      block.payload.customTypeId === 'topik/topik-2-recipe:listening-transcript'
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['pages', pageIdx, 'blocks', blockIdx],
        message: 'listening-transcript requires at least one checkable exercise block on the same page',
      })
    }
  })
}

function refineSampleOnlyFillBlocks(
  pages: ReadonlyArray<{ blocks: ReadonlyArray<EbookBlock> }>,
  ctx: z.RefinementCtx,
): void {
  const flatExercises: Array<{ pageIdx: number; blockIdx: number; block: EbookBlock }> = []
  pages.forEach((page, pageIdx) => {
    page.blocks.forEach((block, blockIdx) => {
      if (isExerciseBlock(block)) {
        flatExercises.push({ pageIdx, blockIdx, block })
      }
    })
  })
  flatExercises.forEach((entry, idx) => {
    if (entry.block.kind !== 'exercise-fill') return
    const items = exerciseBlockItems(entry.block.payload)
    if (items.length === 0 || hasNonGivenFillTarget(items)) return
    const next = flatExercises[idx + 1]?.block
    const hasValidContinuation =
      hasGivenFillTarget(items) &&
      next !== undefined &&
      next.kind === 'exercise-fill' &&
      next.payload.continuedPrompt === true &&
      hasNonGivenFillTarget(exerciseBlockItems(next.payload))
    if (!hasValidContinuation) {
      ctx.addIssue({
        code: 'custom',
        path: ['pages', entry.pageIdx, 'blocks', entry.blockIdx, 'payload'],
        message: 'exercise-fill block must have at least one non-given item to answer unless the next exercise block is an exercise-fill with continuedPrompt: true',
      })
    }
  })
}

export const ebookChapterDocumentSchema = z
  .object({
    schemaVersion: z.literal(1),
    templateKey: templateKeySchema,
    chapterAccent: chapterAccentSchema.optional(),
    direction: z.enum(['ltr', 'rtl']).optional(),
    runningFooter: z
      .object({
        left: z.string().trim().min(1).max(60).optional(),
        right: z.string().trim().min(1).max(60).optional(),
      })
      .strict()
      .optional(),
    explanation: explanationSchema.optional(),
    pages: z.array(ebookPageSchema).min(1),
  })
  .superRefine((doc, ctx) => {
    refineExplanation(doc, ctx)
    const seen = {
      page: new Set<string>(),
      pageOrder: new Set<number>(),
      block: new Set<string>(),
      item: new Set<string>(),
      option: new Set<string>(),
      line: new Set<string>(),
      vocab: new Set<string>(),
      cue: new Set<string>(),
      row: new Set<string>(),
      field: new Set<string>(),
    }

    doc.pages.forEach((page, pageIdx) => {
      if (seen.page.has(page.pageId)) {
        ctx.addIssue({ code: 'custom', path: ['pages', pageIdx, 'pageId'], message: `Duplicate pageId "${page.pageId}"` })
      }
      seen.page.add(page.pageId)

      if (seen.pageOrder.has(page.pageOrder)) {
        ctx.addIssue({ code: 'custom', path: ['pages', pageIdx, 'pageOrder'], message: `Duplicate pageOrder ${page.pageOrder}` })
      }
      seen.pageOrder.add(page.pageOrder)

      refineMaterialBlocks(page, pageIdx, ctx)
      refineBlockFrames(page, pageIdx, ctx)
      refineEvidenceLinks(page, pageIdx, ctx)
      refineProtectedTranscriptPages(page, pageIdx, ctx)

      page.blocks.forEach((block, blockIdx) => {
        const blockPath = ['pages', pageIdx, 'blocks', blockIdx]
        if (seen.block.has(block.blockId)) {
          ctx.addIssue({ code: 'custom', path: [...blockPath, 'blockId'], message: `Duplicate blockId "${block.blockId}"` })
        }
        seen.block.add(block.blockId)

        if (
          block.kind === 'custom' &&
          block.payload.customTypeId === 'topik/topik-2-recipe:q53-infographic' &&
          block.payload.payloadVersion === 1
        ) {
          const panels = block.payload.data.panels
          if (Array.isArray(panels)) {
            panels.forEach((panel, panelIdx) => {
              if (!panel || typeof panel !== 'object' || (panel as { kind?: unknown }).kind !== 'chart') return
              const derivedId = `${block.blockId}-p${String(panelIdx)}`
              if (!scopedIdSchema.safeParse(derivedId).success) {
                ctx.addIssue({
                  code: 'custom',
                  path: [...blockPath, 'blockId'],
                  message: `Derived chart blockId "${derivedId}" exceeds scopedIdSchema limits`,
                })
                return
              }
              if (seen.block.has(derivedId)) {
                ctx.addIssue({
                  code: 'custom',
                  path: [...blockPath, 'payload', 'data', 'panels', panelIdx],
                  message: `Derived chart blockId "${derivedId}" collides with another blockId in chapter`,
                })
              }
              seen.block.add(derivedId)
            })
          }
        }

        collectBlockIds(
          block,
          (scope, id, path) => {
            if (seen[scope].has(id)) {
              ctx.addIssue({ code: 'custom', path, message: `Duplicate ${scope}Id "${id}" within chapter` })
            }
            seen[scope].add(id)
          },
          blockPath,
        )
      })
    })
    refineSampleOnlyFillBlocks(doc.pages, ctx)
  })

export type EbookChapterDocument = z.infer<typeof ebookChapterDocumentSchema>

export function extractMediaAssetIds(doc: EbookChapterDocument): string[] {
  const ids = new Set<string>()
  const add = (id: string | null | undefined) => {
    if (id !== undefined && id !== null && id.length > 0) ids.add(id)
  }

  for (const page of doc.pages) {
    const scanned: EbookBlock[] = page.blocks.flatMap((candidate): EbookBlock[] =>
      candidate.kind === 'exercise-set' ? [candidate, ...exerciseSetPartBlocks(candidate)] : [candidate],
    )
    for (const block of scanned) {
      switch (block.kind) {
        case 'vocab-grid':
        case 'vocab-strip':
        case 'glossary-box':
          for (const entry of block.payload.entries) {
            add(entry.assetId)
            add(entry.audioCue?.assetId)
          }
          break
        case 'dialogue':
          add(block.payload.audioCue?.assetId)
          for (const speaker of block.payload.speakers) add(speaker.avatarAssetId)
          for (const line of block.payload.lines) {
            add(line.assetId)
            add(line.audioCue?.assetId)
          }
          break
        case 'reading-passage':
          add(block.payload.audioCue?.assetId)
          for (const para of block.payload.paragraphs) {
            add(para.avatarAssetId)
            add(para.audioCue?.assetId)
          }
          break
        case 'grammar-box':
          for (const ex of block.payload.examples) add(ex.audioCue?.assetId)
          break
        case 'example-box':
          for (const line of block.payload.lines) {
            add(line.assetId)
            add(line.audioCue?.assetId)
          }
          break
        case 'exercise-fill':
        case 'exercise-order':
        case 'exercise-write':
          add(block.payload.audioCue?.assetId)
          for (const item of exerciseBlockItems(block.payload)) {
            add(item.assetId)
            add(item.audioCue?.assetId)
            if ('tokens' in item) for (const token of item.tokens) add(token.assetId)
          }
          if (block.kind === 'exercise-fill') for (const group of block.payload.groups ?? []) add(group.assetId)
          break
        case 'exercise-choice':
          add(block.payload.audioCue?.assetId)
          for (const item of exerciseBlockItems(block.payload)) {
            add(item.assetId)
            add(item.audioCue?.assetId)
            for (const opt of item.options) {
              add(opt.assetId)
              for (const id of opt.assetIds ?? []) add(id)
            }
          }
          for (const group of block.payload.groups ?? []) add(group.assetId)
          break
        case 'exercise-match':
          add(block.payload.audioCue?.assetId)
          for (const item of block.payload.leftItems) {
            add(item.assetId)
            add(item.audioCue?.assetId)
          }
          for (const opt of block.payload.rightOptions) add(opt.assetId)
          break
        case 'exercise-table':
          add(block.payload.audioCue?.assetId)
          break
        case 'exercise-set':
          add(block.payload.audioCue?.assetId)
          add(block.payload.assetId)
          break
        case 'speaking-drill':
          add(block.payload.audioCue?.assetId)
          add(block.payload.modelAssetId)
          for (const line of block.payload.modelLines) add(line.audioCue?.assetId)
          for (const pair of block.payload.cuePairs ?? []) add(pair.assetId)
          break
        case 'artifact-card':
          add(block.payload.avatarAssetId)
          break
        case 'illustration':
          add(block.payload.assetId)
          break
        case 'illustration-gallery':
          for (const item of block.payload.items) add(item.assetId)
          break
        case 'labeled-diagram':
          add(block.payload.assetId)
          for (const spot of block.payload.hotspots) add(spot.audioCue?.assetId)
          break
        case 'cue-table':
          add(block.payload.audioCue?.assetId)
          for (const cell of block.payload.headerCells ?? []) {
            if (typeof cell !== 'string') {
              add(cell.assetId)
              add(cell.audioCue?.assetId)
              for (const line of cell.lines ?? []) add(line.assetId)
            }
          }
          for (const row of block.payload.rows) {
            for (const cell of row.cells) {
              if (typeof cell !== 'string') {
                add(cell.assetId)
                add(cell.audioCue?.assetId)
                for (const line of cell.lines ?? []) add(line.assetId)
              }
            }
          }
          break
        case 'hangeul-stroke-table':
          for (const row of block.payload.rows) add(row.audioCue?.assetId)
          break
        case 'section-heading':
          add(block.payload.audioCue?.assetId)
          break
        case 'page-note':
        case 'divider':
        case 'chart':
        case 'custom':
          break
        default:
          assertNever(block, 'block kind in extractMediaAssetIds')
      }
    }
  }

  return [...ids].sort()
}

function addRowGroupKeys(blockId: string, rows: ReadonlyArray<{ group?: string }>, add: (key: string) => void): void {
  for (const row of rows) {
    if (row.group !== undefined) add(translationKey.rowGroup(blockId, row.group))
  }
}

function collectBlockTranslationKeys(block: EbookBlock, add: (key: string) => void): void {
  const blockId = block.blockId
  switch (block.kind) {
    case 'page-note':
      add(translationKey.note(blockId))
      add(translationKey.block(blockId))
      return
    case 'divider':
      return
    case 'section-heading':
      add(translationKey.block(blockId))
      if (block.payload.badge !== undefined) add(translationKey.badge(blockId))
      return
    case 'grammar-box':
      add(translationKey.block(blockId))
      add(translationKey.explain(blockId))
      return
    case 'cue-table':
    case 'hangeul-stroke-table':
    case 'illustration':
      add(translationKey.block(blockId))
      add(translationKey.caption(blockId))
      if (block.kind === 'cue-table') {
        addRowGroupKeys(blockId, block.payload.rows, add)
        if (block.payload.badge !== undefined) add(translationKey.badge(blockId))
        if (block.payload.footnote !== undefined) add(translationKey.footnote(blockId))
        block.payload.columnGroups?.forEach((group, idx) => {
          if (group.label.length > 0) add(translationKey.columnGroup(blockId, idx))
        })
        for (const cell of block.payload.headerCells ?? []) {
          if (typeof cell !== 'string' && cell.cellId !== undefined) add(translationKey.cell(blockId, cell.cellId))
        }
        for (const row of block.payload.rows) {
          for (const cell of row.cells) {
            if (typeof cell !== 'string' && cell.cellId !== undefined) add(translationKey.cell(blockId, cell.cellId))
          }
        }
      }
      if (block.kind === 'illustration') add(translationKey.alt(blockId))
      return
    case 'labeled-diagram':
      add(translationKey.block(blockId))
      add(translationKey.caption(blockId))
      add(translationKey.alt(blockId))
      return
    case 'exercise-write':
      add(translationKey.block(blockId))
      add(translationKey.prompt(blockId))
      for (const item of block.payload.items) {
        add(translationKey.itemPrompt(blockId, item.itemId))
        if (item.translationSource !== undefined) add(translationKey.translationSource(blockId, item.itemId))
      }
      return
    case 'exercise-choice':
    case 'exercise-order':
    case 'exercise-fill':
      add(translationKey.block(blockId))
      add(translationKey.prompt(blockId))
      for (const item of exerciseBlockItems(block.payload)) add(translationKey.itemPrompt(blockId, item.itemId))
      if (block.kind !== 'exercise-order') {
        for (const group of block.payload.groups ?? []) {
          if (group.prompt !== undefined) add(translationKey.groupPrompt(blockId, group.groupId))
          if (group.assetId !== undefined) add(translationKey.groupAlt(blockId, group.groupId))
        }
      }
      return
    case 'exercise-match':
    case 'exercise-table':
    case 'speaking-drill':
      add(translationKey.block(blockId))
      add(translationKey.prompt(blockId))
      if (block.kind === 'exercise-table') addRowGroupKeys(blockId, block.payload.rows, add)
      return
    case 'exercise-set':
      add(translationKey.block(blockId))
      add(translationKey.prompt(blockId))
      if (block.payload.assetId !== undefined) add(translationKey.alt(blockId))
      for (const part of block.payload.parts) {
        if (part.prompt !== undefined) add(translationKey.partPrompt(blockId, part.partId))
      }
      for (const part of exerciseSetPartBlocks(block)) collectBlockTranslationKeys(part, add)
      return
    case 'chart':
      add(translationKey.block(blockId))
      if (block.payload.sourceNote !== undefined) add(translationKey.caption(blockId))
      if (block.payload.captionBadge !== undefined) add(translationKey.chartCaptionBadge(blockId))
      for (const category of block.payload.categories) add(translationKey.chartCategory(blockId, category.categoryId))
      for (const series of block.payload.series) add(translationKey.chartSeries(blockId, series.seriesId))
      return
    case 'custom':
      add(translationKey.block(blockId))
      for (const field of Object.keys(block.payload.data)) add(translationKey.customField(blockId, field))
      if (block.payload.customTypeId === 'topik/topik-2-recipe:q53-infographic' && block.payload.payloadVersion === 1) {
        const panels = block.payload.data.panels
        if (Array.isArray(panels)) {
          panels.forEach((panel, idx) => {
            if (!panel || typeof panel !== 'object') return
            const record = panel as Record<string, unknown>
            if (record.kind !== 'chart' || !record.chart || typeof record.chart !== 'object') return
            const chart = record.chart as {
              sourceNote?: unknown
              captionBadge?: unknown
              categories?: unknown
              series?: unknown
            }
            const subId = `${blockId}-p${String(idx)}`
            add(translationKey.block(subId))
            if (typeof chart.sourceNote === 'string') add(translationKey.caption(subId))
            if (typeof chart.captionBadge === 'string') add(translationKey.chartCaptionBadge(subId))
            if (Array.isArray(chart.categories)) {
              for (const cat of chart.categories) {
                if (cat && typeof cat === 'object' && typeof (cat as { categoryId?: unknown }).categoryId === 'string') {
                  add(translationKey.chartCategory(subId, (cat as { categoryId: string }).categoryId))
                }
              }
            }
            if (Array.isArray(chart.series)) {
              for (const ser of chart.series) {
                if (ser && typeof ser === 'object' && typeof (ser as { seriesId?: unknown }).seriesId === 'string') {
                  add(translationKey.chartSeries(subId, (ser as { seriesId: string }).seriesId))
                }
              }
            }
          })
        }
      } else if (block.payload.customTypeId === 'topik/topik-2-recipe:listening-transcript' && block.payload.payloadVersion === 1) {
        const lines = block.payload.data.lines
        if (Array.isArray(lines)) {
          for (const line of lines) {
            if (line && typeof line === 'object' && typeof (line as { lineId?: unknown }).lineId === 'string') {
              add(translationKey.line((line as { lineId: string }).lineId))
            }
          }
        }
      }
      return
    case 'example-box':
      add(translationKey.block(blockId))
      if (block.payload.label !== undefined) add(translationKey.label(blockId))
      return
    case 'vocab-grid':
    case 'vocab-strip':
    case 'glossary-box':
    case 'dialogue':
    case 'reading-passage':
    case 'artifact-card':
    case 'illustration-gallery':
      add(translationKey.block(blockId))
      return
    default:
      assertNever(block, 'block kind in extractTranslationKeys')
  }
}

export function cueTableRowHasCellTranslations(row: { cells: ReadonlyArray<EbookCueTableCell> }): boolean {
  return row.cells.some(
    (cell) =>
      typeof cell !== 'string' &&
      (cell.cellId !== undefined || (cell.lines !== undefined && cell.lines.length > 0)),
  )
}

export function extractTranslationKeys(doc: EbookChapterDocument): string[] {
  const keys = new Set<string>()
  const cellTranslatedRowIds = new Set<string>()
  for (const page of doc.pages) {
    for (const block of page.blocks) {
      if (block.kind === 'cue-table') {
        for (const row of block.payload.rows) {
          if (cueTableRowHasCellTranslations(row)) cellTranslatedRowIds.add(row.lineId)
        }
      }
      collectBlockTranslationKeys(block, (key) => keys.add(key))
      collectBlockIds(
        block,
        (scope, id) => {
          if (scope === 'item') keys.add(translationKey.item(id))
          else if (scope === 'line' && !cellTranslatedRowIds.has(id)) keys.add(translationKey.line(id))
          else if (scope === 'vocab') keys.add(translationKey.vocab(id))
        },
        [],
      )
    }
  }
  return [...keys].sort()
}

export interface SourceTranslationKey {
  key: string
  languageCode: string
}

export function extractSourceTranslationKeys(doc: EbookChapterDocument): SourceTranslationKey[] {
  const keys: SourceTranslationKey[] = []
  for (const page of doc.pages) {
    for (const block of page.blocks) {
      if (block.kind !== 'exercise-write') continue
      for (const item of block.payload.items) {
        if (item.translationSource === undefined) continue
        keys.push({
          key: translationKey.translationSource(block.blockId, item.itemId),
          languageCode: item.translationSource.languageCode,
        })
      }
    }
  }
  return keys
}

export interface TranslationKeyCoverage {
  missing: string[]
  unexpected: string[]
  malformed: string[]
}

export function extractRequiredTranslationKeys(doc: EbookChapterDocument): string[] {
  const contentKeys = extractTranslationKeys(doc).filter((key) => key.startsWith('line:') || key.startsWith('vocab:'))
  return [...new Set([...contentKeys, ...extractQuestionTranslationKeys(doc)])].sort()
}

export function checkTranslationKeyCoverage(
  doc: EbookChapterDocument,
  translations: Readonly<Record<string, string>>,
  requiredKeys: readonly string[] = extractRequiredTranslationKeys(doc),
): TranslationKeyCoverage {
  const known = new Set([translationKey.chapterTitle, ...extractTranslationKeys(doc)])
  const provided = Object.keys(translations)
  const malformed = provided.filter((key) => parseTranslationKey(key) === null).sort()
  const malformedSet = new Set(malformed)
  const unexpected = provided.filter((key) => !malformedSet.has(key) && !known.has(key)).sort()
  const providedSet = new Set(provided)
  const fallbacks = questionFallbackKeys(doc)
  const isProvided = (key: string) => providedSet.has(key) || providedSet.has(fallbacks.get(key) ?? key)
  const missing = requiredKeys.filter((key) => !isProvided(key)).sort()
  return { missing, unexpected, malformed }
}
