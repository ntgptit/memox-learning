import type { CSSProperties, ReactNode } from 'react'

import { explanationLangAttrs } from '../../core/explanation/lang-attrs.ts'
import { PictureBubbles, splitBubbleLines, type PictureBubble } from '../../core/blocks/picture-bubbles.tsx'
import { useKit } from '../../core/kit/context.tsx'
import type {
  DialogueBlockCapabilityProps,
  DialogueBlockLineView,
  ExampleBoxCapabilityProps,
  LabeledDiagramCapabilityProps,
} from '../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import { textEm } from './cue-table-helpers.tsx'

const SPOKEN_NAME_RE = /^[가-힣]{2,}$/

/** Labels wider than one letter ("왕징", "(1) 가") widen the speaker column of the whole box. */
function SpeakerColumn({ speakers, children }: { speakers: readonly string[]; children: ReactNode }): ReactNode {
  const widest = Math.max(0, ...speakers.map(textEm))
  if (widest <= 1) return children
  return (
    <div
      data-speaker-names={speakers.every((name) => SPOKEN_NAME_RE.test(name)) ? 'names' : 'labels'}
      className="contents"
      style={{ '--kgiu-who-em': widest } as React.CSSProperties}
    >
      {children}
    </div>
  )
}

/** Words printed inside the picture come right after it, in bubbles; the turns of the dialogue follow. */
function DialogueTurns({
  lines,
  renderTurn,
}: {
  lines: readonly DialogueBlockLineView[]
  renderTurn: (line: DialogueBlockLineView, idx: number) => ReactNode
}): ReactNode {
  const { bubbles, rest } = splitBubbleLines(lines)
  if (bubbles.length === 0) return lines.map(renderTurn)
  const views: PictureBubble[] = bubbles.map((line) => ({
    lineId: line.lineId,
    kind: line.bubble,
    speaker: line.speaker,
    content: (
      <>
        <p className="min-w-0 whitespace-pre-line text-pretty">{renderInlineEmphasis(line.text)}</p>
        {line.translation ? <p className="kgiu-translation-line min-w-0 whitespace-pre-line text-pretty">{renderInlineEmphasis(line.translation)}</p> : null}
        {line.audioCue}
      </>
    ),
  }))
  return (
    <>
      <PictureBubbles bubbles={views} />
      {rest.map(renderTurn)}
    </>
  )
}

