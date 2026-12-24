import type { EbookBlock, EbookChapterDocument } from '../../src/core/schema/index.ts'

const entries = (id: string) => [{ vocabId: `${id}-v`, term: '학교' }]
const options = (id: string) => [
  { optionId: `${id}-a`, label: '가' },
  { optionId: `${id}-b`, label: '나' },
]

/** One block of every kind, with every field that prints a text. A new kind does not compile until it is added here. */
export const EVERY_BLOCK_KIND: { [K in EbookBlock['kind']]: Extract<EbookBlock, { kind: K }> } = {
  'section-heading': { blockId: 'sh', kind: 'section-heading', payload: { title: 'T', badge: 'B', level: 2 } },
  'page-note': { blockId: 'pn', kind: 'page-note', payload: { tone: 'info', title: 'T', body: 'B' } },
  divider: { blockId: 'dv', kind: 'divider', payload: { style: 'solid' } },
  'vocab-grid': { blockId: 'vg', kind: 'vocab-grid', payload: { title: 'T', entries: entries('vg') } },
  'vocab-strip': { blockId: 'vs', kind: 'vocab-strip', payload: { title: 'T', entries: entries('vs') } },
  'glossary-box': { blockId: 'gb', kind: 'glossary-box', payload: { title: 'T', entries: entries('gb') } },
  dialogue: {
    blockId: 'dl',
    kind: 'dialogue',
    payload: { title: 'T', speakers: [{ speakerId: 'dl-s', name: '가' }], lines: [{ lineId: 'dl-1', speakerId: 'dl-s', text: 'L' }] },
  },
  'reading-passage': { blockId: 'rp', kind: 'reading-passage', payload: { title: 'T', paragraphs: [{ lineId: 'rp-1', text: 'L' }] } },
  'grammar-box': {
    blockId: 'gr',
    kind: 'grammar-box',
    payload: { title: 'T', pattern: 'N이다', explanation: 'E', examples: [{ lineId: 'gr-1', text: 'L' }] },
  },
  'example-box': { blockId: 'eb', kind: 'example-box', payload: { label: 'B', lines: [{ lineId: 'eb-1', text: 'L' }] } },
  'cue-table': {
    blockId: 'ct',
    kind: 'cue-table',
    payload: {
      caption: 'C',
      badge: 'B',
      footnote: 'F',
      columnGroups: [{ label: 'G', span: 2 }],
      headers: ['H1', 'H2'],
      headerCells: [{ cellId: 'h1', text: 'H1' }, { text: 'H2', lines: [{ lineId: 'ct-h', text: 'L' }] }],
      rows: [
        { lineId: 'ct-r1', group: 'row', cells: [{ cellId: 'c1', text: 'X' }, { text: 'Y', lines: [{ lineId: 'ct-l', text: 'L' }] }] },
        { lineId: 'ct-r2', group: 'row', cells: ['plain', 'plain'] },
      ],
    },
  },
  'hangeul-stroke-table': { blockId: 'hs', kind: 'hangeul-stroke-table', payload: { caption: 'C', rows: [{ glyph: 'ㄱ' }] } },
  'exercise-fill': {
    blockId: 'xf',
    kind: 'exercise-fill',
    exerciseVersion: 1,
    payload: {
      prompt: 'P',
      groups: ['a', 'b'].map((id) => ({
        groupId: `xf-${id}`,
        prompt: 'G',
        assetId: 'pic',
        alt: 'A',
        items: [
          {
            itemId: `xf-${id}1`,
            prompt: 'I',
            segments: [
              { kind: 'text' as const, text: '저는 ' },
              { kind: 'blank' as const, blankId: `xf-${id}-bl`, acceptedAnswers: ['갔어요'] },
            ],
          },
        ],
      })),
    },
  },
  'exercise-choice': {
    blockId: 'xc',
    kind: 'exercise-choice',
    exerciseVersion: 1,
    payload: {
      prompt: 'P',
      groups: ['a', 'b'].map((id) => ({
        groupId: `xc-${id}`,
        prompt: 'G',
        items: [{ itemId: `xc-${id}1`, prompt: 'I', lines: [{ lineId: `xc-${id}-l`, text: 'L' }], options: options(`xc-${id}`), correctOptionIds: [`xc-${id}-a`] }],
      })),
    },
  },
  'exercise-match': {
    blockId: 'xm',
    kind: 'exercise-match',
    exerciseVersion: 1,
    payload: {
      prompt: 'P',
      leftItems: ['1', '2'].map((id) => ({ itemId: `xm-${id}`, label: `하나 ${id}` })),
      rightOptions: ['1', '2'].map((id) => ({ optionId: `xm-o${id}`, label: `둘 ${id}` })),
      pairs: ['1', '2'].map((id) => ({ itemId: `xm-${id}`, optionId: `xm-o${id}` })),
    },
  },
  'exercise-order': {
    blockId: 'xo',
    kind: 'exercise-order',
    exerciseVersion: 1,
    payload: {
      prompt: 'P',
      items: [
        {
          itemId: 'xo-1',
          prompt: 'I',
          tokens: [
            { optionId: 'xo-a', text: '학교에' },
            { optionId: 'xo-b', text: '가요' },
          ],
          correctOrders: [['xo-a', 'xo-b']],
        },
      ],
    },
  },
  'exercise-write': {
    blockId: 'xw',
    kind: 'exercise-write',
    exerciseVersion: 1,
    payload: { prompt: 'P', surface: 'translation', items: [{ itemId: 'xw-1', prompt: 'I' }, { itemId: 'xw-2', translationSource: { languageCode: 'en' } }] },
  },
  'exercise-table': {
    blockId: 'xt',
    kind: 'exercise-table',
    exerciseVersion: 1,
    payload: {
      prompt: 'P',
      headers: ['H1', 'H2'],
      rows: [
        { rowId: 'xt-r1', group: 'row', cells: [{ kind: 'static', text: 'S' }, { kind: 'static', text: 'S' }] },
        { rowId: 'xt-r2', group: 'row', cells: [{ kind: 'static', text: 'S' }, { kind: 'input', itemId: 'xt-1', acceptedAnswers: ['가요'] }] },
      ],
    },
  },
  'exercise-set': {
    blockId: 'xs',
    kind: 'exercise-set',
    exerciseVersion: 1,
    payload: {
      prompt: 'P',
      assetId: 'pic',
      alt: 'A',
      parts: [
        {
          partId: 'xs-p1',
          kind: 'exercise-choice',
          prompt: 'PP',
          payload: { items: [{ itemId: 'xs-1', prompt: 'I', lines: [{ lineId: 'xs-l', text: 'L' }], options: options('xs'), correctOptionIds: ['xs-a'] }] },
        },
        { partId: 'xs-p2', kind: 'exercise-write', prompt: 'PP', payload: { items: [{ itemId: 'xs-2', prompt: 'I' }] } },
      ],
    },
  },
  'speaking-drill': { blockId: 'sd', kind: 'speaking-drill', payload: { prompt: 'P', modelLines: [{ lineId: 'sd-1', text: 'L' }] } },
  'artifact-card': { blockId: 'ac', kind: 'artifact-card', payload: { variant: 'default', title: 'T', lines: [{ lineId: 'ac-1', text: 'L' }] } },
  illustration: { blockId: 'il', kind: 'illustration', payload: { assetId: 'pic', alt: 'A', caption: 'C' } },
  'illustration-gallery': {
    blockId: 'ig',
    kind: 'illustration-gallery',
    payload: { items: [{ itemId: 'ig-1', assetId: 'pic', alt: 'A', caption: 'C' }] },
  },
  'labeled-diagram': {
    blockId: 'ld',
    kind: 'labeled-diagram',
    payload: { assetId: 'pic', alt: 'A', caption: 'C', hotspots: [{ itemId: 'ld-1', label: 'S', x: 1, y: 1 }] },
  },
  chart: {
    blockId: 'ch',
    kind: 'chart',
    fallbackText: 'chart',
    payload: {
      chartType: 'bar',
      title: 'T',
      sourceNote: 'N',
      captionBadge: 'B',
      categories: [{ categoryId: 'c', label: 'C' }],
      series: [{ seriesId: 's', label: 'S', values: [1] }],
    },
  },
  custom: {
    blockId: 'cu',
    kind: 'custom',
    payload: { customTypeId: 'topik/topik-2-recipe:sample', payloadVersion: 1, fallbackText: 'x', data: { title: 'T', turns: ['a'] } },
  },
}

export const EVERY_KIND_DOCUMENT: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'practice', blocks: Object.values(EVERY_BLOCK_KIND) }],
}
