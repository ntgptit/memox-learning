import { createContext, useContext, useEffect, useState, type Dispatch, type SetStateAction } from 'react'

export interface FrameTitleEntry {
  owner: symbol
  name: string
}

export type FrameTitleSetter = Dispatch<SetStateAction<FrameTitleEntry | undefined>>

export const FrameTitleContext = createContext<FrameTitleSetter | null>(null)

export function useFrameTitleState(): { title: string | undefined; setTitle: FrameTitleSetter } {
  const [entry, setTitle] = useState<FrameTitleEntry | undefined>(undefined)
  return { title: entry?.name, setTitle }
}

export function useFrameTitle(name: string | null | undefined): void {
  const setTitle = useContext(FrameTitleContext)
  const [owner] = useState(() => Symbol('frame-title'))
  const trimmed = name?.trim() ?? ''
  useEffect(() => {
    if (setTitle === null) return
    const takeBack = () => setTitle((current) => (current?.owner === owner ? undefined : current))
    if (trimmed === '') {
      takeBack()
      return
    }
    setTitle({ owner, name: trimmed })
    return takeBack
  }, [setTitle, owner, trimmed])
}