export function KgiuDialogueBlock({
  appearance,
  title,
  audioCue,
  translationLang,
  lines,
  scenes,
  renderLine,
  renderSceneMedia,
}: DialogueBlockCapabilityProps): ReactNode {
  const hasHeader = Boolean(title || audioCue)
  const isTranslationBox = appearance === 'translation-box'
  const boxedTranslations = isTranslationBox
    ? lines.flatMap((line) => (line.translation ? [{ lineId: line.lineId, speaker: line.speaker, text: line.translation }] : []))
    : []
  const lineOpts = isTranslationBox ? { omitTranslation: true } : undefined

  return (
    <div data-appearance={appearance} className="eb-dialogue flex flex-col gap-3">
      {hasHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title ? <h3 className="text-sm font-semibold text-foreground">{renderInlineEmphasis(title)}</h3> : null}
          {audioCue}
        </div>
      ) : null}
      {scenes ? (
        <div data-slot="dialogue-body" className="flex flex-col gap-3">
          {scenes.map((scene, sceneIdx) => (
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
                <DialogueTurns lines={scene.lines} renderTurn={(line, idx) => renderLine(line, idx, lineOpts)} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div data-slot="dialogue-body" className="flex flex-col gap-2">
          <DialogueTurns lines={lines} renderTurn={(line, idx) => renderLine(line, idx, lineOpts)} />
        </div>
      )}
      {boxedTranslations.length > 0 ? (
        <div
          data-dialogue-translation-box=""
          lang={translationLang}
          className="eb-dialogue-translation-box flex flex-col gap-1.5 rounded-xl border p-3 text-sm"
        >
          {boxedTranslations.map((entry) => (
            <div key={entry.lineId} className="eb-dialogue-tr-row grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2.5">
              <span className="eb-dialogue-tr-who shrink-0 font-semibold">
                {renderInlineEmphasis(entry.speaker)}
                <span data-speaker-colon="">:</span>
              </span>
              <p className="eb-dialogue-translation min-w-0 text-pretty">{renderInlineEmphasis(entry.text)}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function KgiuExampleBox({
  appearance,
  variant,
  columns,
  frameStyle,
  mediaWidthPercent,
  explicitLabel,
  framedLines,
  hasCaptions,
  renderFramedBody,
  renderCaptions,
}: ExampleBoxCapabilityProps): ReactNode {
  const { coreKit } = useKit()
  const prefixIndentByLineId = new Map<string, string>()
  if (appearance === 'word-forms') {
    let lastLeftPrefix = ''
    for (const line of framedLines) {
      const splitMatch = /^(.+?\s+[–-]\s+)(.*)$/.exec(line.text)
      if (splitMatch) {
        lastLeftPrefix = splitMatch[1]!
      } else if (lastLeftPrefix.length > 0) {
        prefixIndentByLineId.set(line.lineId, lastLeftPrefix)
      }
    }
  }
  const useMultiColumn = columns !== undefined
  const resolvedLabel = explicitLabel
  const bodyOpts =
    prefixIndentByLineId.size > 0 || useMultiColumn
      ? {
          prefixIndentByLineId: prefixIndentByLineId.size > 0 ? prefixIndentByLineId : undefined,
          splitClusters: useMultiColumn,
        }
      : undefined
  const frame = (
    <coreKit.ExampleFrame label={resolvedLabel} variant={variant} appearance={appearance}>
      {renderFramedBody(bodyOpts)}
    </coreKit.ExampleFrame>
  )
  const speakers = framedLines.flatMap((line) => (line.speaker ? [line.speaker.trim()] : []))
  const lines = <SpeakerColumn speakers={speakers}>{frame}</SpeakerColumn>
  const body = hasCaptions ? (
    <div data-example-captioned="" className="flex flex-col gap-3">
      {lines}
      {renderCaptions()}
    </div>
  ) : (
    lines
  )
  if (frameStyle === undefined && mediaWidthPercent === undefined) return body
  const pictureColumn =
    mediaWidthPercent === undefined ? undefined : ({ '--kgiu-scene-pic': `${String(mediaWidthPercent)}%` } as CSSProperties)
  return (
    <div data-frame-style={frameStyle} data-media-width={mediaWidthPercent} style={pictureColumn}>
      {body}
    </div>
  )
}

/** The books print an English label on one line; Korean labels break to stay inside their bubble. */
function isOneLineLabel(label: string): boolean {
  return !/\p{Script=Hangul}/u.test(label) && /^\p{L}+( \p{L}+){0,2}$/u.test(stripInlineEmphasis(label).trim())
}

export function KgiuLabeledDiagram({
  src,
  alt,
  caption,
  appearance,
  labelStyle,
  labelTranslation,
  translationLang,
  assetId,
  zoomable,
  hotspots,
}: LabeledDiagramCapabilityProps): ReactNode {
  const { coreKit, capabilities } = useKit()
  const isOverlay = appearance === 'overlay' || appearance === 'overlay-flow-arrow'
  const isNumbers = appearance === 'numbers'
  const overlayNode = (
    <capabilities.LabeledDiagramOverlay src={src} alt={alt} appearance={appearance} assetId={assetId} zoomable={zoomable}>
      {src !== null
        ? hotspots.map((spot, idx) => {
            const pinText = spot.marker ?? String(idx + 1)
            const pinAriaLabel = isNumbers ? stripInlineEmphasis(spot.label) : `${pinText}. ${stripInlineEmphasis(spot.label)}`
            return (
              <button
                key={`pin-${spot.itemId}`}
                type="button"
                data-diagram-pin={spot.itemId}
                data-pin-line={isOneLineLabel(spot.label) ? 'one' : undefined}
                aria-label={pinAriaLabel}
                style={{ left: `${spot.x}%`, top: labelStyle === 'plain' ? `max(${spot.y}%, 1.4em)` : `${spot.y}%` }}
                onClick={spot.onSelect}
                className={
                  isOverlay
                    ? 'eb-diagram-pin absolute z-10 inline-flex min-h-7 min-w-7 px-1.5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-extrabold shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:rounded-md sm:px-2'
                    : 'eb-diagram-pin absolute z-10 inline-flex min-h-7 min-w-7 px-1 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-sm font-extrabold shadow-sm transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
                }
              >
                {isOverlay ? (
                  <>
                    <span className="sm:hidden">{pinText}</span>
                    <span {...explanationLangAttrs(spot.explanationLang)} className="hidden whitespace-nowrap sm:inline">{renderInlineEmphasis(spot.label)}</span>
                    {spot.translated ? <span lang={translationLang} data-pin-translation="" className="hidden sm:inline">{renderInlineEmphasis(spot.translated)}</span> : null}
                  </>
                ) : (
                  pinText
                )}
              </button>
            )
          })
        : null}
    </capabilities.LabeledDiagramOverlay>
  )
  return (
    <div data-appearance={appearance} data-label-style={labelStyle} data-label-translation={labelTranslation} data-zoomable={zoomable ? 'true' : undefined} className="flex flex-col gap-3">
      {caption && isOverlay ? (
        <p data-diagram-caption="top" className="eb-diagram-caption-top text-center text-pretty text-base font-bold">
          {renderInlineEmphasis(caption)}
        </p>
      ) : null}
      {zoomable ? (
        <div
          tabIndex={0}
          role="region"
          aria-label={stripInlineEmphasis(alt)}
          data-zoom-scroll="true"
          className="eb-zoom-scroll overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {overlayNode}
        </div>
      ) : (
        overlayNode
      )}
      {caption && !isOverlay ? (
        <p data-diagram-caption="" className="eb-muted-ink text-center text-pretty text-sm font-medium">
          {renderInlineEmphasis(caption)}
        </p>
      ) : null}
      {isNumbers ? null : (
        <div data-picture-legend="" className={isOverlay ? 'grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-x-2 sm:hidden' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
          {hotspots.map((spot, idx) => (
            <coreKit.VocabChip
              key={spot.itemId}
              term={spot.label}
              termLang={spot.explanationLang}
              subtext={spot.translated ?? spot.meaning}
              media={<coreKit.ItemNumber value={spot.marker ?? idx + 1} />}
              saved={spot.saved}
              onSelect={spot.onSelect}
            />
          ))}
        </div>
      )}
    </div>
  )
}
