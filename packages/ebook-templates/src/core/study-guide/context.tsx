import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

import type { EbookAnswerState } from '../host/runtime-host.ts'
import {
  blockHasEvidenceMarkup,
  checkableBlockItemIds,
  collectImplicitArtifactMaterialPairs,
  collectPageEvidenceAnchors,
  exerciseBlockItems,
  exerciseSetPartBlocks,
  isExerciseBlock,
  type EbookBlock,
  type EbookEvidenceLink,
  type EbookPageModel,
  type EbookStudyGuideMode,
} from '../schema/index.ts'

import { resolveNoteItemOwners, type NoteItemOwner } from './item-ownership.ts'

export interface StudyGuideContextValue {
  hasStudyGuide: boolean
  mode: EbookStudyGuideMode | null
  visible: boolean
  anyUnlocked: boolean
  toggle: () => void
  isBlockGuideVisible: (blockId?: string) => boolean
  isNoteGuideVisible: (noteBlockId: string) => boolean
  isProtectedBlockUnlocked: (blockId: string) => boolean
  ownerBlockIdForNote: (noteBlockId: string) => string | undefined
  activeAnchorId: string | null
  setActiveAnchorId: (anchorId: string | null) => void
  evidenceLinks: readonly EbookEvidenceLink[]
  linksForOption: (itemId: string, optionId: string) => readonly EbookEvidenceLink[]
  hiddenHint: string
  hiddenHintForBlock: (blockId?: string) => string
  hiddenHintForNote: (noteBlockId: string) => string
  isPrimaryMaskedNote: (noteBlockId: string) => boolean
}

const EMPTY_LINKS: readonly EbookEvidenceLink[] = []

const DEFAULT_STUDY_GUIDE: StudyGuideContextValue = {
  hasStudyGuide: false,
  mode: null,
  visible: true,
  anyUnlocked: true,
  toggle: () => undefined,
  isBlockGuideVisible: () => true,
  isNoteGuideVisible: () => true,
  isProtectedBlockUnlocked: () => false,
  ownerBlockIdForNote: () => undefined,
  activeAnchorId: null,
  setActiveAnchorId: () => undefined,
  evidenceLinks: [],
  linksForOption: () => [],
  hiddenHint: '',
  hiddenHintForBlock: () => '',
  hiddenHintForNote: () => '',
  isPrimaryMaskedNote: () => true,
}

const StudyGuideContext = createContext<StudyGuideContextValue>(DEFAULT_STUDY_GUIDE)

export function useStudyGuide(): StudyGuideContextValue {
  return useContext(StudyGuideContext)
}

function blockCanBeChecked(block: EbookBlock): boolean {
  return checkableBlockItemIds(block).length > 0
}

function materialBlockIdsOf(block: EbookBlock): string[] {
  switch (block.kind) {
    case 'exercise-fill':
      return [
        ...(block.payload.materialBlockIds ?? []),
        ...(block.payload.groups ?? []).flatMap((group) => group.materialBlockIds ?? []),
      ]
    case 'exercise-match':
    case 'exercise-order':
      return [...(block.payload.materialBlockIds ?? [])]
    case 'exercise-choice':
      return [...(block.payload.materialBlockIds ?? []), ...exerciseBlockItems(block.payload).flatMap((item) => item.materialBlockIds ?? [])]
    case 'exercise-write':
      return [...(block.payload.materialBlockIds ?? []), ...block.payload.items.flatMap((item) => item.materialBlockIds ?? [])]
    case 'exercise-set':
      return exerciseSetPartBlocks(block).flatMap(materialBlockIdsOf)
    default:
      return []
  }
}

const PROTECTED_TRANSCRIPT_CUSTOM_TYPE_ID = 'topik/topik-2-recipe:listening-transcript'

function isProtectedTranscriptBlock(block: EbookBlock): boolean {
  return block.kind === 'custom' && block.payload.customTypeId === PROTECTED_TRANSCRIPT_CUSTOM_TYPE_ID
}

