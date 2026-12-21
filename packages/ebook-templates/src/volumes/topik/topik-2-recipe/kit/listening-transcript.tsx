import type { ReactNode } from 'react'

import { AudioTrigger } from '../../../../core/blocks/audio-trigger.tsx'
import { useKit } from '../../../../core/kit/context.tsx'
import type { EbookCustomBlockRenderProps } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { translationKey } from '../../../../core/schema/index.ts'
import { useStudyGuide } from '../../../../core/study-guide/index.ts'
import { listeningTranscriptDataSchema } from '../model/custom-blocks.schema.ts'

export function renderListeningTranscript({
  blockId,
  payloadVersion,
  data,
  fallbackText,
  host,
}: EbookCustomBlockRenderProps): ReactNode {
  if (payloadVersion !== 1) {
    return (
      <div data-custom-block="listening-transcript" className="rounded-xl border border-border p-4 text-sm">
        <p className="whitespace-pre-line">{renderInlineEmphasis(fallbackText)}</p>
      </div>
    )
  }

  const parsed = listeningTranscriptDataSchema.safeParse(data)
  if (!parsed.success) {
    return (
      <div data-custom-block="listening-transcript" className="rounded-xl border border-border p-4 text-sm">
        <p className="whitespace-pre-line">{renderInlineEmphasis(fallbackText)}</p>
      </div>
    )
  }

  return <ListeningTranscriptView blockId={blockId} data={parsed.data} host={host} />
}

function ListeningTranscriptView({
  blockId,
  data,
  host,
}: {
  blockId: string
  data: ReturnType<typeof listeningTranscriptDataSchema.parse>
  host: EbookCustomBlockRenderProps['host']
}): ReactNode {
  const { coreKit } = useKit()
  const studyGuide = useStudyGuide()
  const unlocked = studyGuide.isProtectedBlockUnlocked(blockId)
  const tr = (key: string) => (host.showTranslation ? host.translations[key] : undefined)
  const titleTr = tr(translationKey.customField(blockId, 'title'))
  const blockTr = tr(translationKey.block(blockId))
  const speakerMap = new Map(data.speakers.map((s) => [s.speakerId, s.name]))
  const lineAudioItems = data.lines.flatMap((line, idx) =>
    line.audioCue ? [{ lineId: line.lineId, idx, cue: line.audioCue }] : [],
  )

  return (
    <div data-custom-block="listening-transcript" data-transcript-unlocked={unlocked ? 'true' : 'false'} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {data.title ? (
          <div className="flex flex-col gap-0.5">
            <h3 className="text-sm font-semibold text-foreground">{renderInlineEmphasis(data.title)}</h3>
            {titleTr && titleTr !== data.title ? (
              <p className="eb-muted-ink text-xs">{renderInlineEmphasis(titleTr)}</p>
            ) : null}
          </div>
        ) : null}
        {data.audioCue ? <AudioTrigger cue={data.audioCue} suppressTranscriptFallback={!unlocked} /> : null}
      </div>

      {!unlocked ? (
        <div data-study-guide-masked="true" className="flex flex-col gap-2 rounded-lg border border-dashed border-border px-3 py-2.5">
          {lineAudioItems.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {lineAudioItems.map(({ lineId, idx, cue }) => (
                <AudioTrigger
                  key={lineId}
                  cue={{ ...cue, label: cue.label ?? String(idx + 1) }}
                  compactIconOnly
                  suppressTranscriptFallback
                />
              ))}
            </div>
          ) : null}
          <p className="eb-muted-ink text-xs leading-5">
            {studyGuide.hiddenHintForNote(blockId) || host.t('ebook.studyGuide.afterCheckHint')}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {data.lines.map((line) => (
            <coreKit.DialogueItem
              key={line.lineId}
              speaker={speakerMap.get(line.speakerId) ?? line.speakerId}
              translation={tr(translationKey.line(line.lineId))}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-pretty">{renderInlineEmphasis(line.text)}</p>
                {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
              </div>
            </coreKit.DialogueItem>
          ))}
          {blockTr && blockTr !== titleTr ? (
            <p className="tr-translation-vi eb-muted-ink whitespace-pre-line text-pretty text-xs leading-5">
              {renderInlineEmphasis(blockTr)}
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}
