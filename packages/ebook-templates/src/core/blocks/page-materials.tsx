import { createContext, useContext, type CSSProperties, type ReactNode } from 'react'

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
      {found.map((block) => {
        const translationPlacement =
          'translationPlacement' in block.payload ? block.payload.translationPlacement : undefined
        const widthPercent =
          'widthPercent' in block.payload ? block.payload.widthPercent : undefined
        const blockColumns =
          block.kind === 'example-box' ? block.payload.columns : undefined
        const widthStyle =
          widthPercent !== undefined ? ({ '--eb-width-pct': `${String(widthPercent)}%` } as CSSProperties) : undefined
        return (
          <div
            key={block.blockId}
            data-block={block.blockId}
            data-block-kind={block.kind}
            data-appearance={block.appearance}
            data-columns={blockColumns !== undefined ? String(blockColumns) : undefined}
            data-translation-placement={translationPlacement}
            data-width-percent={widthPercent !== undefined ? String(widthPercent) : undefined}
            data-material=""
            style={widthStyle}
          >
            <ContentBlockView block={block} />
          </div>
        )
      })}
    </div>
  )
}

export function sourceItemNumber(item: { sourceLabel?: string }, fallback: number | string): number | string {
  const label = item.sourceLabel
  if (label === undefined) return fallback
  return /^\d+$/.test(label) ? Number(label) : label
}
