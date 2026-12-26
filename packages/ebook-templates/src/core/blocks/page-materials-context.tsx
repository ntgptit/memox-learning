import { createContext, useContext, type ReactNode } from 'react'

import type { EbookContentBlock } from '../schema/index.ts'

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
