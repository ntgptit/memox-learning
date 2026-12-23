import type { CSSProperties, ReactNode } from 'react'

import type { EbookBlock } from '../../core/schema/index.ts'

type PageGroupLayout = 'beside-left' | 'beside-right' | 'sentences'

interface PageGroup {
  readonly layout: PageGroupLayout
  readonly cells: readonly (readonly EbookBlock[])[]
  readonly pictureWidthPercent?: number
}

export interface PageGroups {
  readonly groupByLeadId: ReadonlyMap<string, PageGroup>
  readonly followerIds: ReadonlySet<string>
}

function sameFrame(a: EbookBlock, b: EbookBlock): boolean {
  return a.frame?.frameId === b.frame?.frameId && a.frame?.column === b.frame?.column
}

/** One sentence diagram: its table, with the picture printed right above it when there is one. */
function sentenceDiagramAt(blocks: readonly EbookBlock[], start: number): readonly EbookBlock[] | null {
  const first = blocks[start]
  if (first === undefined) return null
  if (first.kind === 'cue-table') return first.appearance === 'sentence' ? [first] : null
  const next = blocks[start + 1]
  if (first.kind !== 'illustration' || next?.kind !== 'cue-table' || next.appearance !== 'sentence') return null
  return sameFrame(first, next) ? [first, next] : null
}

/** Blocks the page prints next to each other: a picture with `besideNext` and its text, and runs of sentence diagrams. */
export function groupPageBlocks(blocks: readonly EbookBlock[]): PageGroups {
  const groupByLeadId = new Map<string, PageGroup>()
  const followerIds = new Set<string>()
  const register = (layout: PageGroupLayout, cells: readonly (readonly EbookBlock[])[], pictureWidthPercent?: number) => {
    const members = cells.flat()
    groupByLeadId.set(members[0]!.blockId, { layout, cells, pictureWidthPercent })
    for (const member of members.slice(1)) followerIds.add(member.blockId)
  }
  let idx = 0
  while (idx < blocks.length) {
    const block = blocks[idx]!
    const next = blocks[idx + 1]
    if (block.kind === 'illustration' && block.payload.besideNext !== undefined && next !== undefined && sameFrame(block, next)) {
      register(`beside-${block.payload.besideNext}`, [[block], [next]], block.payload.widthPercent)
      idx += 2
      continue
    }
    const diagrams: (readonly EbookBlock[])[] = []
    let end = idx
    for (let cell = sentenceDiagramAt(blocks, end); cell !== null; cell = sentenceDiagramAt(blocks, end)) {
      if (!sameFrame(block, cell[0]!)) break
      diagrams.push(cell)
      end += cell.length
    }
    if (diagrams.length > 1) register('sentences', diagrams)
    idx = Math.max(end, idx + 1)
  }
  return { groupByLeadId, followerIds }
}

export function renderGroupedBlock(
  groups: PageGroups,
  block: EbookBlock,
  renderBlock: (block: EbookBlock) => ReactNode,
): ReactNode {
  if (groups.followerIds.has(block.blockId)) return null
  const group = groups.groupByLeadId.get(block.blockId)
  if (group === undefined) return renderBlock(block)
  const pictureColumn =
    group.pictureWidthPercent === undefined ? undefined : ({ '--kgiu-beside-pic': `${String(group.pictureWidthPercent)}%` } as CSSProperties)
  return (
    <div key={block.blockId} data-kgiu-page-group={group.layout} style={pictureColumn}>
      {group.cells.map((cell) => (
        <div key={cell[0]!.blockId} data-page-group-cell="">
          {cell.map((member) => renderBlock(member))}
        </div>
      ))}
    </div>
  )
}
