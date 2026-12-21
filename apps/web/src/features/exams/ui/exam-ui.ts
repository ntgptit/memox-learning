import type { CSSProperties } from 'react'

export type ExamReadStatus = 'loading' | 'error' | 'ready'

export function shareStyle(name: '--fill' | '--at', share: number): CSSProperties {
  return { [name]: `${Math.round(Math.min(1, Math.max(0, share)) * 1000) / 10}%` } as CSSProperties
}

export function formatExamBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
