import { useState } from 'react'

export function useCardSelection() {
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set())
  return {
    selecting,
    selected,
    start: (cardId?: string) => {
      setSelecting(true)
      if (cardId !== undefined) setSelected(new Set([cardId]))
    },
    stop: () => {
      setSelecting(false)
      setSelected(new Set())
    },
    toggle: (cardId: string) =>
      setSelected((current) => {
        const next = new Set(current)
        if (!next.delete(cardId)) next.add(cardId)
        return next
      }),
    add: (cardIds: Iterable<string>) => setSelected((current) => new Set([...current, ...cardIds])),
    clear: () => setSelected(new Set()),
  }
}

export type CardSelection = ReturnType<typeof useCardSelection>
