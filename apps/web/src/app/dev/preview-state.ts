export const PREVIEW_STATES = ['default', 'hover', 'focus', 'active', 'disabled'] as const
export type PreviewState = (typeof PREVIEW_STATES)[number] | 'loading' | 'invalid'

export function previewState(state: PreviewState): { disabled?: boolean; 'data-preview'?: string; 'aria-invalid'?: boolean } {
  if (state === 'disabled') return { disabled: true }
  if (state === 'invalid') return { 'aria-invalid': true }
  if (state === 'hover' || state === 'focus' || state === 'active') return { 'data-preview': state }
  return {}
}
