export const KGIU_FILL_BODY_APPEARANCES = [
  'column-header',
  'columns-2',
  'columns-3',
  'example-first',
  'headlines',
  'passage-box',
  'picture-first',
  'picture-left',
  'picture-right',
] as const

export type KgiuFillBodyAppearance = (typeof KGIU_FILL_BODY_APPEARANCES)[number]

export const KGIU_FILL_ITEM_APPEARANCES = [
  'column-header',
  'columns-2',
  'columns-3',
  'headlines',
  'item-box',
  'item-news',
  'item-source',
  'passage-box',
  'speech-bubble',
  'speech-bubble-arrow',
  'stem-box',
] as const

export type KgiuFillItemAppearance = (typeof KGIU_FILL_ITEM_APPEARANCES)[number]

export const KGIU_GALLERY_APPEARANCES = ['comic-5', 'grid-3', 'grid-4', 'grid-5', 'grid-6', 'sequence-4', 'timeline'] as const

export const KGIU_CUE_TABLE_APPEARANCES = [
  'compare-table',
  'contents',
  'contents-2',
  'forms',
  'irregular-table',
  'label-column',
  'number-table',
  'picture-verbs',
  'rule',
  'sentence',
  'situation-table',
  'split-columns',
  'verb-pairs',
  'voice',
] as const

export const KGIU_DIALOGUE_APPEARANCES = ['translation-box', 'warmup'] as const

export const KGIU_EXAMPLE_BOX_APPEARANCES = ['formula', 'prose', 'warmup', 'word-forms'] as const

export const KGIU_LABELED_DIAGRAM_APPEARANCES = ['numbers', 'overlay', 'overlay-flow-arrow'] as const

export const KGIU_PAGE_NOTE_APPEARANCES = ['erratum', 'prose', 'reference'] as const

export const KGIU_ILLUSTRATION_APPEARANCES = ['flow-arrow'] as const

export const KGIU_READING_PASSAGE_APPEARANCES = ['flow-arrow'] as const

export const KGIU_SECTION_HEADING_APPEARANCES = [
  'column',
  'label-check',
  'label-compare',
  'label-grammar',
  'label-more',
  'label-practice',
  'label-situation',
  'label-talk',
  'question',
  'reference-compare',
  'reference-item',
  'reference-more',
  'reference-title',
  'reference-unit',
  'tab',
  'topic',
  'word-box',
] as const

export const KGIU_CHOICE_APPEARANCES = ['picture-left', 'picture-right'] as const

const FILL_APPEARANCE_LIST: readonly string[] = Array.from(
  new Set<string>([...KGIU_FILL_BODY_APPEARANCES, ...KGIU_FILL_ITEM_APPEARANCES]),
).sort()

export const KGIU_SUPPORTED_APPEARANCES_BY_KIND: Readonly<Record<string, readonly string[]>> = {
  'cue-table': KGIU_CUE_TABLE_APPEARANCES,
  dialogue: KGIU_DIALOGUE_APPEARANCES,
  'example-box': KGIU_EXAMPLE_BOX_APPEARANCES,
  'exercise-choice': KGIU_CHOICE_APPEARANCES,
  'exercise-fill': FILL_APPEARANCE_LIST,
  illustration: KGIU_ILLUSTRATION_APPEARANCES,
  'illustration-gallery': KGIU_GALLERY_APPEARANCES,
  'labeled-diagram': KGIU_LABELED_DIAGRAM_APPEARANCES,
  'page-note': KGIU_PAGE_NOTE_APPEARANCES,
  'reading-passage': KGIU_READING_PASSAGE_APPEARANCES,
  'section-heading': KGIU_SECTION_HEADING_APPEARANCES,
}
