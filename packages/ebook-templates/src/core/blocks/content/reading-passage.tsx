import { renderInlineEmphasis, stripInlineEmphasis } from '../../primitives/index.ts'
import { translationKey } from '../../schema/index.ts'
import { AudioTrigger } from '../audio-trigger.tsx'
import { explanationAttrs, titleTranslation } from '../translation-text.ts'
import type { ContentView } from './shared.tsx'

export const renderReadingPassage: ContentView<'reading-passage'> = (ctx, block) => {
  const { host, tr } = ctx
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
