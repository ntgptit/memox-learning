import type { EbookAudioCue } from './audio.ts'
import {
  EXERCISE_TABLE_CHECKED,
  exerciseBlockGroups,
  exerciseBlockItems,
  exerciseFillItemSegments,
  exerciseFillSegmentAnswerId,
  exerciseSetPartBlocks,
  isExerciseFillContextItem,
  type EbookContentBlock,
  type EbookExerciseBlock,
  type ExerciseItemGroup,
} from './blocks.ts'
import { stripInlineEmphasis } from './inline-text.ts'

export type EbookAnswerValue =
  | { kind: 'text'; value: string }
  | { kind: 'choice'; optionIds: readonly string[] }
  | { kind: 'match'; optionId: string | null }
  | { kind: 'order'; optionIds: readonly string[] }

export type EbookItemGradeStatus = 'correct' | 'incorrect' | 'unanswered' | 'draft' | 'unavailable_media'

export interface EbookItemGradeResult {
  itemId: string
  status: EbookItemGradeStatus
  matchedNormalizedForm?: string
}

export interface EbookBlockGradeResult {
  blockId: string
  exerciseVersion: number
  items: EbookItemGradeResult[]
  gradableCount: number
  correctCount: number
  unavailableMediaCount: number
}

export interface GradeOptions {
  availableMediaAssetIds?: ReadonlySet<string>
  availableTrackKeys?: ReadonlySet<string>
  replayCues?: ReadonlyMap<string, EbookAudioCue>
  materialBlocksById?: ReadonlyMap<string, EbookContentBlock>
  parentMissingMedia?: boolean
}

export function normalizeAnswerText(
  input: string,
  options: { caseSensitive?: boolean; ignorePunctuation?: boolean; ignoreWhitespace?: boolean } = {},
): string {
  const { caseSensitive = false, ignorePunctuation = true, ignoreWhitespace = false } = options
  let text = input.normalize('NFC').trim().replace(/\s+/g, ' ')
  if (ignorePunctuation) {
    text = text.replace(/[\p{P}\p{S}]+/gu, '').replace(/\s+/g, ' ').trim()
  }
  if (ignoreWhitespace) {
    text = text.replace(/\s+/g, '')
  }
  if (!caseSensitive) {
    text = text.toLocaleLowerCase()
  }
  return text
}

function evaluateTextAnswer(
  rawValue: string,
  acceptedAnswers: readonly string[],
  options: { caseSensitive: boolean; ignorePunctuation: boolean; ignoreWhitespace: boolean },
): { matched: boolean; matchedNormalizedForm?: string } {
  const strictOpts = { caseSensitive: options.caseSensitive, ignorePunctuation: options.ignorePunctuation, ignoreWhitespace: false }
  const strictCandidate = normalizeAnswerText(rawValue, strictOpts)
  for (const accepted of acceptedAnswers) {
    if (normalizeAnswerText(stripInlineEmphasis(accepted), strictOpts) === strictCandidate) {
      return { matched: true }
    }
  }
  if (!options.ignoreWhitespace) return { matched: false }
  const wsOpts = { ...strictOpts, ignoreWhitespace: true }
  const wsCandidate = normalizeAnswerText(rawValue, wsOpts)
  for (const accepted of acceptedAnswers) {
    const cleanAccepted = stripInlineEmphasis(accepted)
    if (normalizeAnswerText(cleanAccepted, wsOpts) === wsCandidate) {
      return { matched: true, matchedNormalizedForm: cleanAccepted }
    }
  }
  return { matched: false }
}

function hasMissingAsset(
  requiredAssets: readonly (string | null | undefined)[],
  available: ReadonlySet<string> | undefined,
): boolean {
  if (available === undefined) return false
  for (const id of requiredAssets) {
    if (id !== undefined && id !== null && !available.has(id)) return true
  }
  return false
}

