import type { ReactNode } from 'react'
import type { DialogueBlockLineView } from '../../kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../primitives/index.ts'
import { translationKey } from '../../schema/index.ts'
import { AudioTrigger } from '../audio-trigger.tsx'
import { explanationAttrs } from '../translation-text.ts'
import { type ContentView, groupLinesByScene, SmallBlockTitle } from './shared.tsx'

export const renderDialogue: ContentView<'dialogue'> = (ctx, block) => {
  const { coreKit, capabilities, host, tr } = ctx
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
