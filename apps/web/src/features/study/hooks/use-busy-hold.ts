import { useCallback, useEffect, useRef, useState } from 'react'

export function useBusyHold<T>(live: T): { shown: T; holding: boolean; onBusyChange: (busy: boolean) => void } {
  const [held, setHeld] = useState<{ value: T } | null>(null)
  const latest = useRef(live)
  useEffect(() => {
    latest.current = live
  }, [live])
  const onBusyChange = useCallback((busy: boolean) => setHeld(busy ? { value: latest.current } : null), [])
  return { shown: held === null ? live : held.value, holding: held !== null, onBusyChange }
}
