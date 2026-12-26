import type { CSSProperties, ReactNode } from 'react'

import { explanationLangAttrs, type BilingualParts } from '../explanation/lang-attrs.ts'
import type { DialogueBlockLineView } from '../kit/contract.ts'
import { useEbookRenderContext, useHost, useKit } from '../kit/context.tsx'
import { BookTableGroupLabel, sizeOfTexts, tableColumns, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import {
  cueTableCellText,
  isKnownEbookBlockKind,
  UNSUPPORTED_BLOCK_TYPE_ID,
  assertNever,
  cueTableRowHasCellTranslations,
  resolveCustomBlockRenderer,
  tableRowGroupSpans,
  tableRowSubGroupSpans,
  translationKey,
  type EbookContentBlock,
} from '../schema/index.ts'
import { PrintedRun } from '../explanation/printed-run.tsx'
import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { useAsideContinuation } from '../strategies/aside-context.tsx'
import { useStudyGuide } from '../study-guide/index.ts'
import { ArtifactCardView } from './artifact-card-view.tsx'
import { AudioTrigger, triggerAudioCue } from './audio-trigger.tsx'
import { ChartBlockView } from './chart-block.tsx'
import { renderCueTableCell } from './cue-table-cell.tsx'
import { EbookFlagSvg } from './flags.tsx'
import { GrammarBoxBlock, PageTable, ReadingPassageBlock, VocabGridBlock } from './kit-drawn-blocks.tsx'
import { SpeakingDrillView } from './speaking-drill-view.tsx'
import { bilingualText, explanationAttrs, resolveTranslation, titleTranslation, translationLangOf } from './translation-text.ts'

export { bilingualText, resolveTranslation }

function groupLinesByScene<T extends { lineId: string; assetId?: string; alt?: string; groupStart?: boolean }>(
  lines: readonly T[],
): Array<{ key: string; assetId?: string; alt?: string; groupStart: boolean; lines: T[] }> {
  const scenes: Array<{ key: string; assetId?: string; alt?: string; groupStart: boolean; lines: T[] }> = []
  for (const line of lines) {
    if (line.assetId !== undefined || line.groupStart === true || scenes.length === 0) {
      scenes.push({
        key: line.lineId,
        assetId: line.assetId,
        alt: line.alt,
        groupStart: line.groupStart === true,
        lines: [line],
      })
    } else {
      scenes[scenes.length - 1]!.lines.push(line)
    }
  }
  return scenes
}

function BlockTitleTranslation({ blockId, title, className = '' }: { blockId: string; title: string; className?: string }): ReactNode {
  const host = useHost()
  const text = titleTranslation(host, translationKey.block(blockId), title)
  if (text === undefined) return null
  return (
    <p data-title-translation="" lang={host.translationLang} className={`eb-muted-ink text-pretty text-sm ${className}`}>
      {renderInlineEmphasis(text)}
    </p>
  )
}

function SmallBlockTitle({ blockId, title, className }: { blockId: string; title: string | undefined; className: string }): ReactNode {
  const host = useHost()
  if (!title) return null
  const heading = <h3 {...explanationAttrs(host, translationKey.block(blockId))} className={className}>{renderInlineEmphasis(title)}</h3>
  if (titleTranslation(host, translationKey.block(blockId), title) === undefined) return heading
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {heading}
      <BlockTitleTranslation blockId={blockId} title={title} />
    </div>
  )
}

export function BilingualLine({
  source,
  translated,
  explanationLang,
  translationLang,
  sourceClassName,
}: BilingualParts & {
  translationLang?: string
  sourceClassName: string
}): ReactNode {
  if (!source && !translated) return null
  return (
    <div className="flex flex-col gap-0.5">
      {source ? <p {...explanationLangAttrs(explanationLang)} className={sourceClassName}>{renderInlineEmphasis(source)}</p> : null}
      {translated ? (
        <p lang={translationLang} className="eb-muted-ink max-w-prose text-pretty text-sm">
          {renderInlineEmphasis(translated)}
        </p>
      ) : null}
    </div>
  )
}

function vocabGridClass(kind: 'vocab-grid' | 'vocab-strip' | 'glossary-box', columns?: number): string {
  if (kind === 'vocab-strip') return 'flex flex-wrap gap-2'
  if (kind === 'glossary-box') return 'grid auto-rows-fr grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'
  if (columns === 1) return 'grid auto-rows-fr grid-cols-1 gap-3'
  if (columns === 3) return 'grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'
  if (columns === 4) return 'grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'
  return 'grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2'
}

function UnsupportedBlockNotice({
  fallbackText,
  hasAuthorFallback,
  originalKind,
}: {
  fallbackText: string
  hasAuthorFallback: boolean
  originalKind: unknown
}): ReactNode {
  const { coreKit } = useKit()
  const host = useHost()
  if (typeof originalKind === 'string' && isKnownEbookBlockKind(originalKind)) {
    return (
      <div data-ebook-unsupported-block="" data-ebook-broken-block={originalKind}>
        <coreKit.NoteCallout tone="info" title={host.t('ebook.block.brokenTitle')}>
          <p className="whitespace-pre-line">{host.t('ebook.block.brokenBody')}</p>
        </coreKit.NoteCallout>
      </div>
    )
  }
  return (
    <div data-ebook-unsupported-block="">
      <coreKit.NoteCallout tone="info" title={host.t('ebook.block.unsupportedTitle')}>
        <p className="whitespace-pre-line">{hasAuthorFallback ? renderInlineEmphasis(fallbackText) : host.t('ebook.block.unsupportedBody')}</p>
      </coreKit.NoteCallout>
    </div>
  )
}

/** A picture at least five thirds as tall as it is wide, such as one standing person. */
function mediaShape(meta: { width?: number; height?: number } | undefined): 'tall' | undefined {
  return meta?.width && meta.height && meta.width / meta.height <= 0.6 ? 'tall' : undefined
}

const CAPTION_MARKER = /^[\u2460-\u2473\u24d0-\u24e9]\s*/

