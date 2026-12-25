export const TEXT_SIZES = ['sm', 'md', 'lg'] as const
export type TextSize = (typeof TEXT_SIZES)[number]

export const DEFAULT_TEXT_SIZE: TextSize = 'md'

export function isTextSize(value: unknown): value is TextSize {
  return typeof value === 'string' && (TEXT_SIZES as readonly string[]).includes(value)
}

export function readTextSize(stored: unknown): unknown {
  return stored === 'xl' ? 'lg' : stored
}

export function applyTextSize(root: HTMLElement, size: TextSize): void {
  root.dataset.textSize = size
}
