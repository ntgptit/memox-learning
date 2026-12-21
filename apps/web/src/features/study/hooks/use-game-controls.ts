import { useCallback, useEffect, useRef, type RefObject } from 'react'

export function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value)
  useEffect(() => {
    ref.current = value
  }, [value])
  return ref
}

export function useOnceCallback<A extends unknown[]>(callback: (...args: A) => void): (...args: A) => void {
  const latest = useLatest(callback)
  const firedRef = useRef(false)
  return useCallback(
    (...args: A) => {
      if (firedRef.current) return
      firedRef.current = true
      latest.current(...args)
    },
    [latest],
  )
}