export function joinBilingualCaption(source: string | undefined, translated: string | undefined): string | undefined {
  if (!source || !translated) return source ?? translated
  const marker = CAPTION_MARKER.exec(source)?.[0].trim()
  if (marker === undefined || !translated.startsWith(marker)) return `${source} · ${translated}`
  if (source.trim() === marker) return translated
  return `${source} · ${translated.slice(marker.length).trim()}`
}

function captionText(host: EbookRuntimeHost, blockId: string, caption?: string): string | undefined {
  const { source, translated } = bilingualText(host, caption, translationKey.caption(blockId))
  return joinBilingualCaption(source, translated)
}

export function ContentBlockView({ block }: { block: EbookContentBlock }): ReactNode {
  const { coreKit, capabilities, strategies } = useKit()
  const host = useHost()
  const { mode, templateKey, customBlockRenderers } = useEbookRenderContext()
  const aside = useAsideContinuation()
  const studyGuide = useStudyGuide()
  const showTr = host.showTranslation
  const tr = (key: string, source?: string) => resolveTranslation(host, key, source)

  switch (block.kind) {
    case 'section-heading': {
      const headingAudio = block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : undefined
      const badgeParts = block.payload.badge
        ? bilingualText(host, block.payload.badge, translationKey.badge(block.blockId))
        : undefined
      const resolvedBadge = badgeParts
        ? badgeParts.source && badgeParts.translated
          ? `${badgeParts.source} · ${badgeParts.translated}`
          : (badgeParts.source ?? badgeParts.translated)
        : undefined
      const headingLangs = {
        titleLang: host.explanationLanguages?.get(translationKey.block(block.blockId)),
        badgeLang: host.explanationLanguages?.get(translationKey.badge(block.blockId)),
      }
      return block.payload.level === 1 ? (
        <coreKit.ChapterHeader
          title={block.payload.title}
          subtitle={block.payload.subtitle}
          translation={tr(translationKey.block(block.blockId), block.payload.title)}
          badge={resolvedBadge}
          {...headingLangs}
          appearance={block.appearance}
          audioCue={headingAudio}
        />
      ) : (
        <coreKit.SectionHeading
          title={block.payload.title}
          subtitle={block.payload.subtitle}
          translation={tr(translationKey.block(block.blockId), block.payload.title)}
          badge={resolvedBadge}
          {...headingLangs}
          level={block.payload.level ?? 2}
          appearance={block.appearance}
          audioCue={headingAudio}
        />
      )
    }

    case 'page-note': {
      const isStudyGuideNote =
        studyGuide.hasStudyGuide &&
        block.payload.tone === 'info' &&
        (studyGuide.mode === 'after-check' || block.region === 'right-col' || aside.inAsideColumn)
      const guideVisible = !isStudyGuideNote || studyGuide.isNoteGuideVisible(block.blockId)
      const noteTitle = block.payload.title ?? tr(translationKey.block(block.blockId))
      const noteTitleLang = host.explanationLanguages?.get(translationKey.block(block.blockId))
      if (!guideVisible) {
        if (!studyGuide.isPrimaryMaskedNote(block.blockId)) {
          return null
        }
        const hint = studyGuide.hiddenHintForNote(block.blockId)
        return (
          <coreKit.NoteCallout
            tone={block.payload.tone}
            title={noteTitle}
            titleLang={noteTitleLang}
            continuation={block.payload.continuation}
            appearance={block.appearance}
            marker={block.payload.marker}
            level={block.payload.level}
          >
            {hint ? (
              <p data-study-guide-masked="true" className="eb-muted-ink text-xs leading-5">
                {hint}
              </p>
            ) : (
              <span data-study-guide-masked="true" className="sr-only" />
            )}
          </coreKit.NoteCallout>
        )
      }
      const translated = block.payload.body
        ? tr(translationKey.note(block.blockId), block.payload.body)
        : resolveTranslation(host, translationKey.note(block.blockId), undefined, { alwaysShow: true })
      return (
        <coreKit.NoteCallout
          tone={block.payload.tone}
          title={noteTitle}
          titleLang={noteTitleLang}
          titleTranslation={block.payload.tone === 'tip' ? undefined : titleTranslation(host, translationKey.block(block.blockId), block.payload.title)}
          translationLang={host.translationLang}
          body={block.payload.body}
          translation={translated}
          continuation={block.payload.continuation}
          appearance={block.appearance}
          marker={block.payload.marker}
          level={block.payload.level}
          label={block.payload.label}
        >
          {block.payload.body ? (
            <p
              {...explanationAttrs(host, translationKey.note(block.blockId))}
              className={block.payload.body.includes('\n') ? 'max-w-prose whitespace-pre-line text-pretty' : 'max-w-prose text-pretty'}
            >
              {renderInlineEmphasis(block.payload.body)}
            </p>
          ) : null}
          {translated ? (
            <p
              lang={translationLangOf(host, translationKey.note(block.blockId))}
              className={
                block.payload.body
                  ? 'mt-1 max-w-prose whitespace-pre-line text-pretty text-sm text-muted-foreground'
                  : 'max-w-prose whitespace-pre-line text-pretty text-sm text-foreground'
              }
            >
              {renderInlineEmphasis(translated)}
            </p>
          ) : null}
        </coreKit.NoteCallout>
      )
    }

    case 'divider':
      return <hr data-divider-style={block.payload.style} className="my-2 border-border" />

    case 'vocab-grid':
    case 'vocab-strip':
    case 'glossary-box': {
      const columns = block.kind === 'vocab-grid' ? block.payload.columns : undefined
      if (capabilities.VocabGrid) return <VocabGridBlock block={block} columns={columns} Draw={capabilities.VocabGrid} />
      const gridClass = vocabGridClass(block.kind, columns)
      const wrapperClass =
        block.kind === 'glossary-box' && mode === 'crafted'
          ? 'eb-glossary-surface flex flex-col gap-3 rounded-2xl p-4'
          : 'flex flex-col gap-3'
      return (
        <div data-vocab-kind={block.kind} className={wrapperClass}>
          <SmallBlockTitle blockId={block.blockId} title={block.payload.title} className="text-sm font-semibold" />
          <div className={gridClass}>
            {block.payload.entries.map((entry) => {
              const meaning = host.translations[translationKey.vocab(entry.vocabId)]
              const pronunciation = entry.pronunciation ? `[${entry.pronunciation}]` : undefined
              const subtext = [pronunciation, entry.romanization, meaning].filter(Boolean).join(' · ') || undefined
              const imgSrc = entry.assetId ? host.resolveMediaUrl(entry.assetId) : null
              const media = entry.flagCode ? (
                <EbookFlagSvg code={entry.flagCode} />
              ) : imgSrc ? (
                <img src={imgSrc} alt={stripInlineEmphasis(entry.term)} className="size-12 shrink-0 rounded-md object-cover" />
              ) : undefined
              return (
                <div key={entry.vocabId} className="flex h-full items-stretch justify-between gap-2">
                  <div className="flex min-w-0 flex-1">
                    <coreKit.VocabChip
                      term={entry.term}
                      subtext={subtext}
                      media={media}
                      saved={host.savedVocabKeys.has(entry.vocabId)}
                      onSelect={() =>
                        host.onOpenVocab({
                          vocabId: entry.vocabId,
                          term: entry.term,
                          romanization: entry.romanization,
                          meaning,
                          audioCue: entry.audioCue,
                        })
                      }
                    />
                  </div>
                  {entry.audioCue ? (
                    <span className="self-center">
                      <AudioTrigger cue={entry.audioCue} compactIconOnly />
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    case 'dialogue': {
      const speakerMap = new Map(block.payload.speakers.map((s) => [s.speakerId, s.name]))
      const hasHeader = Boolean(block.payload.title || block.payload.audioCue)
      const hasSceneImages = block.payload.lines.some((line) => line.assetId !== undefined)
      const lineViews = block.payload.lines.map((line) => ({
        lineId: line.lineId,
        speaker: speakerMap.get(line.speakerId) ?? line.speakerId,
        text: line.text,
        translation: tr(translationKey.line(line.lineId), line.text),
        groupStart: line.groupStart,
        bubble: line.bubble,
        audioCue: line.audioCue ? <AudioTrigger cue={line.audioCue} /> : undefined,
      }))
      const lineViewById = new Map(lineViews.map((v) => [v.lineId, v]))
      const renderDialogueLine = (
        line: DialogueBlockLineView,
        idx: number,
        opts?: { readonly omitTranslation?: boolean },
      ) => {
        const item = (
          <coreKit.DialogueItem
            key={line.lineId}
            speaker={line.speaker}
            translation={opts?.omitTranslation ? undefined : line.translation}
            translationLang={host.translationLang}
            appearance={block.appearance}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p {...explanationAttrs(host, translationKey.line(line.lineId))} className="whitespace-pre-line text-pretty">{renderInlineEmphasis(line.text)}</p>
              {line.audioCue}
            </div>
          </coreKit.DialogueItem>
        )
        if (!line.groupStart || hasSceneImages) return item
        return (
          <div
            key={line.lineId}
            data-group-start="true"
            className={idx > 0 ? 'mt-2 border-t border-[var(--eb-paper-edge)]/60 pt-3' : undefined}
          >
            {item}
          </div>
        )
      }
      const rawScenes = hasSceneImages ? groupLinesByScene(block.payload.lines) : null
      const sceneViews = rawScenes
        ? rawScenes.map((scene) => ({
            key: scene.key,
            assetId: scene.assetId,
            alt: scene.alt,
            groupStart: scene.groupStart,
            lines: scene.lines.map((l) => lineViewById.get(l.lineId)!),
          }))
        : null
      const renderSceneMedia = (scene: { assetId?: string; alt?: string }): ReactNode => {
        if (!scene.assetId) return null
        const imgSrc = host.resolveMediaUrl(scene.assetId)
        const meta = host.resolveMediaMeta?.(scene.assetId)
        const useMetaAlt = host.showTranslation && Boolean(meta?.alt)
        const rawAlt = useMetaAlt ? meta!.alt! : (scene.alt ?? meta?.alt ?? '')
        const alt = stripInlineEmphasis(rawAlt)
        const aspectStyle = meta?.width && meta?.height ? { aspectRatio: `${String(meta.width)} / ${String(meta.height)}` } : undefined
        if (imgSrc) {
          return <img src={imgSrc} alt={alt} data-media-slot={scene.assetId} className="max-h-48 w-auto shrink-0 rounded-xl object-contain sm:w-44" />
        }
        return (
          <div role="img" aria-label={alt} lang={useMetaAlt ? host.translationLang : undefined} data-media-slot={scene.assetId} style={aspectStyle} className="eb-image-placeholder flex min-h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border p-3 text-center text-xs sm:w-44">
            <span data-slot="placeholder-label" className="line-clamp-4">{renderInlineEmphasis(rawAlt)}</span>
          </div>
        )
      }
      if (capabilities.DialogueBlock !== undefined) {
        return (
          <capabilities.DialogueBlock
            appearance={block.appearance}
            title={block.payload.title}
            audioCue={block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : undefined}
            translationLang={host.translationLang}
            lines={lineViews}
            scenes={sceneViews}
            renderLine={renderDialogueLine}
            renderSceneMedia={renderSceneMedia}
          />
        )
      }
      return (
        <div data-appearance={block.appearance} className="eb-dialogue flex flex-col gap-3">
          {hasHeader ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SmallBlockTitle blockId={block.blockId} title={block.payload.title} className="text-sm font-semibold text-foreground" />
              {block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : null}
            </div>
          ) : null}
          {sceneViews ? (
            <div data-slot="dialogue-body" className="flex flex-col gap-3">
              {sceneViews.map((scene, sceneIdx) => (
                <div
                  key={scene.key}
                  data-line-scene={scene.assetId ? '' : undefined}
                  data-group-start={scene.groupStart ? 'true' : undefined}
                  className={`eb-line-scene flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-4 ${
                    scene.groupStart && sceneIdx > 0 ? 'border-t border-[var(--eb-paper-edge)]/60 pt-3' : ''
                  }`}
                >
                  {renderSceneMedia(scene)}
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    {scene.lines.map((line, idx) => renderDialogueLine(line, idx))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div data-slot="dialogue-body" className="flex flex-col gap-2">
              {lineViews.map((line, idx) => renderDialogueLine(line, idx))}
            </div>
          )}
        </div>
      )
    }

    case 'reading-passage': {
      if (capabilities.ReadingPassage) return <ReadingPassageBlock block={block} Draw={capabilities.ReadingPassage} />
      const hasAnySpeaker = block.payload.paragraphs.some((para) => Boolean(para.speaker))
      const titleTr = titleTranslation(host, translationKey.block(block.blockId), block.payload.title)
      return (
        <article className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {block.payload.title ? <h3 {...explanationAttrs(host, translationKey.block(block.blockId))} data-free-name="" className="text-balance text-base font-semibold text-foreground">{renderInlineEmphasis(block.payload.title)}</h3> : null}
            {block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : null}
          </div>
          {titleTr ? <p lang={host.translationLang} data-title-translation="" className="-mt-3 text-pretty text-sm text-muted-foreground">{renderInlineEmphasis(titleTr)}</p> : null}
          <div data-has-speakers={hasAnySpeaker ? 'true' : undefined} data-paragraph-columns={block.payload.columns} className="eb-reading-paragraphs flex flex-col gap-3">
            {block.payload.paragraphs.map((para) => {
              const translated = tr(translationKey.line(para.lineId), para.text)
              const avatarSrc = para.avatarAssetId ? host.resolveMediaUrl(para.avatarAssetId) : null
              const hasSpeaker = Boolean(para.speaker)
              const bodyNode = (
                <div data-slot="reading-body" className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p {...explanationAttrs(host, translationKey.line(para.lineId))} className="max-w-prose whitespace-pre-line text-pretty text-base leading-relaxed text-foreground">
                      {renderInlineEmphasis(para.text)}
                    </p>
                    {para.audioCue ? <AudioTrigger cue={para.audioCue} /> : null}
                  </div>
                  {translated ? (
                    <p lang={host.translationLang} className="max-w-prose whitespace-pre-line text-pretty text-sm text-muted-foreground">
                      {renderInlineEmphasis(translated)}
                    </p>
                  ) : null}
                </div>
              )
              return (
                <div
                  key={para.lineId}
                  data-paragraph={para.lineId}
                  data-has-speaker={hasSpeaker ? 'true' : undefined}
                  className="flex items-start gap-3"
                >
                  {para.marker !== undefined ? (
                    <span
                      data-paragraph-marker=""
                      className="eb-paragraph-marker mt-0.5 inline-flex h-6 min-w-6 shrink-0 items-center justify-center border px-1 text-sm font-semibold leading-none tabular-nums"
                    >
                      {para.marker}
                    </span>
                  ) : null}
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={stripInlineEmphasis(para.speaker) ?? ''}
                      className="mt-0.5 size-10 shrink-0 rounded-full border border-border object-cover"
                    />
                  ) : null}
                  <div data-slot="reading-content" className="flex min-w-0 flex-1 flex-col gap-1">
                    {para.speaker ? (
                      <span data-slot="reading-speaker" className="text-sm font-bold text-foreground">
                        {renderInlineEmphasis(para.speaker)}
                      </span>
                    ) : null}
                    {bodyNode}
                  </div>
                </div>
              )
            })}
          </div>
        </article>
      )
    }

    case 'grammar-box': {
      if (capabilities.GrammarBox) return <GrammarBoxBlock block={block} Draw={capabilities.GrammarBox} />
      const explainSource = block.payload.explanation
      const explainTranslated = resolveTranslation(host, translationKey.explain(block.blockId), explainSource)
      const rawTitle = block.payload.title.replace(/^[•·●]\s*/, '').trim()
      return (
        <section data-grammar-box={block.blockId} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span aria-hidden="true" className="eb-grammar-dot size-2.5 shrink-0 rounded-full" />
            <h3 {...explanationAttrs(host, translationKey.block(block.blockId))} className="eb-accent-ink text-lg font-extrabold tracking-tight">
              {renderInlineEmphasis(rawTitle || block.payload.title)}
            </h3>
            {block.payload.pattern ? (
              <span className="eb-grammar-pattern inline-flex items-center rounded-md border px-2.5 py-0.5 text-sm font-semibold">
                {renderInlineEmphasis(block.payload.pattern)}
              </span>
            ) : null}
          </div>
          <BlockTitleTranslation blockId={block.blockId} title={block.payload.title} className="-mt-2 sm:pl-5" />
          {explainSource ? (
            <p {...explanationAttrs(host, translationKey.explain(block.blockId))} className="max-w-prose text-pretty text-sm leading-relaxed text-[var(--eb-ink)] sm:pl-5">
              {renderInlineEmphasis(explainSource)}
            </p>
          ) : null}
          {explainTranslated ? (
            <p lang={host.translationLang} className="eb-muted-ink max-w-prose text-pretty text-sm leading-relaxed sm:pl-5">
              {renderInlineEmphasis(explainTranslated)}
            </p>
          ) : null}
          {block.payload.tableBlockId ? <PageTable id={block.payload.tableBlockId} className="sm:ml-5" /> : null}
          {block.payload.examples.length > 0 && !block.payload.examplesOnNextPage ? (
            <div className="eb-soft-panel flex flex-col gap-2 rounded-xl px-4 py-3.5 sm:ml-5 sm:px-5 sm:py-4">
              {block.payload.examples.map((ex) => {
                const translated = tr(translationKey.line(ex.lineId), ex.text)
                return (
                  <div
                    key={ex.lineId}
                    className="grid grid-cols-1 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-baseline sm:gap-x-6"
                  >
                    <span className="text-base font-medium leading-relaxed text-[var(--eb-ink)]">
                      {ex.speaker ? <strong className="mr-2 font-semibold">{renderInlineEmphasis(ex.speaker)}:</strong> : null}
                      <PrintedRun explanationLang={host.explanationLanguages?.get(translationKey.line(ex.lineId))}>{renderInlineEmphasis(ex.text)}</PrintedRun>
                    </span>
                    <div className="flex items-center gap-2">
                      {translated ? (
                        <span lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">
                          {renderInlineEmphasis(translated)}
                        </span>
                      ) : null}
                      {ex.audioCue ? <AudioTrigger cue={ex.audioCue} /> : null}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : null}
        </section>
      )
    }

    case 'example-box': {
      const variant = block.payload.variant ?? 'default'
      const renderLine = (
        line: (typeof block.payload.lines)[number],
        prefixIndentByLineId?: ReadonlyMap<string, string>,
      ) => {
        const translated = tr(translationKey.line(line.lineId), line.text)
        const callout = line.role === 'callout'
        const caption = line.role === 'caption'
        const wfIndent = prefixIndentByLineId?.get(line.lineId)
        if (variant === 'ordering' && !callout && !caption) {
          return (
            <div key={line.lineId} className="eb-example-line flex flex-col gap-0.5">
              <div className="eb-example-line-source flex items-start gap-2 text-base text-foreground">
                {line.speaker ? <span className="shrink-0 font-medium">{renderInlineEmphasis(line.speaker)}</span> : null}
                <p {...explanationAttrs(host, translationKey.line(line.lineId))} data-slot="source-text" className="min-w-0 flex-1 whitespace-pre-line text-pretty">{renderInlineEmphasis(line.text)}</p>
                {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
              </div>
              {translated ? (
                <span lang={host.translationLang} className="eb-example-line-translation pl-7 text-pretty text-sm text-muted-foreground">
                  {renderInlineEmphasis(translated)}
                </span>
              ) : null}
            </div>
          )
        }
        if (variant === 'spiral-outline' && !callout && !caption) {
          return (
            <div key={line.lineId} className="eb-example-line flex flex-col gap-0.5">
              {line.speaker ? <p className="font-semibold text-foreground">{renderInlineEmphasis(line.speaker)}</p> : null}
              <div className="eb-example-line-source flex flex-wrap items-start justify-between gap-2 pl-3 text-sm text-foreground sm:pl-4">
                <p {...explanationAttrs(host, translationKey.line(line.lineId))} data-slot="source-text" className="whitespace-pre-line text-pretty">{renderInlineEmphasis(line.text)}</p>
                {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
              </div>
              {translated ? (
                <span lang={host.translationLang} className="eb-example-line-translation pl-3 text-pretty text-sm text-muted-foreground sm:pl-4">
                  {renderInlineEmphasis(translated)}
                </span>
              ) : null}
            </div>
          )
        }
        return (
          <div
            key={line.lineId}
            data-line-role={line.role}
            data-line-speaker={line.speaker ? 'true' : undefined}
            data-line-prefix={/^\s*[→=]/.test(line.text) ? 'arrow' : undefined}
            data-line-bullet={line.bullet === false ? 'none' : undefined}
            className={callout || caption ? 'eb-example-line flex flex-col items-center gap-0.5 text-center' : 'eb-example-line flex flex-col gap-0.5'}
          >
            <div
              className={
                callout
                  ? 'eb-example-line-source eb-callout-ink flex flex-wrap items-center justify-center gap-2 text-xl font-bold'
                  : caption
                    ? 'eb-example-line-source flex flex-wrap items-center justify-center gap-2 text-base text-foreground'
                    : 'eb-example-line-source flex flex-wrap items-center justify-between gap-2 text-sm text-foreground'
              }
            >
              <p {...explanationAttrs(host, translationKey.line(line.lineId))} data-slot="source-text" className="whitespace-pre-line text-pretty">
                {wfIndent ? (
                  <span aria-hidden="true" data-wf-indent="" className="invisible select-none">
                    {renderInlineEmphasis(wfIndent)}
                  </span>
                ) : null}
                {line.speaker ? (
                  <strong data-example-speaker="" className="mr-2 font-semibold">
                    {renderInlineEmphasis(line.speaker)}
                    <span data-speaker-colon="">:</span>
                  </strong>
                ) : null}
                {line.speaker ? <span data-line-text="">{renderInlineEmphasis(line.text)}</span> : renderInlineEmphasis(line.text)}
              </p>
              {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
            </div>
            {translated ? (
              <span lang={host.translationLang} className="eb-example-line-translation text-pretty text-sm text-muted-foreground">
                {renderInlineEmphasis(translated)}
              </span>
            ) : null}
          </div>
        )
      }
      const framed = block.payload.lines.filter((line) => line.role !== 'caption')
      const captions = block.payload.lines.filter((line) => line.role === 'caption')
      const labelParts = block.payload.label
        ? bilingualText(host, block.payload.label, translationKey.label(block.blockId))
        : undefined
      const explicitLabel =
        labelParts !== undefined
          ? labelParts.source && labelParts.translated
            ? `${labelParts.source} · ${labelParts.translated}`
            : (labelParts.source ?? labelParts.translated)
          : undefined
      const defaultLabel = variant === 'ordering' ? undefined : host.t('ebook.example.defaultLabel')
      const hasFramedScenes = framed.some((line) => line.assetId !== undefined)
      const renderFramedBody = (opts?: {
        readonly prefixIndentByLineId?: ReadonlyMap<string, string>
        readonly splitClusters?: boolean
      }) => {
        if (hasFramedScenes) {
          return (
            <div className="flex flex-col gap-3">
              {groupLinesByScene(framed).map((scene, sceneIdx) => {
                const imgSrc = scene.assetId ? host.resolveMediaUrl(scene.assetId) : null
                const meta = scene.assetId ? host.resolveMediaMeta?.(scene.assetId) : undefined
                const useMetaAlt = host.showTranslation && Boolean(meta?.alt)
                const rawAlt = useMetaAlt ? meta!.alt! : (scene.alt ?? meta?.alt ?? '')
                const alt = stripInlineEmphasis(rawAlt)
                const aspectStyle =
                  meta?.width && meta?.height
                    ? { aspectRatio: `${String(meta.width)} / ${String(meta.height)}` }
                    : undefined
                return (
                  <div key={scene.key} data-line-scene={scene.assetId ? '' : undefined} data-group-start={scene.groupStart ? 'true' : undefined} className={`eb-line-scene flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-4 ${scene.groupStart && sceneIdx > 0 ? 'border-t border-[var(--eb-paper-edge)]/60 pt-3' : ''}`}>
                    {scene.assetId ? (
                      imgSrc ? (
                        <img src={imgSrc} alt={alt} data-media-slot={scene.assetId} data-media-shape={mediaShape(meta)} className="max-h-48 w-auto shrink-0 rounded-xl object-contain sm:w-44" />
                      ) : (
                        <div role="img" aria-label={alt} lang={useMetaAlt ? host.translationLang : undefined} data-media-slot={scene.assetId} data-media-shape={mediaShape(meta)} style={aspectStyle} className="eb-image-placeholder flex min-h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border p-3 text-center text-xs sm:w-44">
                          <span data-slot="placeholder-label" className="line-clamp-4">{renderInlineEmphasis(rawAlt)}</span>
                        </div>
                      )
                    ) : null}
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      {scene.lines.map((line) => renderLine(line, opts?.prefixIndentByLineId))}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        }
        const lineColumns = [...new Set(framed.flatMap((line) => line.column ?? []))].sort((a, b) => a - b)
        if (lineColumns.length > 0) {
          const perColumn = lineColumns.map((column) => framed.filter((line) => line.column === column))
          const gridVars = { '--eb-example-cols': block.payload.columns, '--eb-example-rows': Math.max(...perColumn.map((lines) => lines.length)) } as CSSProperties
          return (
            <div data-example-columns="" style={gridVars}>
              {perColumn.map((lines, idx) => (
                <div key={lines[0]!.lineId} data-example-column={lineColumns[idx]}>
                  {lines.map((line) => renderLine(line, opts?.prefixIndentByLineId))}
                </div>
              ))}
            </div>
          )
        }
        if (opts?.splitClusters === true) {
          const clusters: (typeof framed)[] = []
          for (const line of framed) {
            if (clusters.length === 0 || line.groupStart) clusters.push([line])
            else clusters[clusters.length - 1]!.push(line)
          }
          const groupDialogueUnits = (lines: typeof framed): Array<typeof framed> | null => {
            if (!lines.some((l) => l.speaker !== undefined)) return null
            const firstSpeaker = lines[0]?.speaker?.trim()
            if (firstSpeaker !== '가') return null
            // Detect row-major interleaved [가1, 가2, ..., 나1, 나2, ...] and de-interleave into [[가1, 나1], [가2, 나2]]
            let leadingGa = 0
            while (leadingGa < lines.length && lines[leadingGa]!.speaker?.trim() === '가') leadingGa += 1
            if (leadingGa >= 2 && lines.length === leadingGa * 2 && lines.slice(leadingGa).every((l) => l.speaker?.trim() !== '가')) {
              return Array.from({ length: leadingGa }, (_, i) => [lines[i]!, lines[leadingGa + i]!])
            }
            const units: Array<typeof framed> = []
            for (const line of lines) {
              if (units.length === 0 || line.speaker?.trim() === '가') units.push([line])
              else units[units.length - 1]!.push(line)
            }
            return units.length >= 2 ? units : null
          }
          return clusters.map((cluster, clusterIdx) => {
            const dialogueUnits = groupDialogueUnits(cluster)
            return (
              <div
                key={cluster[0]!.lineId}
                data-example-cluster="true"
                className={clusterIdx > 0 ? 'mt-2 border-t border-[var(--eb-paper-edge)]/60 pt-3' : undefined}
              >
                {dialogueUnits
                  ? dialogueUnits.map((unit) => (
                      <div key={unit[0]!.lineId} data-example-dialogue="true" className="flex min-w-0 flex-col gap-1">
                        {unit.map((line) => renderLine(line, opts.prefixIndentByLineId))}
                      </div>
                    ))
                  : cluster.map((line) => renderLine(line, opts.prefixIndentByLineId))}
              </div>
            )
          })
        }
        return framed.map((line, idx) =>
          line.groupStart ? (
            <div
              key={line.lineId}
              data-group-start="true"
              className={idx > 0 ? 'mt-2 border-t border-[var(--eb-paper-edge)]/60 pt-3' : undefined}
            >
              {renderLine(line, opts?.prefixIndentByLineId)}
            </div>
          ) : (
            renderLine(line, opts?.prefixIndentByLineId)
          ),
        )
      }
      if (capabilities.ExampleBox !== undefined) {
        return (
          <capabilities.ExampleBox
            appearance={block.appearance}
            variant={variant}
            columns={block.payload.columns}
            frameStyle={block.payload.frameStyle}
            mediaWidthPercent={block.payload.mediaWidthPercent}
            explicitLabel={explicitLabel}
            defaultLabel={defaultLabel}
            framedLines={framed.map((line) => ({
              lineId: line.lineId,
              text: line.text,
              speaker: line.speaker,
              role: line.role,
              groupStart: line.groupStart,
              column: line.column,
              explanationLang: host.explanationLanguages?.get(translationKey.line(line.lineId)),
              translation: tr(translationKey.line(line.lineId), line.text),
            }))}
            hasCaptions={captions.length > 0}
            renderFramedBody={renderFramedBody}
            renderCaptions={() => captions.map((line) => renderLine(line))}
          />
        )
      }
      const fallbackFrameLabel = explicitLabel ?? (block.appearance !== undefined ? undefined : defaultLabel)
      const frame = (
        <coreKit.ExampleFrame label={fallbackFrameLabel} variant={variant} appearance={block.appearance}>
          {renderFramedBody()}
        </coreKit.ExampleFrame>
      )
      if (captions.length === 0) return frame
      return (
        <div data-example-captioned="" className="flex flex-col gap-3">
          {frame}
          {captions.map((line) => renderLine(line))}
        </div>
      )
    }

    case 'cue-table': {
      const firstSpans = block.payload.rows.some((row) => row.group !== undefined)
        ? tableRowGroupSpans(block.payload.rows)
        : undefined
      const secondSpans = block.payload.rows.some((row) => row.subGroup !== undefined)
        ? tableRowSubGroupSpans(block.payload.rows)
        : undefined
      const badgeParts = block.payload.badge
        ? bilingualText(host, block.payload.badge, translationKey.badge(block.blockId))
        : undefined
      const resolvedBadge = badgeParts
        ? badgeParts.source && badgeParts.translated
          ? `${badgeParts.source} · ${badgeParts.translated}`
          : (badgeParts.source ?? badgeParts.translated)
        : undefined
      const footnoteParts = block.payload.footnote
        ? bilingualText(host, block.payload.footnote, translationKey.footnote(block.blockId))
        : undefined
      const resolvedFootnote = footnoteParts
        ? footnoteParts.source && footnoteParts.translated
          ? `${footnoteParts.source} · ${footnoteParts.translated}`
          : (footnoteParts.source ?? footnoteParts.translated)
        : undefined
      const resolvedColumnGroups = block.payload.columnGroups?.map((group, idx) => ({
        label: group.label,
        explanationLang: host.explanationLanguages?.get(translationKey.columnGroup(block.blockId, idx)),
        span: group.span,
        translated: group.label.length > 0 ? tr(translationKey.columnGroup(block.blockId, idx), group.label) : undefined,
      }))
      const resolvedHeaderCells = block.payload.headerCells?.map((cell) => ({
        content: renderCueTableCell(host, block.blockId, cell, { joinLeadingDash: true }),
        colSpan: typeof cell === 'string' ? undefined : cell.colSpan,
        tone: typeof cell === 'string' ? undefined : cell.tone,
      }))
      const cellMeta = block.payload.rows.map((row) =>
        row.cells.map((cell) =>
          typeof cell === 'string'
            ? {}
            : { rowSpan: cell.rowSpan, colSpan: cell.colSpan, tone: cell.tone },
        ),
      )
      const cellEmpty = block.payload.rows.map((row) =>
        row.cells.map((cell) => {
          if (typeof cell === 'string') return cell.trim().length === 0
          const hasText = cell.text.trim().length > 0
          const hasAsset = Boolean(cell.assetId)
          const hasLines = Boolean(cell.lines && cell.lines.length > 0)
          const hasCellTr =
            cell.cellId !== undefined &&
            Boolean(host.translations[translationKey.cell(block.blockId, cell.cellId)]?.trim())
          return !hasText && !hasAsset && !hasLines && !hasCellTr
        }),
      )
      return (
        <capabilities.CueTable
          caption={captionText(host, block.blockId, block.payload.caption)}
          badge={resolvedBadge}
          footnote={resolvedFootnote}
          footnoteParts={footnoteParts}
          audioCue={block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : undefined}
          layout={block.payload.layout}
          appearance={block.appearance}
          headers={block.payload.headers}
          headerCells={resolvedHeaderCells}
          headerColumns={block.payload.headerColumns}
          cellEmpty={cellEmpty}
          cellText={block.payload.rows.map((row) => row.cells.map((cell) => cueTableCellText(cell)))}
          rows={block.payload.rows.map((row) =>
            row.cells.map((cell, cellIdx) => {
              const rendered = renderCueTableCell(host, block.blockId, cell, { floor: strategies.wideTables === undefined ? 'readable' : undefined })
              if (cellIdx !== 0 || row.group === undefined) return rendered
              return (
                <BookTableGroupLabel
                  key={`group-${row.lineId}`}
                  translated={showTr ? resolveTranslation(host, translationKey.rowGroup(block.blockId, row.group)) : undefined}
                  translationLang={host.translationLang}
                >
                  {rendered}
                </BookTableGroupLabel>
              )
            }),
          )}
          rowNotes={block.payload.rows.map((row) => (cueTableRowHasCellTranslations(row) ? undefined : tr(translationKey.line(row.lineId))))}
          columns={tableColumns(
            block.payload.headers,
            (colIdx) => sizeOfTexts(block.payload.rows.map((row) => cueTableCellText(row.cells[colIdx] ?? ''))),
            block.payload.columnGroups,
          )}
          columnGroups={resolvedColumnGroups}
          firstCellSpans={firstSpans}
          secondCellSpans={secondSpans}
          cellMeta={cellMeta}
          headerHidden={block.payload.headerHidden}
          columnWeights={block.payload.columnWeights}
          rowHeader={block.payload.rowHeader}
          translationLang={host.translationLang}
        />
      )
    }

    case 'hangeul-stroke-table':
      return (
        <div data-hangeul-table={block.blockId}>
          <capabilities.HangeulStrokeTable
            caption={captionText(host, block.blockId, block.payload.caption)}
            rows={block.payload.rows.map((row) => ({
              glyph: row.glyph,
              name: row.name,
              romanization: row.romanization,
              strokes: row.strokes,
              practiceCount: mode === 'crafted' ? row.practiceCount : 0,
              audio: row.audioCue ? <AudioTrigger cue={row.audioCue} compactIconOnly /> : undefined,
            }))}
          />
        </div>
      )

    case 'illustration': {
      const caption = captionText(host, block.blockId, block.payload.caption)
      const alt = tr(translationKey.alt(block.blockId)) ?? block.payload.alt
      const frame = (
        <coreKit.IllustrationFrame
          src={host.resolveMediaUrl(block.payload.assetId)}
          alt={alt}
          caption={caption}
          assetId={block.payload.assetId}
        />
      )
      if (block.payload.zoomable) {
        return (
          <div
            tabIndex={0}
            role="region"
            aria-label={stripInlineEmphasis(alt)}
            data-zoom-scroll="true"
            className="eb-zoom-scroll overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {frame}
          </div>
        )
      }
      return frame
    }

    case 'illustration-gallery':
      return (
        <capabilities.IllustrationGallery
          columns={block.payload.columns}
          appearance={block.appearance}
          frameStyle={block.payload.frameStyle}
          items={block.payload.items.map((item) => {
            const captionParts = bilingualText(host, item.caption, translationKey.item(item.itemId))
            return {
              itemId: item.itemId,
              src: host.resolveMediaUrl(item.assetId),
              alt: item.alt,
              caption: joinBilingualCaption(captionParts.source, captionParts.translated),
              captionParts,
            }
          })}
        />
      )

    case 'labeled-diagram': {
      const handleSpotSelect = (spot: (typeof block.payload.hotspots)[number]) => {
        if (spot.vocabId) {
          host.onOpenVocab({
            vocabId: spot.vocabId,
            term: spot.label,
            meaning: host.translations[translationKey.vocab(spot.vocabId)],
            audioCue: spot.audioCue,
          })
        } else if (spot.audioCue) {
          triggerAudioCue(host, spot.audioCue)
        }
      }
      const diagramSrc = host.resolveMediaUrl(block.payload.assetId)
      const diagramCaption = captionText(host, block.blockId, block.payload.caption)
      const diagramAlt = tr(translationKey.alt(block.blockId)) ?? block.payload.alt
      const hotspotViews = block.payload.hotspots.map((spot) => ({
        itemId: spot.itemId,
        label: spot.label,
        explanationLang: host.explanationLanguages?.get(translationKey.item(spot.itemId)),
        translated: block.payload.labelTranslation === undefined ? undefined : tr(translationKey.item(spot.itemId), spot.label),
        marker: spot.marker,
        x: spot.x,
        y: spot.y,
        meaning: spot.vocabId ? host.translations[translationKey.vocab(spot.vocabId)] : undefined,
        saved: spot.vocabId !== undefined && host.savedVocabKeys.has(spot.vocabId),
        onSelect: () => handleSpotSelect(spot),
      }))
      if (capabilities.LabeledDiagram !== undefined) {
        return (
          <capabilities.LabeledDiagram
            src={diagramSrc}
            alt={diagramAlt}
            caption={diagramCaption}
            appearance={block.appearance}
            labelStyle={block.payload.labelStyle}
            labelTranslation={block.payload.labelTranslation}
            translationLang={host.translationLang}
            assetId={block.payload.assetId}
            zoomable={block.payload.zoomable}
            hotspots={hotspotViews}
          />
        )
      }
      const coreOverlay = (
        <capabilities.LabeledDiagramOverlay
          src={diagramSrc}
          alt={diagramAlt}
          appearance={block.appearance}
          assetId={block.payload.assetId}
          zoomable={block.payload.zoomable}
        >
          {diagramSrc !== null
            ? hotspotViews.map((spot, idx) => {
                const pinText = spot.marker ?? String(idx + 1)
                return (
                  <button
                    key={`pin-${spot.itemId}`}
                    type="button"
                    data-diagram-pin={spot.itemId}
                    aria-label={`${pinText}. ${stripInlineEmphasis(spot.label)}`}
                    style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                    onClick={spot.onSelect}
                    className="eb-diagram-pin absolute z-10 inline-flex min-h-7 min-w-7 px-1 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-sm font-extrabold shadow-sm transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {pinText}
                  </button>
                )
              })
            : null}
        </capabilities.LabeledDiagramOverlay>
      )
      return (
        <div
          data-appearance={block.appearance}
          data-zoomable={block.payload.zoomable ? 'true' : undefined}
          className="flex flex-col gap-3"
        >
          {block.payload.zoomable ? (
            <div
              tabIndex={0}
              role="region"
              aria-label={stripInlineEmphasis(diagramAlt)}
              data-zoom-scroll="true"
              className="eb-zoom-scroll overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {coreOverlay}
            </div>
          ) : (
            coreOverlay
          )}
          {diagramCaption ? (
            <p data-diagram-caption="" className="eb-muted-ink text-center text-pretty text-sm font-medium">
              {renderInlineEmphasis(diagramCaption)}
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {hotspotViews.map((spot, idx) => (
              <coreKit.VocabChip
                key={spot.itemId}
                term={spot.label}
                termLang={spot.explanationLang}
                subtext={spot.meaning}
                media={<coreKit.ItemNumber value={spot.marker ?? idx + 1} />}
                saved={spot.saved}
                onSelect={spot.onSelect}
              />
            ))}
          </div>
        </div>
      )
    }

    case 'speaking-drill':
      if (capabilities.SpeakingDrill !== undefined) {
        return <capabilities.SpeakingDrill block={block} mode={mode} />
      }
      return <SpeakingDrillView block={block} />

    case 'artifact-card':
      return <ArtifactCardView block={block} />

    case 'chart':
      return <ChartBlockView block={block} />

    case 'custom': {
      if (block.payload.customTypeId === UNSUPPORTED_BLOCK_TYPE_ID) {
        return (
          <UnsupportedBlockNotice
            fallbackText={block.payload.fallbackText}
            hasAuthorFallback={block.payload.data.hasAuthorFallback === true}
            originalKind={block.payload.data.originalKind}
          />
        )
      }
      const customRenderer = resolveCustomBlockRenderer(customBlockRenderers, block.payload.customTypeId, templateKey)
      if (customRenderer) {
        return customRenderer({
          blockId: block.blockId,
          customTypeId: block.payload.customTypeId,
          payloadVersion: block.payload.payloadVersion,
          fallbackText: block.payload.fallbackText,
          data: block.payload.data,
          mode,
          host,
        })
      }
      const fallbackBody =
        block.payload.customTypeId === 'topik/topik-2-recipe:listening-transcript' &&
        !studyGuide.isProtectedBlockUnlocked(block.blockId)
          ? studyGuide.hiddenHintForNote(block.blockId) ||
            host.t('ebook.studyGuide.afterCheckHint')
          : block.payload.fallbackText
      return (
        <div data-ebook-custom-fallback={block.payload.customTypeId}>
          <coreKit.NoteCallout tone="info" title={host.t('ebook.custom.fallbackTitle')}>
            <p className="whitespace-pre-line">{renderInlineEmphasis(fallbackBody)}</p>
          </coreKit.NoteCallout>
        </div>
      )
    }
    default:
      return assertNever(block, 'content block kind')
  }
}
