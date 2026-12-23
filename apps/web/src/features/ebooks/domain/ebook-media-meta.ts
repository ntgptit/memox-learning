import type { EbookMediaMeta } from '@memox/ebook-templates/renderer'
import {
  exerciseBlockGroups,
  exerciseBlockItems,
  exerciseSetPartBlocks,
  translationKey,
  type EbookBlock,
  type EbookChapterDocument,
} from '@memox/ebook-templates/schema'

function putMeta(
  map: Map<string, EbookMediaMeta>,
  assetId: string | undefined,
  alt: string | undefined,
): void {
  if (!assetId) return
  const cleanAlt = alt?.trim()
  const existing = map.get(assetId)
  if (!existing) {
    map.set(assetId, cleanAlt ? { alt: cleanAlt } : {})
    return
  }
  if (!existing.alt && cleanAlt) {
    map.set(assetId, { ...existing, alt: cleanAlt })
  }
}

function collectBlockMediaMeta(
  block: EbookBlock,
  translations: Readonly<Record<string, string | undefined>>,
  showTranslation: boolean,
  map: Map<string, EbookMediaMeta>,
): void {
  const blockAltTr = showTranslation ? translations[translationKey.alt(block.blockId)] : undefined
  switch (block.kind) {
    case 'illustration':
    case 'labeled-diagram':
      putMeta(map, block.payload.assetId, blockAltTr ?? block.payload.alt)
      return
    case 'illustration-gallery':
      for (const item of block.payload.items) {
        putMeta(map, item.assetId, item.alt)
      }
      return
    case 'dialogue':
      for (const line of block.payload.lines) {
        if (line.assetId) putMeta(map, line.assetId, line.alt)
      }
      return
    case 'example-box':
      for (const line of block.payload.lines) {
        if (line.assetId) putMeta(map, line.assetId, line.alt)
      }
      return
    case 'speaking-drill':
      if (block.payload.modelAssetId) {
        putMeta(map, block.payload.modelAssetId, block.payload.modelAlt ?? blockAltTr)
      }
      return
    case 'cue-table':
      for (const row of block.payload.rows) {
        for (const cell of row.cells) {
          if (typeof cell === 'string') continue
          if (cell.assetId) putMeta(map, cell.assetId, cell.alt)
          for (const line of cell.lines ?? []) {
            if (line.assetId) putMeta(map, line.assetId, line.alt)
          }
        }
      }
      return
    case 'exercise-fill': {
      for (const group of exerciseBlockGroups(block.payload) ?? []) {
        if (group.assetId) {
          const groupAltTr = showTranslation
            ? translations[translationKey.groupAlt(block.blockId, group.groupId)]
            : undefined
          putMeta(map, group.assetId, groupAltTr ?? group.alt)
        }
      }
      for (const item of exerciseBlockItems(block.payload)) {
        if (item.assetId) putMeta(map, item.assetId, item.alt)
      }
      return
    }
    case 'exercise-choice': {
      for (const group of exerciseBlockGroups(block.payload) ?? []) {
        if (group.assetId) {
          const groupAltTr = showTranslation
            ? translations[translationKey.groupAlt(block.blockId, group.groupId)]
            : undefined
          putMeta(map, group.assetId, groupAltTr ?? group.alt)
        }
      }
      for (const item of exerciseBlockItems(block.payload)) {
        if (item.assetId) putMeta(map, item.assetId, item.alt)
      }
      return
    }
    case 'exercise-match':
      for (const item of block.payload.leftItems) {
        if (item.assetId) putMeta(map, item.assetId, item.alt ?? item.label)
      }
      for (const opt of block.payload.rightOptions) {
        if (opt.assetId) putMeta(map, opt.assetId, opt.alt ?? opt.label)
      }
      return
    case 'exercise-order':
    case 'exercise-write':
      for (const item of exerciseBlockItems(block.payload)) {
        if (item.assetId) putMeta(map, item.assetId, item.alt)
      }
      return
    case 'exercise-set':
      if (block.payload.assetId) {
        putMeta(map, block.payload.assetId, blockAltTr ?? block.payload.alt)
      }
      for (const part of exerciseSetPartBlocks(block)) {
        collectBlockMediaMeta(part, translations, showTranslation, map)
      }
      return
    default:
      return
  }
}

export function buildDocumentMediaMetaResolver(
  document: EbookChapterDocument | null,
  translations: Readonly<Record<string, string | undefined>>,
  showTranslation: boolean,
): (assetId: string) => EbookMediaMeta | undefined {
  if (document === null) return () => undefined
  const map = new Map<string, EbookMediaMeta>()
  for (const page of document.pages) {
    for (const block of page.blocks) {
      collectBlockMediaMeta(block, translations, showTranslation, map)
    }
  }
  return (assetId: string) => map.get(assetId)
}
