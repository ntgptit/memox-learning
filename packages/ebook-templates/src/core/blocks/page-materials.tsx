import { createContext, useContext, type ReactNode } from 'react'

import type { EbookContentBlock } from '../schema/index.ts'
import { ContentBlockView } from './content-blocks.tsx'

interface PageMaterialsState {
  blocks: ReadonlyMap<string, EbookContentBlock>
  implicitByExerciseId: ReadonlyMap<string, readonly string[]>
}

const EMPTY_MATERIALS: PageMaterialsState = {
  blocks: new Map(),
  implicitByExerciseId: new Map(),
}

const PageMaterialsContext = createContext<PageMaterialsState>(EMPTY_MATERIALS)

export function PageMaterialsProvider({
  blocks,
  implicitByExerciseId = EMPTY_MATERIALS.implicitByExerciseId,
  children,
}: {
  blocks: ReadonlyMap<string, EbookContentBlock>
  implicitByExerciseId?: ReadonlyMap<string, readonly string[]>
  children: ReactNode
}): ReactNode {
  return <PageMaterialsContext.Provider value={{ blocks, implicitByExerciseId }}>{children}</PageMaterialsContext.Provider>
}

export function usePageMaterials(): ReadonlyMap<string, EbookContentBlock> {
  return useContext(PageMaterialsContext).blocks
}

export function useImplicitExerciseMaterials(exerciseBlockId: string): readonly string[] | undefined {
  return useContext(PageMaterialsContext).implicitByExerciseId.get(exerciseBlockId)
}

export function ItemMaterials({ ids }: { ids: readonly string[] | undefined }): ReactNode {
  const { blocks } = useContext(PageMaterialsContext)
  const found = (ids ?? []).map((id) => blocks.get(id)).filter((block): block is EbookContentBlock => block !== undefined)
  if (found.length === 0) return null
  return (
    <div data-item-materials="" className="eb-item-materials flex flex-col gap-4">
      {found.map((block) => (
        <div key={block.blockId} data-block={block.blockId} data-block-kind={block.kind} data-material="">
          <ContentBlockView block={block} />
        </div>
      ))}
    </div>
  )
}

export function sourceItemNumber(item: { sourceLabel?: string }, fallback: number | string): number | string {
  const label = item.sourceLabel
  if (label === undefined) return fallback
  return /^\d+$/.test(label) ? Number(label) : label
}
