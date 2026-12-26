export const SEJONG_PAGE_KINDS = [
  'chapter-opener',
  'unit-opener',
  'vocab',
  'grammar',
  'practice',
  'listening',
  'reading',
  'task',
  'review',
  'front-matter',
  'appendix',
  'extra-grammar',
  'more-practice',
] as const

export type SejongPageKind = (typeof SEJONG_PAGE_KINDS)[number]

export const SEJONG_APPEARANCES = [
  'sj-part-band',
  'sj-topic-tab',
  'sj-grammar-tab',
  'sj-practice-tab',
  'sj-task-tab',
  'sj-opener-list',
  'sj-think',
  'sj-meaning',
  'sj-form',
  'sj-form-table',
  'sj-instruction',
  'sj-expression',
  'sj-grammar-scene',
  'sj-vocab-rows',
  'sj-warmup',
  'sj-listening-scene',
  'sj-transcript',
  'sj-ox',
  'sj-model',
  'sj-review-title',
  'sj-unnumbered',
  'sj-mascot',
  'sj-picture-cards',
  'sj-audio',
  'sj-deco',
  'sj-instr-icon',
  'sj-bank-chips',
  'sj-family-tree',
  'sj-drill-table',
  'sj-ox-cards',
  'sj-question-box',
  'sj-boxed-item',
  'sj-gray-panel',
  'sj-picture-answer',
  'sj-grid-line',
  'sj-photo-below',
  'sj-attention',
  'sj-form-more',
  'sj-match-chain',
  'sj-text-options',
  'sj-listening-scene-round',
  'sj-item-bank',
  'sj-item-bank-color',
  'sj-bank-two-color',
  'sj-grid-letter',
  'sj-question-side',
  'sj-picture-side',
  'sj-options-row',
  'sj-vocab-words',
  'sj-number-tiles',
  'sj-attention-chips',
  'sj-number-boxes',
  'sj-between',
  'sj-expression-above',
  'sj-question-bar',
  'sj-order-pictures',
  'sj-clock-table',
  'sj-day-table',
  'sj-chat',
  'sj-grid-chat',
  'sj-match-many',
  'sj-tip',
  'sj-item-chips',
  'sj-bank-rows',
  'sj-numbered-pictures',
  'sj-arrow-table',
  'sj-picture-strip',
  'sj-choose-boxes',
  'sj-body-map',
  'sj-footnote',
  'sj-order-gallery',
  'sj-order-slots',
  'sj-ox-chips',
  'sj-answer-box',
  'sj-map-options',
  'sj-order-words',
] as const

export type SejongAppearance = (typeof SEJONG_APPEARANCES)[number]

export const SEJONG_FRAME_KINDS = [
  'sj-band',
  'sj-plain',
  'sj-topic-card',
  'sj-grammar-card',
  'sj-task-card',
  'sj-review-sheet',
  'sj-reading-panel',
] as const

export type SejongFrameKind = (typeof SEJONG_FRAME_KINDS)[number]

export const SEJONG_CHAR_GRID_SURFACE = 'sj-char-grid' as const
export const SEJONG_PHONE_VARIANT = 'sj-phone' as const

const PAGE_KIND_SET: ReadonlySet<string> = new Set(SEJONG_PAGE_KINDS)
const APPEARANCE_SET: ReadonlySet<string> = new Set(SEJONG_APPEARANCES)
const FRAME_KIND_SET: ReadonlySet<string> = new Set(SEJONG_FRAME_KINDS)

export function isSejongPageKind(value: string): value is SejongPageKind {
  return PAGE_KIND_SET.has(value)
}

export function isSejongAppearance(value: string): value is SejongAppearance {
  return APPEARANCE_SET.has(value)
}

export function isSejongFrameKind(value: string): value is SejongFrameKind {
  return FRAME_KIND_SET.has(value)
}

export type SejongPartCode = '01' | '02' | '03'

export function sejongPartOfPageKind(pageKind: string): SejongPartCode | undefined {
  if (pageKind === 'vocab' || pageKind === 'grammar' || pageKind === 'practice' || pageKind === 'extra-grammar' || pageKind === 'more-practice') {
    return '01'
  }
  if (pageKind === 'listening' || pageKind === 'reading' || pageKind === 'task') {
    return '02'
  }
  if (pageKind === 'review') {
    return '03'
  }
  return undefined
}
