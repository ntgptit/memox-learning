import '../../../../apps/web/src/index.css'

import { createRoot } from 'react-dom/client'

import {
  BOOK3_ARTIFACT_PAGE,
  BOOK3_ARTIFACT_TRANSLATIONS_VI,
  BOOK456_ARTIFACT_PAGE,
  BOOK456_ARTIFACT_TRANSLATIONS_VI,
  BOOK456_SCHEMA_A_PAGE,
  BOOK456_SCHEMA_A_TRANSLATIONS_VI,
  BOOK456_SCHEMA_B_PAGE,
  BOOK456_SCHEMA_B_TRANSLATIONS_VI,
  KOREAN_GENERAL_UNIT1_DOCUMENT,
  KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI,
} from '../../fixtures/korean-general-book1-unit1.ts'
import { TOPIK_RECIPE_SHOWCASE_DOCUMENT, TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI } from '../../fixtures/topik-recipe-showcase.ts'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../../src/volumes/registry.ts'

import { LAYOUT_ASSETS, LAYOUT_PAGE, LAYOUT_TRANSLATIONS_VI } from './layout-document.ts'
import { SEJONG_LAYOUT_DOCUMENT, SEJONG_LAYOUT_TRANSLATIONS_VI, SEJONG_LAYOUT_WRONG_ANSWERS } from './sejong-layout-document.ts'
import { TOPIK_LAYOUT_ANSWERS, TOPIK_LAYOUT_PAGES } from './topik-layout-pages.ts'

const templateKey = new URLSearchParams(location.search).get('book') ?? 'korean-general/book-1'
const isTopik = templateKey.startsWith('topik/')
const isSejong = templateKey.startsWith('sejong/')
const base = isSejong ? SEJONG_LAYOUT_DOCUMENT : isTopik ? TOPIK_RECIPE_SHOWCASE_DOCUMENT : KOREAN_GENERAL_UNIT1_DOCUMENT
const extraPages = isSejong ? [] : isTopik ? TOPIK_LAYOUT_PAGES : [BOOK3_ARTIFACT_PAGE, BOOK456_SCHEMA_A_PAGE, BOOK456_SCHEMA_B_PAGE, BOOK456_ARTIFACT_PAGE]

const chapter: EbookChapterDocument = {
  ...base,
  templateKey,
  pages: [LAYOUT_PAGE, ...base.pages, ...extraPages].map((page, idx) => ({ ...page, pageOrder: idx + 1 })),
}

const translations = isSejong
  ? { ...SEJONG_LAYOUT_TRANSLATIONS_VI, ...LAYOUT_TRANSLATIONS_VI }
  : isTopik
    ? { ...TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI, ...LAYOUT_TRANSLATIONS_VI }
    : {
        ...KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI,
        ...BOOK3_ARTIFACT_TRANSLATIONS_VI,
        ...BOOK456_SCHEMA_A_TRANSLATIONS_VI,
        ...BOOK456_SCHEMA_B_TRANSLATIONS_VI,
        ...BOOK456_ARTIFACT_TRANSLATIONS_VI,
        ...LAYOUT_TRANSLATIONS_VI,
      }

function picture(assetId: string): string {
  const [width, height] = LAYOUT_ASSETS[assetId] ?? [480, 320]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}"><rect width="100%" height="100%" fill="#9ab"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const ignore = () => undefined

const host: EbookRuntimeHost = {
  sessionContext: { ebookId: 'layout', chapterId: 'layout', revisionId: 'layout' },
  t: (key) => key.split('.').at(-1) ?? key,
  controls: {
    Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
      <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
        {children}
      </button>
    ),
    Input: () => null,
    Textarea: () => null,
  },
  resolveMediaUrl: picture,
  answers: isSejong ? SEJONG_LAYOUT_WRONG_ANSWERS : isTopik ? TOPIK_LAYOUT_ANSWERS : {},
  onAnswerChange: ignore,
  onCheckBlock: ignore,
  onRequestResetBlock: ignore,
  savedVocabKeys: new Set(),
  onOpenVocab: ignore,
  onPlayAudio: ignore,
  audioState: { activeCueId: null, status: 'idle' },
  showTranslation: true,
  translationLang: 'vi',
  translations,
}

async function start(): Promise<void> {
  const root = document.getElementById('root')
  if (root === null) throw new Error('layout guard: #root is missing')
  const parsed = ebookChapterDocumentSchema.parse(chapter)
  const volume = await loadVolumeDefinition(templateKey)
  if (volume === null) throw new Error(`layout guard: unknown volume ${templateKey}`)
  createRoot(root).render(
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-3 px-0 sm:gap-6 sm:px-6 sm:py-6 md:py-8">
      <EbookChapterRenderer document={parsed} host={host} volume={volume} mode="crafted" activePageId={null} />
    </div>,
  )
}

void start()
