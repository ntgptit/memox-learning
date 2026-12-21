export type OptionColumns = 1 | 2 | 4

export const CIRCLED_NUMBERS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'] as const

export const circledNumber = (position: number): string => CIRCLED_NUMBERS[position - 1] ?? String(position)
