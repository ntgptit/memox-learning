import {
  exerciseBlockGroups,
  exerciseBlockItems,
  exerciseFillItemSegments,
  exerciseSetPartBlocks,
  isExerciseBlock,
  type EbookBlock,
  type EbookExerciseBlock,
  type ExerciseItemGroup,
} from './blocks.ts'
import type { EbookChapterDocument } from './document.ts'
import { translationKey } from './ids.ts'

export type TranslationsByLanguage = Readonly<Record<string, Readonly<Record<string, string | undefined>> | undefined>>

export interface ExerciseSemanticTranslations {
  previous?: TranslationsByLanguage
  next?: TranslationsByLanguage
}

type SourceTextLookup = (languageCode: string, key: string) => string | null | undefined

function sourceTextLookup(translations: TranslationsByLanguage | undefined, compareText: boolean): SourceTextLookup {
  if (!compareText) return () => undefined
  return (languageCode, key) => translations?.[languageCode]?.[key]?.trim() ?? null
}

export interface ExerciseSemanticViolation {
  blockId: string
  itemId?: string
  previousVersion: number
  nextVersion: number
  reason: 'answers_changed' | 'options_changed' | 'block_kind_changed' | 'item_moved_block'
}

interface ExerciseIndexEntry {
  blockId: string
  kind: EbookExerciseBlock['kind']
  exerciseVersion: number
  block: EbookExerciseBlock
}

function stableJson(value: unknown): string {
  return JSON.stringify(value)
}

function extractExerciseFingerprints(doc: EbookChapterDocument): {
  blocks: Map<string, ExerciseIndexEntry>
  itemOwners: Map<string, string>
} {
  const blocks = new Map<string, ExerciseIndexEntry>()
  const itemOwners = new Map<string, string>()

  for (const page of doc.pages) {
    for (const block of page.blocks) {
      if (!isExerciseBlock(block)) continue
      blocks.set(block.blockId, {
        blockId: block.blockId,
        kind: block.kind,
        exerciseVersion: block.exerciseVersion,
        block,
      })

      addItemOwners(block, itemOwners)
    }
  }

  return { blocks, itemOwners }
}

function addItemOwners(block: EbookExerciseBlock, itemOwners: Map<string, string>): void {
  if (block.kind === 'exercise-set') {
    for (const part of exerciseSetPartBlocks(block)) addItemOwners(part, itemOwners)
  } else if (block.kind === 'exercise-match') {
    for (const item of block.payload.leftItems) itemOwners.set(item.itemId, block.blockId)
  } else if (block.kind === 'exercise-table') {
    for (const row of block.payload.rows) {
      for (const cell of row.cells) {
        if (cell.kind !== 'static') itemOwners.set(cell.itemId, block.blockId)
      }
    }
  } else if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      itemOwners.set(item.itemId, block.blockId)
      for (const seg of exerciseFillItemSegments(item)) {
        if (seg.kind === 'blank') itemOwners.set(seg.blankId, block.blockId)
        if (seg.kind === 'choice') itemOwners.set(seg.choiceId, block.blockId)
      }
    }
  } else {
    for (const item of exerciseBlockItems(block.payload)) itemOwners.set(item.itemId, block.blockId)
  }
}

function groupSignatureByItem(groups: readonly ExerciseItemGroup[] | undefined): ReadonlyMap<string, string> {
  const map = new Map<string, string>()
  for (const [groupIdx, group] of (groups ?? []).entries()) {
    const signature = stableJson({
      group: groupIdx,
      assetId: group.assetId ?? null,
      ...(group.materialBlockIds && group.materialBlockIds.length > 0 ? { materialBlockIds: group.materialBlockIds } : {}),
    })
    for (const itemId of group.itemIds) map.set(itemId, signature)
  }
  return map
}

function withGroup(options: string, groupSignature: string | undefined): string {
  return groupSignature === undefined ? options : stableJson({ options, group: groupSignature })
}