function buildPageOwnershipMaps(
  blocks: readonly EbookBlock[],
  links: readonly EbookEvidenceLink[],
): {
  noteOwners: Map<string, string>
  noteItemOwners: Map<string, NoteItemOwner>
  anchorOwners: Map<string, string>
  protectedBlockIds: Set<string>
  protectedBlockIdByAnchor: Map<string, string>
} {
  const noteOwners = new Map<string, string>()
  const anchorOwners = new Map<string, string>()
  const materialOwners = new Map<string, string>()
  const anchorsByBlockId = new Map<string, Set<string>>()
  const blockIdByAnchor = new Map<string, string>()
  const protectedBlockIds = new Set<string>()
  const protectedBlockIdByAnchor = new Map<string, string>()

  for (const block of blocks) {
    const blockAnchors = collectPageEvidenceAnchors({ blocks: [block] })
    anchorsByBlockId.set(block.blockId, blockAnchors)
    if (isProtectedTranscriptBlock(block)) {
      protectedBlockIds.add(block.blockId)
    }
    for (const ref of blockAnchors) {
      if (!blockIdByAnchor.has(ref)) blockIdByAnchor.set(ref, block.blockId)
      if (isProtectedTranscriptBlock(block) && !protectedBlockIdByAnchor.has(ref)) {
        protectedBlockIdByAnchor.set(ref, block.blockId)
      }
    }
    for (const matId of materialBlockIdsOf(block)) {
      if (!materialOwners.has(matId)) materialOwners.set(matId, block.blockId)
    }
  }
  const implicitArtifacts = collectImplicitArtifactMaterialPairs(blocks)
  for (const [matId, exId] of implicitArtifacts.ownerByMaterialId) {
    if (!materialOwners.has(matId)) materialOwners.set(matId, exId)
  }

  const positionalOwnerByNoteId = new Map<string, string>()
  const intrinsicOwnerByBlockId = new Map<string, string>()
  const noteOrAsideBlockIds = new Set<string>()
  let lastExerciseBlockId: string | undefined

  for (const block of blocks) {
    if (isExerciseBlock(block)) {
      lastExerciseBlockId = block.blockId
      intrinsicOwnerByBlockId.set(block.blockId, block.blockId)
      continue
    }
    const explicitMaterialOwner = materialOwners.get(block.blockId)
    if (explicitMaterialOwner !== undefined) {
      intrinsicOwnerByBlockId.set(block.blockId, explicitMaterialOwner)
      continue
    }
    if (isProtectedTranscriptBlock(block)) {
      noteOrAsideBlockIds.add(block.blockId)
      if (lastExerciseBlockId !== undefined) {
        positionalOwnerByNoteId.set(block.blockId, lastExerciseBlockId)
      }
      continue
    }
    const isNoteOrAside =
      (block.kind === 'page-note' && block.payload.tone === 'info') || block.region === 'right-col'
    if (isNoteOrAside) {
      noteOrAsideBlockIds.add(block.blockId)
      if (lastExerciseBlockId !== undefined) {
        positionalOwnerByNoteId.set(block.blockId, lastExerciseBlockId)
      }
      continue
    }
    lastExerciseBlockId = undefined
  }

  const linkedExercisesByNoteId = new Map<string, Set<string>>()
  for (const link of links) {
    const endpoints = [link.fromAnchor, ...link.toAnchors]
    const exerciseOwners = new Set<string>()
    const touchedNotes = new Set<string>()
    for (const ref of endpoints) {
      const bid = blockIdByAnchor.get(ref)
      if (bid === undefined) continue
      const intrinsicOwner = intrinsicOwnerByBlockId.get(bid)
      if (intrinsicOwner !== undefined) {
        exerciseOwners.add(intrinsicOwner)
      } else if (noteOrAsideBlockIds.has(bid)) {
        touchedNotes.add(bid)
      }
    }
    if (exerciseOwners.size > 0 && touchedNotes.size > 0) {
      for (const noteId of touchedNotes) {
        const set = linkedExercisesByNoteId.get(noteId) ?? new Set<string>()
        for (const exId of exerciseOwners) set.add(exId)
        linkedExercisesByNoteId.set(noteId, set)
      }
    }
  }

  const resolvedOwnerByBlockId = new Map<string, string>(intrinsicOwnerByBlockId)
  for (const noteId of noteOrAsideBlockIds) {
    const positional = positionalOwnerByNoteId.get(noteId)
    const linked = linkedExercisesByNoteId.get(noteId)
    if (linked !== undefined && linked.size > 0) {
      if (linked.size === 1) {
        const [onlyLinked] = linked
        if (onlyLinked !== undefined && (positional === undefined || positional === onlyLinked)) {
          noteOwners.set(noteId, onlyLinked)
          resolvedOwnerByBlockId.set(noteId, onlyLinked)
        }
      }
      continue
    }
    if (positional !== undefined) {
      noteOwners.set(noteId, positional)
      resolvedOwnerByBlockId.set(noteId, positional)
    }
  }

  for (const block of blocks) {
    const owner = resolvedOwnerByBlockId.get(block.blockId)
    const blockAnchors = anchorsByBlockId.get(block.blockId)
    if (owner === undefined || blockAnchors === undefined) continue
    for (const ref of blockAnchors) {
      if (!anchorOwners.has(ref)) {
        anchorOwners.set(ref, owner)
      }
    }
  }

  const noteItemOwners = resolveNoteItemOwners(blocks, links, noteOwners)
  return { noteOwners, noteItemOwners, anchorOwners, protectedBlockIds, protectedBlockIdByAnchor }
}

