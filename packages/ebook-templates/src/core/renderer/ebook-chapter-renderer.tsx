import '../styles/primitives.css'

import { memo, startTransition, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'

import { ContentBlockView } from '../blocks/content-blocks.tsx'
import { ExerciseBlockView } from '../blocks/exercise-blocks.tsx'
import { ExerciseSetView } from '../blocks/exercise-set.tsx'
import { PageMaterialsProvider } from '../blocks/page-materials.tsx'
import { localizeExplanation } from '../explanation/localize-explanation.ts'
import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { EbookRenderProvider, useHost, useKit, type EbookChapterMeta } from '../kit/context.tsx'
import type { EbookRenderMode, EbookVolumeDefinition } from '../kit/contract.ts'
import { readingKitFor } from '../kit/reading/index.tsx'
import { collectImplicitArtifactMaterialPairs, collectPageMaterialBlocks, collectReplayCues, isExerciseBlock, translationKey, type EbookBlock, type EbookChapterDocument, type EbookPageModel } from '../schema/index.ts'
import { EvidenceOverlay, StudyGuideProvider, useStudyGuide } from '../study-guide/index.ts'

function BlockView({ block }: { block: EbookBlock }) {
  const studyGuide = useStudyGuide()
  const isProtectedTranscript =
    block.kind === 'custom' && block.payload.customTypeId === 'topik/topik-2-recipe:listening-transcript'
  const isNoteOrAside =
    !isExerciseBlock(block) && (block.region === 'right-col' || block.kind === 'page-note' || isProtectedTranscript)
  const ownerId = isExerciseBlock(block)
    ? block.blockId
    : isNoteOrAside
      ? studyGuide.ownerBlockIdForNote(block.blockId)
      : undefined
  const blockGuideAttr =
    studyGuide.hasStudyGuide && (ownerId !== undefined || isNoteOrAside)
      ? (
          isProtectedTranscript
            ? studyGuide.isProtectedBlockUnlocked(block.blockId) && studyGuide.isNoteGuideVisible(block.blockId)
            : isNoteOrAside
              ? studyGuide.isNoteGuideVisible(block.blockId)
              : studyGuide.isBlockGuideVisible(ownerId)
        )
        ? 'visible'
        : 'hidden'
      : undefined
  const translationPlacement =
    'translationPlacement' in block.payload ? block.payload.translationPlacement : undefined
  const widthPercent =
    'widthPercent' in block.payload ? block.payload.widthPercent : undefined
  const blockColumns =
    block.kind === 'example-box' ? block.payload.columns : undefined
  const widthStyle =
    widthPercent !== undefined ? ({ '--eb-width-pct': `${String(widthPercent)}%` } as CSSProperties) : undefined
  return (
    <div
      data-block={block.blockId}
      data-block-kind={block.kind}
      data-region={block.region}
      data-appearance={block.appearance}
      data-columns={blockColumns !== undefined ? String(blockColumns) : undefined}
      data-translation-placement={translationPlacement}
      data-width-percent={widthPercent !== undefined ? String(widthPercent) : undefined}
      data-study-guide-block={blockGuideAttr}
      style={widthStyle}
    >
      {block.kind === 'exercise-set' ? (
        <ExerciseSetView block={block} />
      ) : isExerciseBlock(block) ? (
        <ExerciseBlockView block={block} />
      ) : (
        <ContentBlockView block={block} />
      )}
    </div>
  )
}

function EbookPageView({
  page,
  runningText,
  pageIndex,
  pageCount,
  showStudyGuide,
}: {
  page: EbookPageModel
  runningText?: string
  pageIndex: number
  pageCount: number
  showStudyGuide?: boolean
}) {
  const { coreKit, strategies } = useKit()
  const host = useHost()
  const pageBodyRef = useRef<HTMLDivElement | null>(null)
  const explicitMaterials = collectPageMaterialBlocks(page)
  const implicitArtifacts = collectImplicitArtifactMaterialPairs(page.blocks)
  const materials = new Map(explicitMaterials)
  for (const [id, block] of implicitArtifacts.materialBlocks) {
    if (!materials.has(id)) materials.set(id, block)
  }
  const visibleBlocks = page.blocks.filter((block) => !materials.has(block.blockId))
  const pageLayout = strategies.pageLayout

  return (
    <div data-page-id={page.pageId} data-page-order={page.pageOrder} data-page-label={page.pageLabel} data-page-kind={page.pageKind}>
      <coreKit.PageFrame
        pageLabel={page.pageLabel}
        side={page.side}
        pageKind={page.pageKind}
        runningText={runningText}
        pageIndex={pageIndex}
        pageCount={pageCount}
      >
        <StudyGuideProvider
          page={page}
          answers={host.answers}
          hideLabel={host.t('ebook.studyGuide.hide')}
          showLabel={host.t('ebook.studyGuide.show')}
          hiddenHint={host.t('ebook.studyGuide.hiddenHint')}
          afterCheckHint={host.t('ebook.studyGuide.afterCheckHint')}
          formatAfterCheckItemHint={(item) => host.t('ebook.studyGuide.afterCheckItemHint', { item })}
          formatAfterCheckProgressHint={(checked, total, remaining) =>
            host.t('ebook.studyGuide.afterCheckProgressHint', { checked, total, remaining })
          }
          controlledVisible={showStudyGuide}
        >
          <div ref={pageBodyRef} className="relative flex flex-col gap-5">
            <PageMaterialsProvider blocks={materials} implicitByExerciseId={implicitArtifacts.materialIdsByExerciseId}>
              <pageLayout.Render
                page={page}
                blocks={visibleBlocks}
                renderBlock={(block) => <BlockView key={block.blockId} block={block} />}
              />
            </PageMaterialsProvider>
            <EvidenceOverlay containerRef={pageBodyRef} />
          </div>
        </StudyGuideProvider>
      </coreKit.PageFrame>
    </div>
  )
}

const MemoEbookPageView = memo(EbookPageView)

export interface EbookChapterRendererProps {
  document: EbookChapterDocument
  host: EbookRuntimeHost
  volume?: EbookVolumeDefinition | null
  mode?: Exclude<EbookRenderMode, 'sheet'>
  activePageId?: string | null
  initialTargetPageId?: string | null
  progressiveMount?: boolean
  fontScale?: number
  showStudyGuide?: boolean
  availableMediaAssetIds?: ReadonlySet<string>
  availableTrackKeys?: ReadonlySet<string>
}

function findChapterMeta(document: EbookChapterDocument, languages: EbookRuntimeHost['explanationLanguages']): EbookChapterMeta | undefined {
  for (const page of document.pages) {
    for (const block of page.blocks) {
      if (block.kind === 'section-heading' && block.payload.level === 1) {
        return { badge: block.payload.badge, title: block.payload.title, titleLang: languages?.get(translationKey.block(block.blockId)) }
      }
    }
  }
  return undefined
}

const PROGRESSIVE_PAGE_THRESHOLD = 16
const PROGRESSIVE_INITIAL_PAGES = 3
const PROGRESSIVE_BATCH_SIZE = 1

function shouldMountProgressively(pageCount: number, activePageId: string | null, override?: boolean): boolean {
  if (activePageId !== null || pageCount <= PROGRESSIVE_PAGE_THRESHOLD) return false
  return override ?? typeof window !== 'undefined'
}

function initialMountedPageCount(pages: readonly EbookPageModel[], progressive: boolean, targetPageId?: string | null): number {
  if (!progressive) return pages.length
  const idx = targetPageId ? pages.findIndex((page) => page.pageId === targetPageId) : -1
  return Math.min(pages.length, Math.max(PROGRESSIVE_INITIAL_PAGES, idx >= 0 ? idx + 1 : PROGRESSIVE_INITIAL_PAGES))
}

/** The chapter with its explanations in the picked language. Answers and scrolling do not run this again. */
function useLocalizedChapter(printed: EbookChapterDocument, host: EbookRuntimeHost): { document: EbookChapterDocument; host: EbookRuntimeHost } {
  const { translations, sourceTranslations, translationLang } = host
  const localized = useMemo(
    () => localizeExplanation(printed, { translations, sourceTranslations, language: translationLang }),
    [printed, translations, sourceTranslations, translationLang],
  )
  const localizedHost = useMemo(
    () =>
      localized.languages === undefined
        ? host
        : {
            ...host,
            translations: localized.translations,
            sourceTranslations: localized.sourceTranslations,
            explanationLanguages: localized.languages,
          },
    [host, localized],
  )
  return { document: localized.document, host: localizedHost }
}

export function EbookChapterRenderer({
  document: printedDocument,
  host: appHost,
  volume = null,
  mode = 'crafted',
  activePageId = null,
  initialTargetPageId = null,
  progressiveMount,
  fontScale = 1,
  showStudyGuide,
  availableMediaAssetIds,
  availableTrackKeys,
}: EbookChapterRendererProps): ReactNode {
  const { document, host } = useLocalizedChapter(printedDocument, appHost)
  const effectiveMode: EbookRenderMode = mode === 'crafted' && volume !== null ? 'crafted' : 'reading'
  const readingKit = useMemo(() => readingKitFor(volume?.kit), [volume?.kit])
  const effectiveKit = effectiveMode === 'crafted' && volume !== null ? volume.kit : readingKit
  const pagesToRender = activePageId ? document.pages.filter((page) => page.pageId === activePageId) : document.pages
  const safeScale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1
  const rootStyle = safeScale === 1 ? undefined : ({ '--eb-font-scale': String(safeScale) } as CSSProperties)
  const pageCount = document.pages.length
  const docIdentity = pagesToRender[0]?.pageId ?? ''
  const progressive = shouldMountProgressively(pagesToRender.length, activePageId, progressiveMount)
  const minInitialCount = initialMountedPageCount(pagesToRender, progressive, initialTargetPageId)
  const currentKey = `${docIdentity}:${String(pagesToRender.length)}`
  const [mountedState, setMountedState] = useState<{ key: string; count: number }>(() => ({
    key: currentKey,
    count: minInitialCount,
  }))
  const mountedCount = !progressive
    ? pagesToRender.length
    : mountedState.key === currentKey
      ? Math.min(pagesToRender.length, Math.max(mountedState.count, minInitialCount))
      : minInitialCount

  useEffect(() => {
    if (!progressive || mountedCount >= pagesToRender.length) return
    let cancelled = false
    let rafId = 0
    let timerId: ReturnType<typeof setTimeout> | null = null
    rafId = window.requestAnimationFrame(() => {
      if (cancelled) return
      timerId = setTimeout(() => {
        if (cancelled) return
        startTransition(() => {
          setMountedState((prev) => {
            const base = prev.key === currentKey ? Math.max(prev.count, minInitialCount) : minInitialCount
            return { key: currentKey, count: Math.min(pagesToRender.length, base + PROGRESSIVE_BATCH_SIZE) }
          })
        })
      }, 16)
    })
    return () => {
      cancelled = true
      window.cancelAnimationFrame(rafId)
      if (timerId !== null) clearTimeout(timerId)
    }
  }, [currentKey, minInitialCount, mountedCount, pagesToRender.length, progressive])

  const replayCues = useMemo(() => collectReplayCues(document), [document])
  const pageIndexById = useMemo(() => {
    const map = new Map<string, number>()
    document.pages.forEach((p, i) => map.set(p.pageId, i))
    return map
  }, [document])

  const chapterMeta = useMemo(() => findChapterMeta(document, host.explanationLanguages), [document, host.explanationLanguages])

  return (
    <div
      dir={document.direction ?? 'ltr'}
      lang={effectiveKit.strategies.text?.rootLang(host.sourceLang)}
      data-ebook-root=""
      data-book={effectiveMode === 'crafted' && volume !== null ? volume.templateKey : undefined}
      data-chapter-accent={document.chapterAccent ?? 'primary'}
      data-ebook-mode={effectiveMode}
      data-wide-tables={effectiveKit.strategies.wideTables?.scroll}
      data-font-scale={safeScale === 1 ? undefined : String(safeScale)}
      style={rootStyle}
      className="flex flex-col gap-8"
    >
      <EbookRenderProvider
        kit={effectiveKit}
        host={host}
        mode={effectiveMode}
        templateKey={volume?.templateKey ?? document.templateKey}
        chapterMeta={chapterMeta}
        customBlockRenderers={volume?.customBlockRenderers}
        availableMediaAssetIds={availableMediaAssetIds}
        availableTrackKeys={availableTrackKeys}
        replayCues={replayCues}
      >
        {pagesToRender.map((page, idx) =>
          idx < mountedCount ? (
            <MemoEbookPageView
              key={page.pageId}
              page={page}
              pageIndex={pageIndexById.get(page.pageId) ?? idx}
              pageCount={pageCount}
              showStudyGuide={showStudyGuide}
              runningText={page.side === 'left' ? document.runningFooter?.left : page.side === 'right' ? document.runningFooter?.right : undefined}
            />
          ) : (
            <div
              key={page.pageId}
              data-page-id={page.pageId}
              data-page-order={page.pageOrder}
              data-page-label={page.pageLabel}
              data-page-kind={page.pageKind}
              data-page-pending="true"
              style={{ minHeight: '960px' }}
            />
          ),
        )}
      </EbookRenderProvider>
    </div>
  )
}