function hasMissingTrack(
  requiredTracks: readonly (string | undefined)[],
  available: ReadonlySet<string> | undefined,
): boolean {
  if (available === undefined) return false
  for (const key of requiredTracks) {
    if (key !== undefined && !available.has(key)) return true
  }
  return false
}

function materialMediaOf(
  materialBlockIds: readonly string[] | undefined,
  options: GradeOptions,
): { cues: (EbookAudioCue | undefined)[]; assets: (string | null | undefined)[] } {
  const cues: (EbookAudioCue | undefined)[] = []
  const assets: (string | null | undefined)[] = []
  if (!materialBlockIds || !options.materialBlocksById) return { cues, assets }
  for (const id of materialBlockIds) {
    const block = options.materialBlocksById.get(id)
    if (!block) continue
    switch (block.kind) {
      case 'illustration':
        assets.push(block.payload.assetId)
        break
      case 'illustration-gallery':
        for (const img of block.payload.items) assets.push(img.assetId)
        break
      case 'labeled-diagram':
        assets.push(block.payload.assetId)
        break
      case 'reading-passage':
        cues.push(block.payload.audioCue)
        for (const p of block.payload.paragraphs) {
          cues.push(p.audioCue)
          assets.push(p.avatarAssetId)
        }
        break
      case 'dialogue':
        cues.push(block.payload.audioCue)
        for (const line of block.payload.lines) {
          cues.push(line.audioCue)
          assets.push(line.assetId)
        }
        break
      case 'example-box':
        for (const line of block.payload.lines) {
          cues.push(line.audioCue)
          assets.push(line.assetId)
        }
        break
      case 'artifact-card':
        assets.push(block.payload.avatarAssetId)
        break
      case 'vocab-strip':
        for (const entry of block.payload.entries) {
          assets.push(entry.assetId)
          cues.push(entry.audioCue)
        }
        break
      case 'cue-table':
        cues.push(block.payload.audioCue)
        for (const cell of block.payload.headerCells ?? []) {
          if (typeof cell !== 'string') {
            assets.push(cell.assetId)
            cues.push(cell.audioCue)
            for (const line of cell.lines ?? []) assets.push(line.assetId)
          }
        }
        for (const row of block.payload.rows) {
          for (const cell of row.cells) {
            if (typeof cell !== 'string') {
              assets.push(cell.assetId)
              cues.push(cell.audioCue)
              for (const line of cell.lines ?? []) assets.push(line.assetId)
            }
          }
        }
        break
      case 'speaking-drill':
        assets.push(block.payload.modelAssetId)
        cues.push(block.payload.audioCue)
        break
      default:
        break
    }
  }
  return { cues, assets }
}

function hasMissingCueOrAsset(
  cues: readonly (EbookAudioCue | undefined)[],
  assets: readonly (string | null | undefined)[],
  options: GradeOptions,
): boolean {
  if (options.parentMissingMedia) return true
  const cueAssets = cues.map((cue) => cue?.assetId)
  const cueTracks = cues.map((cue) => cue?.trackKey)
  return (
    hasMissingAsset([...assets, ...cueAssets], options.availableMediaAssetIds) ||
    hasMissingTrack(cueTracks, options.availableTrackKeys)
  )
}

function groupAssetByItem(groups: readonly ExerciseItemGroup[] | undefined): ReadonlyMap<string, string | undefined> {
  const map = new Map<string, string | undefined>()
  for (const group of groups ?? []) {
    for (const itemId of group.itemIds) map.set(itemId, group.assetId)
  }
  return map
}

export interface GradeGuardInput {
  itemId: string
  isContext?: boolean
  missingMedia: boolean
  ungraded: boolean
  isEmpty: boolean
  evaluate: () => boolean | { matched: boolean; matchedNormalizedForm?: string }
}

