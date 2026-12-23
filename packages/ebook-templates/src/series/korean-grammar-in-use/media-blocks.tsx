import type { ReactNode } from 'react'

import { useKit } from '../../core/kit/context.tsx'
import type {
  DialogueBlockCapabilityProps,
  ExampleBoxCapabilityProps,
  LabeledDiagramCapabilityProps,
} from '../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type { QuestionItemGroupsProps } from '../../core/strategies/contracts.ts'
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
                {scene.lines.map((line, idx) => renderLine(line, idx, lineOpts))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div data-slot="dialogue-body" className="flex flex-col gap-2">
          {lines.map((line, idx) => renderLine(line, idx, lineOpts))}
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
  const useMultiColumn = columns !== undefined || appearance === 'columns-2'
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
  if (!hasCaptions) return <SpeakerColumn speakers={speakers}>{frame}</SpeakerColumn>
  return (
    <div data-example-captioned="" className="flex flex-col gap-3">
      <SpeakerColumn speakers={speakers}>{frame}</SpeakerColumn>
      {renderCaptions()}
    </div>
  )
}

export function KgiuLabeledDiagram({
  src,
  alt,
  caption,
  appearance,
  assetId,
  zoomable,
  hotspots,
}: LabeledDiagramCapabilityProps): ReactNode {
  const { coreKit, capabilities } = useKit()
  const isOverlay = appearance === 'overlay'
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
                aria-label={pinAriaLabel}
                style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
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
                    <span className="hidden whitespace-nowrap sm:inline">{renderInlineEmphasis(spot.label)}</span>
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
    <div data-appearance={appearance} data-zoomable={zoomable ? 'true' : undefined} className="flex flex-col gap-3">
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
        <div className={isOverlay ? 'grid grid-cols-1 gap-2 sm:hidden' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
          {hotspots.map((spot, idx) => (
            <coreKit.VocabChip
              key={spot.itemId}
              term={spot.label}
              subtext={spot.meaning}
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

export function KgiuItemGroups({ blockId, appearance, mediaSize, groups }: QuestionItemGroupsProps): ReactNode {
  const { coreKit } = useKit()
  const isPictureLeft = appearance === 'picture-left'
  return (
    <div data-groups-appearance={appearance} data-media-size={mediaSize} className="flex flex-col gap-6">
      {groups.map((group) => {
        const numberId = `${blockId}-group-${String(group.index + 1)}`
        if (isPictureLeft) {
          return (
            <div
              key={group.groupId}
              data-item-group={group.groupId}
              data-picture-left="true"
              role="group"
              aria-label={group.alt ?? `#${String(group.index + 1)}`}
              className="flex flex-col gap-3"
            >
              {group.materials}
              <div className="flex flex-col gap-3 sm:grid sm:grid-cols-[minmax(11rem,28%)_minmax(0,1fr)] sm:items-start sm:gap-5">
                {group.renderStimulus({ framed: false })}
                <div className="flex min-w-0 flex-col gap-2.5">{group.items}</div>
              </div>
            </div>
          )
        }
        return (
          <div key={group.groupId} data-item-group={group.groupId} role="group" aria-labelledby={numberId} className="flex flex-col gap-3">
            {group.materials}
            <div className="flex items-start gap-2">
              <span id={numberId} data-item-group-number="" className="shrink-0">
                <coreKit.ItemNumber value={group.index + 1} />
              </span>
              <div className="min-w-0 flex-1">{group.renderStimulus({ framed: true })}</div>
            </div>
            <div className="flex flex-col gap-3 sm:pl-9">{group.items}</div>
          </div>
        )
      })}
    </div>
  )
}
