import { createContext, useContext, type ReactNode } from 'react'

export interface AsideContinuationState {
  readonly inAsideColumn: boolean
  readonly isContinuation: boolean
  readonly noteBlockId?: string
  readonly ownerBlockId?: string
  readonly ownerHasBlockPrompt?: boolean
  readonly desktopCapAbove?: boolean
}

const DEFAULT_STATE: AsideContinuationState = Object.freeze({ inAsideColumn: false, isContinuation: false })

const AsideContinuationContext = createContext<AsideContinuationState>(DEFAULT_STATE)

export function AsideContinuationProvider({
  inAsideColumn,
  isContinuation,
  noteBlockId,
  ownerBlockId,
  ownerHasBlockPrompt,
  desktopCapAbove,
  children,
}: {
  inAsideColumn: boolean
  isContinuation: boolean
  noteBlockId?: string
  ownerBlockId?: string
  ownerHasBlockPrompt?: boolean
  desktopCapAbove?: boolean
  children: ReactNode
}): ReactNode {
  return (
    <AsideContinuationContext.Provider
      value={{ inAsideColumn, isContinuation, noteBlockId, ownerBlockId, ownerHasBlockPrompt, desktopCapAbove }}
    >
      {children}
    </AsideContinuationContext.Provider>
  )
}

export function useAsideContinuation(): AsideContinuationState {
  return useContext(AsideContinuationContext)
}
