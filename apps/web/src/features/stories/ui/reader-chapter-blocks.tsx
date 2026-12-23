import { memo, useEffect, useId, useMemo, useRef, useState } from 'react'

import { useLoadMoreOnVisible } from '@/shared/hooks/use-load-more-on-visible'
import { useT } from '@/shared/hooks/use-t'

import type { StoryBlock } from '../domain/story-blocks'

import { ReaderBlock, type ReaderBlocksProps } from './reader-blocks'

const GROUP_SIZE = 20

const NEAR_MARGIN = '1000px 0px'

const WHOLE_GROUP_PROPS = [
  'lang',
  'translationLang',
  'translationsShown',
  'showParagraphComments',
  'anchorOf',
  'lineHeight',
  'fontFamily',
  'inlineComments',
  'inlineTranslations',
] as const satisfies readonly (keyof ReaderBlocksProps)[]

interface BlockGroup {
  first: boolean
  items: { block: StoryBlock; part: string }[]
}

interface ReaderBlockGroupProps {
  group: BlockGroup
  reader: ReaderBlocksProps
  savedHintId: string
}

function groupsOf(blocks: readonly StoryBlock[]): BlockGroup[] {
  const groups: BlockGroup[] = []
  let paragraphs = 0
  blocks.forEach((block, index) => {
    if (index % GROUP_SIZE === 0) groups.push({ first: index === 0, items: [] })
    if (block.kind === 'text' || block.kind === 'quote') paragraphs += 1
    groups[groups.length - 1]?.items.push({ block, part: `rlay/reader/para${paragraphs <= 1 ? '' : `-${paragraphs}`}` })
  })
  return groups
}

function drawsTheSame(block: StoryBlock, before: ReaderBlocksProps, after: ReaderBlocksProps): boolean {
  if (block.kind === 'image') return before.imageUrls[block.assetId] === after.imageUrls[block.assetId]
  if (block.kind !== 'text' && block.kind !== 'quote') return true
  if (before.shownParagraphs.has(block.id) !== after.shownParagraphs.has(block.id)) return false
  if ((before.counts?.[block.id] ?? 0) !== (after.counts?.[block.id] ?? 0)) return false
  if ((before.selectedId === block.id) !== (after.selectedId === block.id)) return false
  if ((before.highlightId === block.id) !== (after.highlightId === block.id)) return false
  return (block.terms ?? []).every(
    (term) =>
      term.id !== before.activeTermId && term.id !== after.activeTermId && (before.savedTermIds?.has(term.id) ?? false) === (after.savedTermIds?.has(term.id) ?? false),
  )
}

function groupDrawsTheSame(before: ReaderBlockGroupProps, after: ReaderBlockGroupProps): boolean {
  if (before.group !== after.group || before.savedHintId !== after.savedHintId) return false
  if (WHOLE_GROUP_PROPS.some((name) => before.reader[name] !== after.reader[name])) return false
  return after.group.items.every((item) => drawsTheSame(item.block, before.reader, after.reader))
}

const ReaderBlockGroup = memo(function ReaderBlockGroup({ group, reader, savedHintId }: ReaderBlockGroupProps) {
  const [near, setNear] = useState(group.first)
  const ref = useLoadMoreOnVisible<HTMLDivElement>(!near, group, () => setNear(true), NEAR_MARGIN)
  return (
    <div ref={ref} className="flex flex-col gap-2 md:gap-3">
      {group.items.map(({ block, part }) => (
        <ReaderBlock key={block.id} block={block} props={reader} part={part} savedHintId={savedHintId} near={near} />
      ))}
    </div>
  )
}, groupDrawsTheSame)

function useLatestCallbacks({ onToggleParagraph, onOpenComments, onTermOpenChange }: ReaderBlocksProps) {
  const latest = useRef({ onToggleParagraph, onOpenComments, onTermOpenChange })
  useEffect(() => {
    latest.current = { onToggleParagraph, onOpenComments, onTermOpenChange }
  }, [onToggleParagraph, onOpenComments, onTermOpenChange])
  return useMemo(
    (): Pick<ReaderBlocksProps, 'onToggleParagraph' | 'onOpenComments' | 'onTermOpenChange'> => ({
      onToggleParagraph: (blockId) => latest.current.onToggleParagraph(blockId),
      onOpenComments: (blockId) => latest.current.onOpenComments(blockId),
      onTermOpenChange: (blockId, termId, open) => latest.current.onTermOpenChange(blockId, termId, open),
    }),
    [],
  )
}

export function ReaderBlocks(props: ReaderBlocksProps) {
  const t = useT()
  const savedHintId = useId()
  const groups = useMemo(() => groupsOf(props.blocks), [props.blocks])
  const reader = { ...props, ...useLatestCallbacks(props) }
  return (
    <div className="flex flex-col gap-2 md:gap-3">
      <span id={savedHintId} hidden>
        {t('story.term.savedHint')}
      </span>
      {groups.map((group) => (
        <ReaderBlockGroup key={group.items[0]?.block.id} group={group} reader={reader} savedHintId={savedHintId} />
      ))}
    </div>
  )
}
