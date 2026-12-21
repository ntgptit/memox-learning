export const TOPIK_RECIPE_TOKENS = {
  templateKey: 'topik/topik-2-recipe',
  maxPageWidthPx: 860,
  pagePaddingPx: 40,
  sectionGapPx: 24,
  fonts: {
    frame: ['Noto Sans KR Variable', 'Noto Sans KR', 'Be Vietnam Pro', 'sans-serif'],
    exam: ['Noto Serif KR', 'Nanum Myeongjo', 'AppleMyungjo', 'Batang', 'serif'],
  },
  typeScale: {
    chapterNumber: { rem: 4.5, weight: 200 },
    chapterTitle: { rem: 2.25, weight: 700 },
    sectionTitle: { rem: 1.5, weight: 700 },
    itemNumber: { rem: 1.125, weight: 800 },
    examText: { rem: 1, weight: 400 },
    explanation: { rem: 0.875, weight: 400 },
  },
  levelAccent: {
    3: { chapterAccent: 'primary', print: '#464569', band: '#b8bdcd' },
    4: { chapterAccent: 'secondary', print: '#533849', band: '#c8bbcc' },
    5: { chapterAccent: 'tertiary', print: '#5a5a42', band: '#b2c8ac' },
    6: { chapterAccent: null, print: '#705859', band: '#d7beb9' },
  },
} as const