function itemSemanticSignature(
  block: EbookExerciseBlock,
  sourceText: SourceTextLookup,
): Map<string, { answers: string; options: string }> {
  const map = new Map<string, { answers: string; options: string }>()
  switch (block.kind) {
    case 'exercise-fill': {
      const groupOf = groupSignatureByItem(exerciseBlockGroups(block.payload))
      for (const item of exerciseBlockItems(block.payload)) {
        const wordBankJson = withGroup(stableJson(block.payload.wordBank ?? []), groupOf.get(item.itemId))
        if (item.segments !== undefined || item.lines !== undefined) {
          for (const seg of exerciseFillItemSegments(item)) {
            if (seg.kind === 'blank' && seg.open === true) {
              map.set(seg.blankId, { answers: stableJson({ open: true }), options: wordBankJson })
            } else if (seg.kind === 'blank') {
              map.set(seg.blankId, {
                answers: stableJson({
                  acceptedAnswers: seg.acceptedAnswers,
                  caseSensitive: item.caseSensitive ?? false,
                  ignorePunctuation: item.ignorePunctuation ?? true,
                  ...(item.ignoreWhitespace === true ? { ignoreWhitespace: true } : {}),
                  ...(seg.given === true ? { given: true } : {}),
                }),
                options: wordBankJson,
              })
            } else if (seg.kind === 'choice') {
              map.set(seg.choiceId, {
                answers: stableJson({
                  correctOptionId: seg.correctOptionId,
                  ...(seg.given === true ? { given: true } : {}),
                }),
                options: withGroup(stableJson(seg.options.map((opt) => opt.optionId)), groupOf.get(item.itemId)),
              })
            }
          }
        } else {
          map.set(item.itemId, {
            answers: stableJson({
              acceptedAnswers: item.acceptedAnswers ?? [],
              caseSensitive: item.caseSensitive ?? false,
              ignorePunctuation: item.ignorePunctuation ?? true,
              ...(item.ignoreWhitespace === true ? { ignoreWhitespace: true } : {}),
            }),
            options: wordBankJson,
          })
        }
      }
      break
    }
    case 'exercise-choice': {
      const groupOf = groupSignatureByItem(exerciseBlockGroups(block.payload))
      for (const item of exerciseBlockItems(block.payload)) {
        map.set(item.itemId, {
          answers: stableJson(
            item.ungraded === true
              ? { multiple: item.multiple ?? false, ungraded: true }
              : {
                  multiple: item.multiple ?? false,
                  correctOptionIds: [...(item.correctOptionIds ?? [])].sort(),
                  ...(item.given === true ? { given: true } : {}),
                },
          ),
          options: withGroup(stableJson(item.options.map((opt) => opt.optionId)), groupOf.get(item.itemId)),
        })
      }
      break
    }
    case 'exercise-match': {
      const pairsByItem = new Map<string, string[]>()
      for (const pair of block.payload.pairs) {
        const list = pairsByItem.get(pair.itemId) ?? []
        list.push(pair.optionId)
        pairsByItem.set(pair.itemId, list)
      }
      const rightIds = stableJson(block.payload.rightOptions.map((opt) => opt.optionId))
      const groupOptionsByItem = new Map<string, string>()
      for (const group of block.payload.groups ?? []) {
        const groupIds = stableJson(group.optionIds)
        for (const itemId of group.itemIds) groupOptionsByItem.set(itemId, groupIds)
      }
      for (const item of block.payload.leftItems) {
        const sortedPairs = (pairsByItem.get(item.itemId) ?? []).sort()
        const baseOptions = groupOptionsByItem.get(item.itemId) ?? rightIds
        const options =
          block.payload.wordBank && block.payload.wordBank.length > 0
            ? stableJson({ options: baseOptions, wordBank: block.payload.wordBank })
            : baseOptions
        map.set(item.itemId, {
          answers: item.given === true ? stableJson({ pairs: sortedPairs, given: true }) : stableJson(sortedPairs),
          options,
        })
      }
      break
    }
    case 'exercise-order':
      for (const item of block.payload.items) {
        map.set(item.itemId, {
          answers: stableJson(item.correctOrders),
          options: stableJson(item.tokens.map((tok) => tok.optionId)),
        })
      }
      break
    case 'exercise-write':
      for (const item of block.payload.items) {
        const source =
          item.translationSource === undefined
            ? {}
            : {
                languageCode: item.translationSource.languageCode,
                text: sourceText(item.translationSource.languageCode, translationKey.translationSource(block.blockId, item.itemId)),
              }
        const cues = {
          ...(block.payload.replayOf === undefined ? {} : { replayOf: block.payload.replayOf.blockId }),
          ...(block.payload.responseLanguage === undefined ? {} : { responseLanguage: block.payload.responseLanguage }),
          ...(item.cueChips === undefined ? {} : { cueChips: item.cueChips }),
        }
        const signature = { ...source, ...cues }
        map.set(item.itemId, {
          answers: stableJson({ minChars: item.minChars ?? null, maxChars: item.maxChars ?? null }),
          options: Object.keys(signature).length === 0 ? '' : stableJson(signature),
        })
      }
      break
    case 'exercise-table':
      for (const row of block.payload.rows) {
        for (const cell of row.cells) {
          if (cell.kind === 'check') {
            map.set(cell.itemId, { answers: stableJson({ check: true, exclusiveGroup: cell.exclusiveGroup ?? null }), options: '' })
            continue
          }
          if (cell.kind !== 'input') continue
          map.set(cell.itemId, {
            answers: stableJson({
              acceptedAnswers: cell.acceptedAnswers ?? [],
              caseSensitive: cell.caseSensitive ?? false,
              ignorePunctuation: cell.ignorePunctuation ?? true,
              ...(cell.ignoreWhitespace === true ? { ignoreWhitespace: true } : {}),
            }),
            options: '',
          })
        }
      }
      break
    case 'exercise-set': {
      const cue = block.payload.audioCue
      const stem = stableJson({
        trackKey: cue?.trackKey ?? null,
        cueAssetId: cue?.assetId ?? null,
        startMs: cue?.startMs ?? null,
        endMs: cue?.endMs ?? null,
        assetId: block.payload.assetId ?? null,
      })
      exerciseSetPartBlocks(block).forEach((part, partIdx) => {
        for (const [itemId, sig] of itemSemanticSignature(part, sourceText)) {
          map.set(itemId, { answers: sig.answers, options: stableJson({ options: sig.options, part: partIdx, kind: part.kind, stem }) })
        }
      })
      break
    }
  }
  return map
}