export function evaluateGradeGuardChain(input: GradeGuardInput): EbookItemGradeResult | null {
  if (input.isContext === true) return null
  if (input.missingMedia) return { itemId: input.itemId, status: 'unavailable_media' }
  if (input.ungraded) return input.isEmpty ? null : { itemId: input.itemId, status: 'draft' }
  if (input.isEmpty) return { itemId: input.itemId, status: 'unanswered' }
  const outcome = input.evaluate()
  if (typeof outcome === 'boolean') {
    return { itemId: input.itemId, status: outcome ? 'correct' : 'incorrect' }
  }
  if (!outcome.matched) return { itemId: input.itemId, status: 'incorrect' }
  return outcome.matchedNormalizedForm !== undefined
    ? { itemId: input.itemId, status: 'correct', matchedNormalizedForm: outcome.matchedNormalizedForm }
    : { itemId: input.itemId, status: 'correct' }
}

function pushGraded(items: EbookItemGradeResult[], input: GradeGuardInput): void {
  const result = evaluateGradeGuardChain(input)
  if (result !== null) items.push(result)
}

export function gradeExerciseBlock(
  block: EbookExerciseBlock,
  answersByItemId: Readonly<Record<string, EbookAnswerValue | undefined>>,
  options: GradeOptions = {},
): EbookBlockGradeResult {
  const items: EbookItemGradeResult[] = []

  switch (block.kind) {
    case 'exercise-fill': {
      const fillGroups = exerciseBlockGroups(block.payload)
      const groupAssets = groupAssetByItem(fillGroups)
      const groupMatMediaByItem = new Map<string, ReturnType<typeof materialMediaOf>>()
      for (const group of fillGroups ?? []) {
        if (group.materialBlockIds === undefined || group.materialBlockIds.length === 0) continue
        const media = materialMediaOf(group.materialBlockIds, options)
        for (const itemId of group.itemIds) groupMatMediaByItem.set(itemId, media)
      }
      const blockMatMedia = materialMediaOf(block.payload.materialBlockIds, options)
      for (const item of exerciseBlockItems(block.payload)) {
        const isContext = isExerciseFillContextItem(item)
        const grpMat = groupMatMediaByItem.get(item.itemId)
        const missingMedia = hasMissingCueOrAsset(
          [block.payload.audioCue, item.audioCue, ...blockMatMedia.cues, ...(grpMat?.cues ?? [])],
          [item.assetId, groupAssets.get(item.itemId), ...blockMatMedia.assets, ...(grpMat?.assets ?? [])],
          options,
        )
        const normOpts = {
          caseSensitive: item.caseSensitive ?? false,
          ignorePunctuation: item.ignorePunctuation ?? true,
          ignoreWhitespace: item.ignoreWhitespace ?? false,
        }
        if (item.segments !== undefined || item.lines !== undefined) {
          for (const segment of exerciseFillItemSegments(item)) {
            if (segment.kind === 'text' || segment.given === true) continue
            if (segment.kind === 'choice') {
              const picked = answersByItemId[segment.choiceId]
              pushGraded(items, {
                itemId: segment.choiceId,
                isContext,
                missingMedia,
                ungraded: false,
                isEmpty: !picked || picked.kind !== 'choice' || picked.optionIds.length === 0,
                evaluate: () =>
                  picked?.kind === 'choice' && picked.optionIds.length === 1 && picked.optionIds[0] === segment.correctOptionId,
              })
              continue
            }
            const answer = answersByItemId[segment.blankId]
            pushGraded(items, {
              itemId: exerciseFillSegmentAnswerId(segment) ?? item.itemId,
              isContext,
              missingMedia,
              ungraded: segment.open === true,
              isEmpty: !answer || answer.kind !== 'text' || answer.value.trim().length === 0,
              evaluate: () => {
                if (!answer || answer.kind !== 'text') return false
                return evaluateTextAnswer(answer.value, segment.acceptedAnswers ?? [], normOpts)
              },
            })
          }
          continue
        }
        const answer = answersByItemId[item.itemId]
        pushGraded(items, {
          itemId: item.itemId,
          isContext,
          missingMedia,
          ungraded: false,
          isEmpty: !answer || answer.kind !== 'text' || answer.value.trim().length === 0,
          evaluate: () => {
            if (!answer || answer.kind !== 'text') return false
            return evaluateTextAnswer(answer.value, item.acceptedAnswers ?? [], normOpts)
          },
        })
      }
      break
    }

    case 'exercise-choice': {
      const groupAssets = groupAssetByItem(exerciseBlockGroups(block.payload))
      const blockMatMedia = materialMediaOf(block.payload.materialBlockIds, options)
      for (const item of exerciseBlockItems(block.payload)) {
        if (item.given === true) continue
        const optionAssets = item.options.flatMap((opt) => [opt.assetId, ...(opt.assetIds ?? [])])
        const matMedia = materialMediaOf(item.materialBlockIds, options)
        const required = [item.assetId, groupAssets.get(item.itemId), ...optionAssets, ...blockMatMedia.assets, ...matMedia.assets]
        const missingMedia = hasMissingCueOrAsset([block.payload.audioCue, item.audioCue, ...blockMatMedia.cues, ...matMedia.cues], required, options)
        const answer = answersByItemId[item.itemId]
        pushGraded(items, {
          itemId: item.itemId,
          missingMedia,
          ungraded: item.ungraded === true,
          isEmpty: !answer || answer.kind !== 'choice' || answer.optionIds.length === 0,
          evaluate: () => {
            if (!answer || answer.kind !== 'choice') return false
            const selected = [...new Set(answer.optionIds)].sort()
            const expected = [...new Set(item.correctOptionIds ?? [])].sort()
            return selected.length === expected.length && selected.every((id, index) => id === expected[index])
          },
        })
      }
      break
    }

    case 'exercise-match': {
      const rightAssets = block.payload.rightOptions.map((opt) => opt.assetId)
      const blockMatMedia = materialMediaOf(block.payload.materialBlockIds, options)
      const pairsByItem = new Map<string, Set<string>>()
      for (const pair of block.payload.pairs) {
        const set = pairsByItem.get(pair.itemId) ?? new Set<string>()
        set.add(pair.optionId)
        pairsByItem.set(pair.itemId, set)
      }
      for (const left of block.payload.leftItems) {
        if (left.given === true) continue
        const missingMedia = hasMissingCueOrAsset(
          [block.payload.audioCue, left.audioCue, ...blockMatMedia.cues],
          [left.assetId, ...rightAssets, ...blockMatMedia.assets],
          options,
        )
        const answer = answersByItemId[left.itemId]
        pushGraded(items, {
          itemId: left.itemId,
          missingMedia,
          ungraded: false,
          isEmpty: !answer || answer.kind !== 'match' || answer.optionId === null || answer.optionId.length === 0,
          evaluate: () => {
            if (!answer || answer.kind !== 'match' || answer.optionId === null) return false
            const validOptions = pairsByItem.get(left.itemId)
            return validOptions !== undefined && validOptions.has(answer.optionId)
          },
        })
      }
      break
    }

    case 'exercise-order': {
      const blockMatMedia = materialMediaOf(block.payload.materialBlockIds, options)
      for (const item of block.payload.items) {
        const tokenAssets = item.tokens.map((token) => token.assetId)
        const missingMedia = hasMissingCueOrAsset(
          [block.payload.audioCue, item.audioCue, ...blockMatMedia.cues],
          [item.assetId, ...tokenAssets, ...blockMatMedia.assets],
          options,
        )
        const answer = answersByItemId[item.itemId]
        pushGraded(items, {
          itemId: item.itemId,
          missingMedia,
          ungraded: false,
          isEmpty: !answer || answer.kind !== 'order' || answer.optionIds.length === 0,
          evaluate: () =>
            answer?.kind === 'order' &&
            item.correctOrders.some(
              (expected) => expected.length === answer.optionIds.length && expected.every((id, idx) => id === answer.optionIds[idx]),
            ),
        })
      }
      break
    }

    case 'exercise-write': {
      const replayTarget = block.payload.replayOf?.blockId
      const replayCue = replayTarget === undefined ? undefined : options.replayCues?.get(replayTarget)
      const blockMatMedia = materialMediaOf(block.payload.materialBlockIds, options)
      for (const item of block.payload.items) {
        const matMedia = materialMediaOf(item.materialBlockIds, options)
        const missingMedia = hasMissingCueOrAsset(
          [block.payload.audioCue, item.audioCue, replayCue, ...blockMatMedia.cues, ...matMedia.cues],
          [item.assetId, ...blockMatMedia.assets, ...matMedia.assets],
          options,
        )
        const answer = answersByItemId[item.itemId]
        pushGraded(items, {
          itemId: item.itemId,
          missingMedia,
          ungraded: true,
          isEmpty: !answer || answer.kind !== 'text' || answer.value.trim().length === 0,
          evaluate: () => false,
        })
      }
      break
    }

    case 'exercise-table': {
      const materials = materialMediaOf(block.payload.materialBlockIds, options)
      const missingMedia = hasMissingCueOrAsset([block.payload.audioCue, ...materials.cues], materials.assets, options)
      for (const row of block.payload.rows) {
        for (const cell of row.cells) {
          if (cell.kind === 'static') continue
          if (cell.kind === 'check') {
            const ticked = answersByItemId[cell.itemId]
            pushGraded(items, {
              itemId: cell.itemId,
              missingMedia,
              ungraded: true,
              isEmpty: !(ticked?.kind === 'choice' && ticked.optionIds.includes(EXERCISE_TABLE_CHECKED)),
              evaluate: () => false,
            })
            continue
          }
          const answer = answersByItemId[cell.itemId]
          const hasAccepted = Boolean(cell.acceptedAnswers && cell.acceptedAnswers.length > 0)
          const normOpts = {
            caseSensitive: cell.caseSensitive ?? false,
            ignorePunctuation: cell.ignorePunctuation ?? true,
            ignoreWhitespace: cell.ignoreWhitespace ?? false,
          }
          pushGraded(items, {
            itemId: cell.itemId,
            missingMedia,
            ungraded: !hasAccepted,
            isEmpty: !answer || answer.kind !== 'text' || answer.value.trim().length === 0,
            evaluate: () => {
              if (!answer || answer.kind !== 'text') return false
              return evaluateTextAnswer(answer.value, cell.acceptedAnswers ?? [], normOpts)
            },
          })
        }
      }
      break
    }

    case 'exercise-set': {
      const materials = materialMediaOf(block.payload.materialBlockIds, options)
      const missingStem = hasMissingCueOrAsset([block.payload.audioCue, ...materials.cues], [block.payload.assetId, ...materials.assets], options)
      const partOptions: GradeOptions = missingStem ? { ...options, parentMissingMedia: true } : options
      for (const part of exerciseSetPartBlocks(block)) {
        for (const item of gradeExerciseBlock(part, answersByItemId, partOptions).items) {
          items.push(item)
        }
      }
      break
    }
  }

  const gradableCount = items.filter((item) => item.status === 'correct' || item.status === 'incorrect' || item.status === 'unanswered').length
  const correctCount = items.filter((item) => item.status === 'correct').length
  const unavailableMediaCount = items.filter((item) => item.status === 'unavailable_media').length

  return {
    blockId: block.blockId,
    exerciseVersion: block.exerciseVersion,
    items,
    gradableCount,
    correctCount,
    unavailableMediaCount,
  }
}