export function StudyGuideProvider({
  page,
  answers,
  hideLabel,
  showLabel,
  hiddenHint,
  afterCheckHint,
  formatAfterCheckItemHint,
  formatAfterCheckProgressHint,
  controlledVisible,
  children,
}: {
  page: EbookPageModel
  answers: Readonly<Record<string, EbookAnswerState | undefined>>
  hideLabel: string
  showLabel: string
  hiddenHint: string
  afterCheckHint?: string
  formatAfterCheckItemHint?: (itemLabel: string) => string
  formatAfterCheckProgressHint?: (checked: number, total: number, remaining: number) => string
  controlledVisible?: boolean
  children: ReactNode
}): ReactNode {
  const rawEvidenceLinks = page.evidenceLinks ?? EMPTY_LINKS
  const hasProtectedTranscript = useMemo(
    () => page.blocks.some(isProtectedTranscriptBlock),
    [page.blocks],
  )
  const hasMarkup = useMemo(
    () => rawEvidenceLinks.length > 0 || page.blocks.some(blockHasEvidenceMarkup),
    [rawEvidenceLinks.length, page.blocks],
  )
  const mode: EbookStudyGuideMode | null =
    page.studyGuideMode ?? (hasProtectedTranscript ? 'after-check' : hasMarkup ? 'worked-example' : null)
  const hasStudyGuide = mode !== null

  const [manualOverride, setManualOverride] = useState<boolean | null>(null)
  const [prevAnyChecked, setPrevAnyChecked] = useState(false)
  const [activeAnchorId, setActiveAnchorId] = useState<string | null>(null)

  const checkableBlocks = useMemo(
    () => page.blocks.filter(blockCanBeChecked),
    [page.blocks],
  )
  const checkableBlockIds = useMemo(
    () => new Set(checkableBlocks.map((block) => block.blockId)),
    [checkableBlocks],
  )
  const { noteOwners, noteItemOwners, anchorOwners, protectedBlockIdByAnchor } = useMemo(
    () => buildPageOwnershipMaps(page.blocks, rawEvidenceLinks),
    [page.blocks, rawEvidenceLinks],
  )

  const { checkedBlockIds, checkedItemKeys, blockProgress } = useMemo(() => {
    const blocksSet = new Set<string>()
    const itemsSet = new Set<string>()
    const progress = new Map<string, { checked: number; total: number }>()
    for (const block of checkableBlocks) {
      if (!('exerciseVersion' in block)) continue
      const ids = checkableBlockItemIds(block)
      let count = 0
      for (const itemId of ids) {
        const key = `${block.blockId}:${itemId}`
        const state = answers[key]
        if (
          state !== undefined &&
          state.checked === true &&
          state.outdated !== true &&
          state.exerciseVersion === block.exerciseVersion
        ) {
          itemsSet.add(key)
          count += 1
        }
      }
      progress.set(block.blockId, { checked: count, total: ids.length })
      if (ids.length > 0 && count === ids.length) blocksSet.add(block.blockId)
    }
    return { checkedBlockIds: blocksSet, checkedItemKeys: itemsSet, blockProgress: progress }
  }, [answers, checkableBlocks])

  const anyItemNoteUnlocked = useMemo(() => {
    for (const itemOwner of noteItemOwners.values()) {
      if (checkedItemKeys.has(`${itemOwner.blockId}:${itemOwner.itemId}`)) return true
    }
    return false
  }, [checkedItemKeys, noteItemOwners])

  const allCheckableChecked = checkableBlocks.length > 0 && checkedBlockIds.size === checkableBlocks.length
  const anyChecked = checkedBlockIds.size > 0 || anyItemNoteUnlocked
  const hasNoCheckButtonFallback = mode === 'after-check' && checkableBlocks.length === 0

  if (anyChecked !== prevAnyChecked) {
    setPrevAnyChecked(anyChecked)
    if (mode === 'after-check' && !hasNoCheckButtonFallback && !anyChecked) {
      setManualOverride(null)
    }
  }

  const effectiveOverride =
    mode === 'after-check' && !hasNoCheckButtonFallback && !anyChecked
      ? null
      : controlledVisible !== undefined
        ? controlledVisible
        : manualOverride

  const visible = useMemo(() => {
    if (!hasStudyGuide) return true
    if (mode === 'worked-example') {
      return effectiveOverride ?? true
    }
    if (hasNoCheckButtonFallback) {
      return effectiveOverride ?? false
    }
    if (!anyChecked) {
      return false
    }
    return effectiveOverride ?? true
  }, [anyChecked, effectiveOverride, hasNoCheckButtonFallback, hasStudyGuide, mode])

  const anyUnlocked = useMemo(() => {
    if (!hasStudyGuide) return true
    if (mode === 'worked-example') return true
    if (hasNoCheckButtonFallback) return visible
    return anyChecked
  }, [anyChecked, hasNoCheckButtonFallback, hasStudyGuide, mode, visible])

  const toggle = useCallback(() => {
    setManualOverride((prev) => {
      const current = prev ?? visible
      return !current
    })
  }, [visible])

  const isBlockGuideVisible = useCallback(
    (blockId?: string): boolean => {
      if (!hasStudyGuide) return true
      if (mode === 'worked-example') return visible
      if (hasNoCheckButtonFallback) return visible
      if (blockId !== undefined && checkableBlockIds.has(blockId)) {
        return checkedBlockIds.has(blockId) && visible
      }
      if (blockId !== undefined && checkedBlockIds.has(blockId)) {
        return visible
      }
      return allCheckableChecked && visible
    },
    [allCheckableChecked, checkableBlockIds, checkedBlockIds, hasNoCheckButtonFallback, hasStudyGuide, mode, visible],
  )

  const ownerBlockIdForNote = useCallback(
    (noteBlockId: string) => noteOwners.get(noteBlockId),
    [noteOwners],
  )

  const isNoteGuideVisible = useCallback(
    (noteBlockId: string): boolean => {
      if (!hasStudyGuide) return true
      if (mode === 'worked-example' || hasNoCheckButtonFallback) return visible
      const itemOwner = noteItemOwners.get(noteBlockId)
      if (itemOwner !== undefined) {
        return checkedItemKeys.has(`${itemOwner.blockId}:${itemOwner.itemId}`) && visible
      }
      return isBlockGuideVisible(noteOwners.get(noteBlockId))
    },
    [checkedItemKeys, hasNoCheckButtonFallback, hasStudyGuide, isBlockGuideVisible, mode, noteItemOwners, noteOwners, visible],
  )

  const isProtectedBlockUnlocked = useCallback(
    (blockId: string): boolean => {
      if (checkableBlocks.length === 0) return false
      const itemOwner = noteItemOwners.get(blockId)
      if (itemOwner !== undefined) {
        return checkedItemKeys.has(`${itemOwner.blockId}:${itemOwner.itemId}`)
      }
      const ownerId = noteOwners.get(blockId)
      if (ownerId !== undefined && checkableBlockIds.has(ownerId)) {
        return checkedBlockIds.has(ownerId)
      }
      return allCheckableChecked
    },
    [allCheckableChecked, checkableBlockIds, checkableBlocks.length, checkedBlockIds, checkedItemKeys, noteItemOwners, noteOwners],
  )

  const evidenceLinks = useMemo(() => {
    const linkAllowedForProtected = (link: EbookEvidenceLink): boolean => {
      const endpoints = [link.fromAnchor, ...link.toAnchors]
      for (const ref of endpoints) {
        const protectedId = protectedBlockIdByAnchor.get(ref)
        if (protectedId !== undefined && !isProtectedBlockUnlocked(protectedId)) {
          return false
        }
      }
      return true
    }
    if (!hasStudyGuide || mode === 'worked-example' || hasNoCheckButtonFallback) {
      return visible ? rawEvidenceLinks.filter(linkAllowedForProtected) : EMPTY_LINKS
    }
    if (!visible) return EMPTY_LINKS
    return rawEvidenceLinks.filter((link) => {
      if (!linkAllowedForProtected(link)) return false
      const fromOwner = anchorOwners.get(link.fromAnchor)
      if (!isBlockGuideVisible(fromOwner)) return false
      return link.toAnchors.every((target) => isBlockGuideVisible(anchorOwners.get(target)))
    })
  }, [
    anchorOwners,
    hasNoCheckButtonFallback,
    hasStudyGuide,
    isBlockGuideVisible,
    isProtectedBlockUnlocked,
    mode,
    protectedBlockIdByAnchor,
    rawEvidenceLinks,
    visible,
  ])

  const linksByOptionKey = useMemo(() => {
    const map = new Map<string, EbookEvidenceLink[]>()
    for (const link of evidenceLinks) {
      const key = link.fromAnchor.startsWith('option-end:')
        ? `option:${link.fromAnchor.slice('option-end:'.length)}`
        : link.fromAnchor
      const list = map.get(key)
      if (list) list.push(link)
      else map.set(key, [link])
    }
    return map
  }, [evidenceLinks])

  const hiddenHintForBlock = useCallback(
    (blockId?: string): string => {
      if (mode === 'after-check' && !hasNoCheckButtonFallback) {
        const blockUnlocked =
          blockId !== undefined && checkableBlockIds.has(blockId)
            ? checkedBlockIds.has(blockId)
            : allCheckableChecked
        if (!blockUnlocked) {
          if (blockId !== undefined && formatAfterCheckProgressHint !== undefined) {
            const prog = blockProgress.get(blockId)
            if (prog !== undefined && prog.checked > 0 && prog.checked < prog.total) {
              return formatAfterCheckProgressHint(prog.checked, prog.total, prog.total - prog.checked)
            }
          }
          return afterCheckHint ?? hiddenHint
        }
      }
      return hiddenHint
    },
    [afterCheckHint, allCheckableChecked, blockProgress, checkableBlockIds, checkedBlockIds, formatAfterCheckProgressHint, hasNoCheckButtonFallback, hiddenHint, mode],
  )

  const hiddenHintForNote = useCallback(
    (noteBlockId: string): string => {
      const itemOwner = noteItemOwners.get(noteBlockId)
      const ownerId = itemOwner?.blockId ?? noteOwners.get(noteBlockId)
      if (mode === 'after-check' && !hasNoCheckButtonFallback) {
        if (itemOwner !== undefined) {
          const itemChecked = checkedItemKeys.has(`${itemOwner.blockId}:${itemOwner.itemId}`)
          if (!itemChecked) {
            const prog = blockProgress.get(itemOwner.blockId)
            const isInfoNote = page.blocks.some(
              (block) => block.blockId === noteBlockId && block.kind === 'page-note' && block.payload.tone === 'info',
            )
            if (prog !== undefined && prog.checked > 0 && prog.checked < prog.total) {
              if (isInfoNote && formatAfterCheckProgressHint !== undefined) {
                return formatAfterCheckProgressHint(prog.checked, prog.total, prog.total - prog.checked)
              }
              if (!isInfoNote && formatAfterCheckItemHint !== undefined) {
                return formatAfterCheckItemHint(itemOwner.label)
              }
            }
            return afterCheckHint ?? hiddenHint
          }
          return hiddenHint
        }
      }
      return hiddenHintForBlock(ownerId)
    },
    [
      afterCheckHint,
      blockProgress,
      checkedItemKeys,
      formatAfterCheckItemHint,
      formatAfterCheckProgressHint,
      hasNoCheckButtonFallback,
      hiddenHint,
      hiddenHintForBlock,
      mode,
      noteItemOwners,
      noteOwners,
      page.blocks,
    ],
  )

  const primaryMaskedNoteIds = useMemo(() => {
    const primary = new Set<string>()
    if (!hasStudyGuide) return primary
    const seenOwners = new Set<string>()
    for (const block of page.blocks) {
      if (block.kind !== 'page-note' || block.payload.tone !== 'info') continue
      const isGuideNote = mode === 'after-check' || block.region === 'right-col'
      if (!isGuideNote) continue
      if (isNoteGuideVisible(block.blockId)) continue
      const ownerId = noteOwners.get(block.blockId)
      const key = ownerId ?? '__page__'
      if (!seenOwners.has(key)) {
        seenOwners.add(key)
        primary.add(block.blockId)
      }
    }
    return primary
  }, [hasStudyGuide, isNoteGuideVisible, mode, noteOwners, page.blocks])

  const isPrimaryMaskedNote = useCallback(
    (noteBlockId: string): boolean => !hasStudyGuide || primaryMaskedNoteIds.has(noteBlockId),
    [hasStudyGuide, primaryMaskedNoteIds],
  )

  const value = useMemo<StudyGuideContextValue>(
    () => ({
      hasStudyGuide,
      mode,
      visible,
      anyUnlocked,
      toggle,
      isBlockGuideVisible,
      isNoteGuideVisible,
      isProtectedBlockUnlocked,
      ownerBlockIdForNote,
      activeAnchorId,
      setActiveAnchorId,
      evidenceLinks,
      linksForOption: (itemId: string, optionId: string) => linksByOptionKey.get(`option:${itemId}:${optionId}`) ?? EMPTY_LINKS,
      hiddenHint,
      hiddenHintForBlock,
      hiddenHintForNote,
      isPrimaryMaskedNote,
    }),
    [
      activeAnchorId,
      anyUnlocked,
      evidenceLinks,
      hasStudyGuide,
      hiddenHint,
      hiddenHintForBlock,
      hiddenHintForNote,
      isBlockGuideVisible,
      isNoteGuideVisible,
      isPrimaryMaskedNote,
      isProtectedBlockUnlocked,
      linksByOptionKey,
      mode,
      ownerBlockIdForNote,
      toggle,
      visible,
    ],
  )

  const showToggleButton =
    controlledVisible === undefined &&
    hasStudyGuide &&
    (mode === 'worked-example' || hasNoCheckButtonFallback || anyChecked)

  const pageInlineVisible =
    !hasStudyGuide ||
    (mode === 'worked-example' || hasNoCheckButtonFallback ? visible : allCheckableChecked && visible)

  return (
    <StudyGuideContext.Provider value={value}>
      <div
        data-study-guide={hasStudyGuide ? (pageInlineVisible ? 'visible' : 'hidden') : undefined}
        data-study-guide-mode={mode ?? undefined}
        className="relative flex flex-col gap-5"
      >
        {showToggleButton ? (
          <div data-study-guide-toolbar="" className="-mb-3 flex justify-end sm:-mb-2">
            <button
              type="button"
              aria-pressed={visible}
              onClick={toggle}
              className="eb-study-guide-toggle inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-current opacity-80" />
              <span>{visible ? hideLabel : showLabel}</span>
            </button>
          </div>
        ) : null}
        {children}
      </div>
    </StudyGuideContext.Provider>
  )
}
