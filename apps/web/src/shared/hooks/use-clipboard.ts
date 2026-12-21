import { useCallback, useEffect, useRef, useState } from 'react'

export interface UseClipboardOptions {
  resetAfterMs?: number
}

export interface UseClipboardReturn {
  copy: (text: string) => Promise<boolean>
  isCopied: boolean
}

const DEFAULT_RESET_MS = 2000

function copyWithCommand(text: string): boolean {
  if (typeof document.execCommand !== 'function') return false
  const onCopy = (event: ClipboardEvent) => {
    event.clipboardData?.setData('text/plain', text)
    event.preventDefault()
  }
  window.addEventListener('copy', onCopy)
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    window.removeEventListener('copy', onCopy)
  }
}

function refusedByFrame(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotAllowedError'
}

export async function writeClipboard(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || navigator.clipboard === undefined) return copyWithCommand(text)
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch (error) {
    return refusedByFrame(error) ? copyWithCommand(text) : false
  }
}

export function useClipboard({ resetAfterMs = DEFAULT_RESET_MS }: UseClipboardOptions = {}): UseClipboardReturn {
  const [isCopied, setIsCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = useCallback(
    async (text: string) => {
      const done = await writeClipboard(text)
      clearTimeout(timer.current)
      setIsCopied(done)
      if (done) timer.current = setTimeout(() => setIsCopied(false), resetAfterMs)
      return done
    },
    [resetAfterMs],
  )
  return { copy, isCopied }
}
