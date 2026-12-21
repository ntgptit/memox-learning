import { useEffect, useRef } from 'react'

export function useLoadMoreOnVisible<T extends Element>(enabled: boolean, version: unknown, onVisible: () => void, margin = '600px') {
  const ref = useRef<T | null>(null)
  const callback = useRef(onVisible)
  useEffect(() => {
    callback.current = onVisible
  })
  useEffect(() => {
    if (!enabled) return
    if (typeof IntersectionObserver === 'undefined') {
      callback.current()
      return
    }
    const element = ref.current
    if (element === null) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) callback.current()
    }, { rootMargin: margin })
    observer.observe(element)
    return () => observer.disconnect()
  }, [enabled, version, margin])
  return ref
}
