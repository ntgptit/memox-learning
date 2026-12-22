import '../styles/primitives.css'

import { useRef, type CSSProperties, type ReactNode } from 'react'

import { ContentBlockView } from '../blocks/content-blocks.tsx'
import { ExerciseBlockView } from '../blocks/exercise-blocks.tsx'
import { ExerciseSetView } from '../blocks/exercise-set.tsx'
import { PageMaterialsProvider } from '../blocks/page-materials.tsx'
import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { EbookRenderProvider, useHost, useKit } from '../kit/context.tsx'
import type { EbookRenderMode, EbookVolumeDefinition } from '../kit/contract.ts'
import { fallbackReadingKit } from '../kit/reading/index.tsx'
import { collectImplicitArtifactMaterialPairs, collectPageMaterialBlocks, collectReplayCues, isExerciseBlock, type EbookBlock, type EbookChapterDocument, type EbookPageModel } from '../schema/index.ts'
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
  return (
    <div
      data-block={block.blockId}
      data-block-kind={block.kind}
      data-region={block.region}
      data-appearance={block.appearance}
      data-study-guide-block={blockGuideAttr}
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

export interface EbookChapterRendererProps {
  document: EbookChapterDocument
  host: EbookRuntimeHost
  volume?: EbookVolumeDefinition | null
  mode?: Exclude<EbookRenderMode, 'sheet'>
  activePageId?: string | null
  fontScale?: number
  showStudyGuide?: boolean
  availableMediaAssetIds?: ReadonlySet<string>
  availableTrackKeys?: ReadonlySet<string>
}

export function EbookChapterRenderer({
  document,
  host,
  volume = null,
  mode = 'crafted',
  activePageId = null,
  fontScale = 1,
  showStudyGuide,
  availableMediaAssetIds,
  availableTrackKeys,
}: EbookChapterRendererProps): ReactNode {
  const effectiveMode: EbookRenderMode = mode === 'crafted' && volume !== null ? 'crafted' : 'reading'
  const effectiveKit = effectiveMode === 'crafted' && volume !== null ? volume.kit : fallbackReadingKit
  const pagesToRender = activePageId ? document.pages.filter((page) => page.pageId === activePageId) : document.pages
  const safeScale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1
  const rootStyle = safeScale === 1 ? undefined : ({ '--eb-font-scale': String(safeScale) } as CSSProperties)
  const pageCount = document.pages.length
  let chapterBadge: string | undefined
  let chapterTitle: string | undefined
  for (const page of document.pages) {
    for (const block of page.blocks) {
      if (block.kind === 'section-heading' && block.payload.level === 1) {
        chapterBadge = block.payload.badge
        chapterTitle = block.payload.title
        break
      }
    }
    if (chapterTitle !== undefined) break
  }

  return (
    <div
      dir={document.direction ?? 'ltr'}
      lang={host.sourceLang ?? 'ko'}
      data-ebook-root=""
      data-book={effectiveMode === 'crafted' && volume !== null ? volume.templateKey : undefined}
      data-chapter-accent={document.chapterAccent ?? 'primary'}
      data-ebook-mode={effectiveMode}
      data-font-scale={safeScale === 1 ? undefined : String(safeScale)}
      style={rootStyle}
      className="flex flex-col gap-8"
    >
      <EbookRenderProvider
        kit={effectiveKit}
        host={host}
        mode={effectiveMode}
        templateKey={volume?.templateKey ?? document.templateKey}
        chapterMeta={chapterTitle !== undefined || chapterBadge !== undefined ? { badge: chapterBadge, title: chapterTitle } : undefined}
        customBlockRenderers={volume?.customBlockRenderers}
        availableMediaAssetIds={availableMediaAssetIds}
        availableTrackKeys={availableTrackKeys}
        replayCues={collectReplayCues(document)}
      >
        {pagesToRender.map((page, idx) => (
          <EbookPageView
            key={page.pageId}
            page={page}
            pageIndex={document.pages.indexOf(page) >= 0 ? document.pages.indexOf(page) : idx}
            pageCount={pageCount}
            showStudyGuide={showStudyGuide}
            runningText={page.side === 'left' ? document.runningFooter?.left : page.side === 'right' ? document.runningFooter?.right : undefined}
          />
        ))}
      </EbookRenderProvider>
    </div>
  )
}