export function diffExerciseSemantics(
  previousDoc: EbookChapterDocument,
  nextDoc: EbookChapterDocument,
  translations: ExerciseSemanticTranslations = {},
): ExerciseSemanticViolation[] {
  const compareText = translations.previous !== undefined && translations.next !== undefined
  const previousSourceText = sourceTextLookup(translations.previous, compareText)
  const nextSourceText = sourceTextLookup(translations.next, compareText)
  const prev = extractExerciseFingerprints(previousDoc)
  const next = extractExerciseFingerprints(nextDoc)
  const violations: ExerciseSemanticViolation[] = []

  for (const [itemId, nextBlockId] of next.itemOwners) {
    const prevBlockId = prev.itemOwners.get(itemId)
    if (prevBlockId !== undefined && prevBlockId !== nextBlockId) {
      const prevEntry = prev.blocks.get(prevBlockId)
      const nextEntry = next.blocks.get(nextBlockId)
      if (prevEntry && nextEntry && nextEntry.exerciseVersion <= prevEntry.exerciseVersion) {
        violations.push({
          blockId: nextBlockId,
          itemId,
          previousVersion: prevEntry.exerciseVersion,
          nextVersion: nextEntry.exerciseVersion,
          reason: 'item_moved_block',
        })
      }
    }
  }

  for (const [blockId, nextEntry] of next.blocks) {
    const prevEntry = prev.blocks.get(blockId)
    if (!prevEntry) continue
    if (nextEntry.exerciseVersion > prevEntry.exerciseVersion) continue

    if (nextEntry.kind !== prevEntry.kind) {
      violations.push({
        blockId,
        previousVersion: prevEntry.exerciseVersion,
        nextVersion: nextEntry.exerciseVersion,
        reason: 'block_kind_changed',
      })
      continue
    }

    const prevItems = itemSemanticSignature(prevEntry.block, previousSourceText)
    const nextItems = itemSemanticSignature(nextEntry.block, nextSourceText)

    const trackAddedRemovedItems = nextEntry.kind === 'exercise-table' || nextEntry.kind === 'exercise-fill' || nextEntry.kind === 'exercise-set'

    for (const [itemId, nextSig] of nextItems) {
      const prevSig = prevItems.get(itemId)
      if (!prevSig) {
        if (trackAddedRemovedItems) {
          violations.push({
            blockId,
            itemId,
            previousVersion: prevEntry.exerciseVersion,
            nextVersion: nextEntry.exerciseVersion,
            reason: 'answers_changed',
          })
        }
        continue
      }
      if (nextSig.answers !== prevSig.answers) {
        violations.push({
          blockId,
          itemId,
          previousVersion: prevEntry.exerciseVersion,
          nextVersion: nextEntry.exerciseVersion,
          reason: 'answers_changed',
        })
      } else if (nextSig.options !== prevSig.options) {
        violations.push({
          blockId,
          itemId,
          previousVersion: prevEntry.exerciseVersion,
          nextVersion: nextEntry.exerciseVersion,
          reason: 'options_changed',
        })
      }
    }

    if (trackAddedRemovedItems) {
      for (const itemId of prevItems.keys()) {
        if (!nextItems.has(itemId)) {
          violations.push({
            blockId,
            itemId,
            previousVersion: prevEntry.exerciseVersion,
            nextVersion: nextEntry.exerciseVersion,
            reason: 'answers_changed',
          })
        }
      }
    }
  }

  return violations
}

function visitDocumentIds(doc: EbookChapterDocument, check: (id: string) => void): void {
  for (const page of doc.pages) {
    check(page.pageId)
    for (const block of page.blocks) {
      check(block.blockId)
      visitBlockIds(block, check)
    }
  }
}

