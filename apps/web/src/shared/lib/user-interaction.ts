export function onUserInteraction(listener: () => void): () => void {
  const visible = () => {
    if (document.visibilityState === 'visible') listener()
  }
  const options = { capture: true, passive: true } as const
  window.addEventListener('pointerdown', listener, options)
  window.addEventListener('keydown', listener, options)
  document.addEventListener('visibilitychange', visible)
  return () => {
    window.removeEventListener('pointerdown', listener, options)
    window.removeEventListener('keydown', listener, options)
    document.removeEventListener('visibilitychange', visible)
  }
}
