import { renderInlineEmphasis, stripInlineEmphasis } from '../../primitives/index.ts'
import { translationKey } from '../../schema/index.ts'
import { triggerAudioCue } from '../audio-trigger.tsx'
import { bilingualText } from '../translation-text.ts'
import { type ContentView, joinBilingualCaption, captionText } from './shared.tsx'

export const renderIllustration: ContentView<'illustration'> = (ctx, block) => {
  const { coreKit, host, tr } = ctx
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

export const renderIllustrationGallery: ContentView<'illustration-gallery'> = (ctx, block) => {
  const { capabilities, host } = ctx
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
}

export const renderLabeledDiagram: ContentView<'labeled-diagram'> = (ctx, block) => {
  const { coreKit, capabilities, host, tr } = ctx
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