export interface EbookGradableItem {
  blockId: string
  itemId: string
  answerKind: EbookAnswerValue['kind']
  autoGraded: boolean
  referenceAnswer: EbookAnswerValue | null
}

export function extractGradableItems(block: EbookExerciseBlock): EbookGradableItem[] {
  const out: EbookGradableItem[] = []
  const push = (itemId: string, answerKind: EbookAnswerValue['kind'], autoGraded: boolean, referenceAnswer: EbookAnswerValue | null) => {
    out.push({ blockId: block.blockId, itemId, answerKind, autoGraded, referenceAnswer })
  }

  switch (block.kind) {
    case 'exercise-fill':
      for (const item of exerciseBlockItems(block.payload)) {
        if (isExerciseFillContextItem(item)) continue
        if (item.segments !== undefined || item.lines !== undefined) {
          for (const segment of exerciseFillItemSegments(item)) {
            if (segment.kind === 'text' || segment.given === true) continue
            if (segment.kind === 'blank' && segment.open === true) {
              push(
                segment.blankId,
                'text',
                false,
                segment.sampleAnswer === undefined ? null : { kind: 'text', value: stripInlineEmphasis(segment.sampleAnswer) },
              )
            } else if (segment.kind === 'blank') {
              push(segment.blankId, 'text', true, { kind: 'text', value: stripInlineEmphasis(segment.acceptedAnswers?.[0] ?? '') })
            } else if (segment.kind === 'choice') {
              push(segment.choiceId, 'choice', true, { kind: 'choice', optionIds: [segment.correctOptionId] })
            }
          }
          continue
        }
        const first = item.acceptedAnswers?.[0]
        push(item.itemId, 'text', true, first === undefined ? null : { kind: 'text', value: stripInlineEmphasis(first) })
      }
      break
    case 'exercise-choice':
      for (const item of exerciseBlockItems(block.payload)) {
        if (item.given === true) continue
        if (item.ungraded === true || item.correctOptionIds === undefined) push(item.itemId, 'choice', false, null)
        else push(item.itemId, 'choice', true, { kind: 'choice', optionIds: [...item.correctOptionIds] })
      }
      break
    case 'exercise-match': {
      const firstPair = new Map<string, string>()
      for (const pair of block.payload.pairs) {
        if (!firstPair.has(pair.itemId)) firstPair.set(pair.itemId, pair.optionId)
      }
      for (const left of block.payload.leftItems) {
        if (left.given === true) continue
        const optionId = firstPair.get(left.itemId)
        push(left.itemId, 'match', true, optionId === undefined ? null : { kind: 'match', optionId })
      }
      break
    }
    case 'exercise-order':
      for (const item of block.payload.items) {
        const first = item.correctOrders[0]
        push(item.itemId, 'order', true, first === undefined ? null : { kind: 'order', optionIds: [...first] })
      }
      break
    case 'exercise-write':
      for (const item of block.payload.items) {
        push(
          item.itemId,
          'text',
          false,
          item.sampleAnswer === undefined ? null : { kind: 'text', value: stripInlineEmphasis(item.sampleAnswer) },
        )
      }
      break
    case 'exercise-table':
      for (const row of block.payload.rows) {
        for (const cell of row.cells) {
          if (cell.kind === 'check') push(cell.itemId, 'choice', false, null)
          if (cell.kind !== 'input') continue
          const first = cell.acceptedAnswers?.[0]
          push(cell.itemId, 'text', first !== undefined, first === undefined ? null : { kind: 'text', value: stripInlineEmphasis(first) })
        }
      }
      break
    case 'exercise-set':
      for (const part of exerciseSetPartBlocks(block)) out.push(...extractGradableItems(part))
      break
  }

  return out
}

export function exerciseRevealOnCheckIds(block: EbookExerciseBlock): Set<string> {
  const ids = new Set<string>()
  if (block.kind === 'exercise-set') {
    for (const part of exerciseSetPartBlocks(block)) for (const id of exerciseRevealOnCheckIds(part)) ids.add(id)
    return ids
  }
  if (block.kind === 'exercise-write') {
    for (const item of block.payload.items) if (item.sampleAnswer !== undefined) ids.add(item.itemId)
    return ids
  }
  if (block.kind !== 'exercise-fill') return ids
  for (const item of exerciseBlockItems(block.payload)) {
    for (const segment of exerciseFillItemSegments(item)) {
      if (segment.kind === 'blank' && segment.given !== true && segment.open === true && segment.sampleAnswer !== undefined) {
        ids.add(segment.blankId)
      }
    }
  }
  return ids
}