function visitBlockIds(block: EbookBlock, check: (id: string) => void): void {
  if (block.kind === 'exercise-set') {
    for (const part of exerciseSetPartBlocks(block)) visitBlockIds(part, check)
  } else if (block.kind === 'exercise-match') {
    for (const item of block.payload.leftItems) check(item.itemId)
    for (const opt of block.payload.rightOptions) check(opt.optionId)
  } else if (block.kind === 'exercise-choice') {
    for (const item of exerciseBlockItems(block.payload)) {
      check(item.itemId)
      for (const line of item.lines ?? []) check(line.lineId)
      for (const opt of item.options) check(opt.optionId)
    }
  } else if (block.kind === 'exercise-order') {
    for (const item of block.payload.items) {
      check(item.itemId)
      for (const tok of item.tokens) check(tok.optionId)
    }
  } else if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      check(item.itemId)
      for (const line of item.lines ?? []) check(line.lineId)
      for (const seg of exerciseFillItemSegments(item)) {
        if (seg.kind === 'blank') check(seg.blankId)
        if (seg.kind !== 'choice') continue
        check(seg.choiceId)
        for (const opt of seg.options) check(opt.optionId)
      }
    }
  } else if (block.kind === 'exercise-write') {
    for (const item of block.payload.items) check(item.itemId)
  } else if (block.kind === 'exercise-table') {
    for (const row of block.payload.rows) {
      check(row.rowId)
      for (const cell of row.cells) {
        if (cell.kind !== 'static') check(cell.itemId)
      }
    }
  } else if (block.kind === 'speaking-drill') {
    for (const line of block.payload.modelLines) check(line.lineId)
    for (const pair of block.payload.cuePairs ?? []) check(pair.itemId)
  } else if (block.kind === 'artifact-card') {
    for (const field of block.payload.fields ?? []) check(field.fieldId)
    for (const line of block.payload.lines ?? []) check(line.lineId)
  } else if (block.kind === 'illustration-gallery') {
    for (const item of block.payload.items) check(item.itemId)
  } else if (block.kind === 'labeled-diagram') {
    for (const spot of block.payload.hotspots) check(spot.itemId)
  } else if (block.kind === 'vocab-grid' || block.kind === 'vocab-strip' || block.kind === 'glossary-box') {
    for (const entry of block.payload.entries) check(entry.vocabId)
  } else if (block.kind === 'dialogue' || block.kind === 'example-box') {
    for (const line of block.payload.lines) check(line.lineId)
  } else if (block.kind === 'reading-passage') {
    for (const para of block.payload.paragraphs) check(para.lineId)
  } else if (block.kind === 'grammar-box') {
    for (const ex of block.payload.examples) check(ex.lineId)
  } else if (block.kind === 'cue-table') {
    for (const cell of block.payload.headerCells ?? []) {
      if (typeof cell !== 'string') for (const line of cell.lines ?? []) check(line.lineId)
    }
    for (const row of block.payload.rows) {
      check(row.lineId)
      for (const cell of row.cells) {
        if (typeof cell !== 'string') for (const line of cell.lines ?? []) check(line.lineId)
      }
    }
  } else if (block.kind === 'hangeul-stroke-table') {
    for (const row of block.payload.rows) if (row.rowId) check(row.rowId)
  } else if (block.kind === 'custom') {
    if (block.payload.customTypeId === 'topik/topik-2-recipe:listening-transcript' && block.payload.payloadVersion === 1) {
      const lines = block.payload.data.lines
      if (Array.isArray(lines)) {
        for (const line of lines) {
          if (line && typeof line === 'object' && typeof (line as { lineId?: unknown }).lineId === 'string') {
            check((line as { lineId: string }).lineId)
          }
        }
      }
    } else if (block.payload.customTypeId === 'topik/topik-2-recipe:q53-infographic' && block.payload.payloadVersion === 1) {
      const panels = block.payload.data.panels
      if (Array.isArray(panels)) {
        panels.forEach((panel, idx) => {
          if (panel && typeof panel === 'object' && (panel as { kind?: unknown }).kind === 'chart') {
            check(`${block.blockId}-p${String(idx)}`)
          }
        })
      }
    }
  }
}

export function collectEbookDocumentIds(doc: EbookChapterDocument): Set<string> {
  const ids = new Set<string>()
  visitDocumentIds(doc, (id) => ids.add(id))
  return ids
}

export function checkNoReusedDeletedIds(
  historicalDeletedIds: ReadonlySet<string>,
  nextDoc: EbookChapterDocument,
): string[] {
  const reused = new Set<string>()
  visitDocumentIds(nextDoc, (id) => {
    if (historicalDeletedIds.has(id)) reused.add(id)
  })
  return [...reused].sort()
}
