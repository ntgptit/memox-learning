import type { ReactNode } from 'react'

import { useEbookRenderContext, useHost, useKit } from '../kit/context.tsx'
import { BookRevealDisclosure, BookTableGroupLabel, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import {
  isKnownEbookBlockKind,
  UNSUPPORTED_BLOCK_TYPE_ID,
  assertNever,
  cueTableRowHasCellTranslations,
  resolveCustomBlockRenderer,
  tableRowGroupSpans,
  tableRowSubGroupSpans,
  translationKey,
  type EbookBlock,
  type EbookContentBlock,
  type EbookCueTableCell,
} from '../schema/index.ts'
import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { useAsideContinuation } from '../strategies/aside-context.tsx'
import { useStudyGuide } from '../study-guide/index.ts'
import { renderArtifactVariant } from './artifact-variants.tsx'
import { AudioTrigger, triggerAudioCue } from './audio-trigger.tsx'
import { ChartBlockView } from './chart-block.tsx'
import { EbookFlagSvg } from './flags.tsx'
import { bilingualText, resolveTranslation } from './translation-text.ts'

export { bilingualText, resolveTranslation }

type SpeakingDrillBlock = Extract<EbookBlock, { kind: 'speaking-drill' }>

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

function BilingualLine({
  source,
  translated,
  translationLang,
  sourceClassName,
}: {
  source?: string
  translated?: string
  translationLang?: string
  sourceClassName: string
}): ReactNode {
  if (!source && !translated) return null
  return (
    <div className="flex flex-col gap-0.5">
      {source ? <p className={sourceClassName}>{renderInlineEmphasis(source)}</p> : null}
      {translated ? (
        <p lang={translationLang} className="eb-muted-ink max-w-prose text-pretty text-sm">
          {renderInlineEmphasis(translated)}
        </p>
      ) : null}
    </div>
  )
}

function renderCueTableCell(host: EbookRuntimeHost, blockId: string, cell: EbookCueTableCell): ReactNode {
  if (typeof cell === 'string') return renderInlineEmphasis(cell)
  const hasText = cell.text.trim().length > 0
  const cellTranslation = cell.cellId
    ? resolveTranslation(host, translationKey.cell(blockId, cell.cellId), hasText ? cell.text : undefined, {
        alwaysShow: !hasText,
      })
    : undefined
  const imgSrc = cell.assetId ? host.resolveMediaUrl(cell.assetId) : null
  const imgAlt = stripInlineEmphasis(cell.alt ?? cell.text)
  const label = hasText ? (
    cell.vocabId ? (
      <button
        type="button"
        className="eb-accent-ink text-left font-semibold underline-offset-4 hover:underline"
        onClick={() =>
          host.onOpenVocab({
            vocabId: cell.vocabId as string,
            term: cell.text,
            meaning: host.translations[translationKey.vocab(cell.vocabId as string)],
            audioCue: cell.audioCue,
          })
        }
      >
        {renderInlineEmphasis(cell.text)}
      </button>
    ) : (
      <span>{renderInlineEmphasis(cell.text)}</span>
    )
  ) : null
  const mainLine =
    label !== null && cell.audioCue ? (
      <span className="inline-flex flex-nowrap items-center gap-3 whitespace-nowrap">
        {label}
        <AudioTrigger cue={cell.audioCue} compactIconOnly />
      </span>
    ) : label !== null ? (
      label
    ) : cell.audioCue ? (
      <AudioTrigger cue={cell.audioCue} compactIconOnly />
    ) : null

  const hasExtras = Boolean(cell.assetId || cell.lines?.length || cellTranslation)
  if (!hasExtras) return mainLine

  return (
    <div className="flex flex-col gap-1">
      {cell.assetId ? (
        imgSrc ? (
          <img src={imgSrc} alt={imgAlt} className="max-h-24 w-auto self-start rounded object-contain" />
        ) : (
          <div role="img" aria-label={imgAlt} className="eb-image-placeholder overflow-hidden rounded border border-dashed border-border px-2 py-1 text-xs">
            <span className="line-clamp-3">{renderInlineEmphasis(cell.alt ?? '')}</span>
          </div>
        )
      ) : null}
      {mainLine}
      {cell.lines && cell.lines.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          {cell.lines.map((line) => {
            const lineImg = line.assetId ? host.resolveMediaUrl(line.assetId) : null
            const lineMeta = line.assetId ? host.resolveMediaMeta?.(line.assetId) : undefined
            const useMetaAlt = host.showTranslation && Boolean(lineMeta?.alt)
            const rawLineAlt = useMetaAlt ? lineMeta!.alt! : (line.alt ?? lineMeta?.alt ?? line.text)
            const lineAlt = stripInlineEmphasis(rawLineAlt)
            const lineAspect =
              lineMeta?.width && lineMeta?.height
                ? { aspectRatio: `${String(lineMeta.width)} / ${String(lineMeta.height)}` }
                : undefined
            const lineTr = resolveTranslation(host, translationKey.line(line.lineId), line.text)
            const bulletMatch = line.text ? /^\s*(•)\s+(.*)$/.exec(line.text) : null
            const numMatch = !bulletMatch && line.text ? /^\s*(\(\d+\))\s+(.*)$/.exec(line.text) : null
            const leadMarker = bulletMatch?.[1] ?? numMatch?.[1]
            const bodyText = bulletMatch?.[2] ?? numMatch?.[2] ?? line.text
            const lineKind = bulletMatch ? 'bullet' : numMatch ? 'numbered' : undefined
            return (
              <div key={line.lineId} data-cell-line-kind={lineKind} className="flex flex-col gap-0.5">
                {line.assetId ? (
                  lineImg ? (
                    <img src={lineImg} alt={lineAlt} data-media-slot={line.assetId} className="max-h-24 w-auto self-start rounded object-contain" />
                  ) : (
                    <div
                      role="img"
                      aria-label={lineAlt}
                      lang={useMetaAlt ? host.translationLang : undefined}
                      data-media-slot={line.assetId}
                      style={lineAspect}
                      className="eb-image-placeholder flex items-center justify-center overflow-hidden rounded border border-dashed border-border px-2 py-1 text-xs"
                    >
                      <span className="line-clamp-3">{renderInlineEmphasis(rawLineAlt)}</span>
                    </div>
                  )
                ) : null}
                {leadMarker ? (
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-1.5">
                    <span className="eb-cell-line-marker shrink-0">{leadMarker}</span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      {bodyText ? <p className="text-pretty">{renderInlineEmphasis(bodyText)}</p> : null}
                      {lineTr ? (
                        <p lang={host.translationLang} className="eb-muted-ink text-pretty text-xs font-normal">
                          {renderInlineEmphasis(lineTr)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <>
                    {line.text ? <p className="text-pretty">{renderInlineEmphasis(line.text)}</p> : null}
                    {lineTr ? (
                      <p lang={host.translationLang} className="eb-muted-ink text-pretty text-xs font-normal">
                        {renderInlineEmphasis(lineTr)}
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            )
          })}
        </div>
      ) : null}
      {cellTranslation ? (
        <span lang={host.translationLang} className={hasText ? 'eb-muted-ink text-pretty text-xs font-normal' : 'text-pretty text-sm'}>
          {renderInlineEmphasis(cellTranslation)}
        </span>
      ) : null}
    </div>
  )
}
type ArtifactCardBlock = Extract<EbookBlock, { kind: 'artifact-card' }>

function SpeakingDrillView({ block }: { block: SpeakingDrillBlock }): ReactNode {
  const { coreKit } = useKit()
  const host = useHost()
  const { mode } = useEbookRenderContext()
  const tr = (key: string, source?: string) => resolveTranslation(host, key, source)

  const prompt = bilingualText(host, block.payload.prompt, translationKey.prompt(block.blockId))
  const modelLabel = block.payload.modelLabel ?? host.t('ebook.example.defaultLabel')
  const modelImgSrc = block.payload.modelAssetId ? host.resolveMediaUrl(block.payload.modelAssetId) : null
  const variant = block.payload.variant ?? 'default'

  return (
    <div data-speaking-variant={variant} className="flex flex-col gap-4">
      {prompt.source || prompt.translated || block.payload.audioCue ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <BilingualLine
            source={prompt.source}
            translated={prompt.translated}
            translationLang={host.translationLang}
            sourceClassName="max-w-prose text-pretty text-sm font-semibold"
          />
          {block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : null}
        </div>
      ) : null}

      <coreKit.ExampleFrame label={modelLabel}>
        {modelImgSrc ? (
          <img src={modelImgSrc} alt={stripInlineEmphasis(modelLabel)} className="max-h-56 w-auto self-start rounded-xl object-contain" />
        ) : null}
        {block.payload.modelLines.map((line) => {
          const translated = tr(translationKey.line(line.lineId), line.text)
          return (
            <div key={line.lineId} className="flex flex-col gap-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="text-pretty">
                  {line.speaker ? <strong className="eb-accent-ink mr-2 font-bold">{renderInlineEmphasis(line.speaker)}:</strong> : null}
                  {renderInlineEmphasis(line.text)}
                </p>
                {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
              </div>
              {translated ? (
                <span lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">
                  {renderInlineEmphasis(translated)}
                </span>
              ) : null}
            </div>
          )
        })}
      </coreKit.ExampleFrame>

      {block.payload.cuePairs && block.payload.cuePairs.length > 0 ? (
        <div
          className={
            variant === 'cue-table'
              ? 'eb-soft-panel grid grid-cols-1 gap-2 rounded-2xl border p-3 sm:grid-cols-2'
              : 'grid grid-cols-1 gap-3 sm:grid-cols-2'
          }
        >
          {block.payload.cuePairs.map((pair, idx) => {
            const pairImgSrc = pair.assetId ? host.resolveMediaUrl(pair.assetId) : null
            const cardClass =
              variant === 'memo-card' && mode === 'crafted'
                ? 'eb-memo-card flex flex-col gap-3 rounded-xl border p-4'
                : variant === 'cue-table'
                  ? 'eb-chip-surface flex flex-col gap-3 rounded-lg border p-3'
                  : 'eb-memo-card flex flex-col gap-3 rounded-xl border p-4'
            return (
              <div key={pair.itemId} className={cardClass}>
                <div className="flex flex-wrap items-center gap-2">
                  <coreKit.ItemNumber value={idx + 1} />
                  {pair.flagCode ? <EbookFlagSvg code={pair.flagCode} /> : null}
                  {pairImgSrc ? (
                    <img src={pairImgSrc} alt={stripInlineEmphasis(pair.chips[0]) ?? ''} className="size-10 shrink-0 rounded-md object-cover" />
                  ) : null}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {pair.chips.map((chip, chipIdx) => (
                      <span
                        key={`c-${chipIdx}`}
                        className="eb-chip-surface rounded-md border px-2.5 py-1 text-sm font-medium"
                      >
                        {renderInlineEmphasis(chip)}
                      </span>
                    ))}
                    {(pair.struckChips ?? []).map((chip, chipIdx) => (
                      <span
                        key={`s-${chipIdx}`}
                        className="eb-chip-struck rounded-md border px-2.5 py-1 text-sm line-through"
                      >
                        {renderInlineEmphasis(chip)}
                      </span>
                    ))}
                  </div>
                </div>
                {(pair.sampleLines && pair.sampleLines.length > 0) || pair.sampleAnswer ? (
                  <BookRevealDisclosure
                    itemId={pair.itemId}
                    sampleLines={pair.sampleLines}
                    sampleAnswer={pair.sampleAnswer}
                    showLabel={host.t('ebook.drill.showSample')}
                    hideLabel={host.t('ebook.drill.hideSample')}
                  />
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function ArtifactCardView({ block }: { block: ArtifactCardBlock }): ReactNode {
  const host = useHost()
  const { mode } = useEbookRenderContext()
  const tr = (key: string, source?: string) => resolveTranslation(host, key, source)
  const avatarSrc = block.payload.avatarAssetId ? host.resolveMediaUrl(block.payload.avatarAssetId) : null
  const { title, fields, lines } = block.payload
  const variant = block.payload.variant
  const book3Variant = renderArtifactVariant(block)
  if (book3Variant !== undefined) return book3Variant

  if (variant === 'id-card') {
    return (
      <article
        data-artifact-variant={variant}
        className="eb-chip-surface overflow-hidden rounded-2xl border shadow-xs"
      >
        {title ? (
          <header
            className={
              mode === 'crafted'
                ? 'eb-artifact-banner border-b px-4 py-2.5 text-base font-extrabold tracking-wide'
                : 'eb-artifact-banner border-b px-4 py-2.5 text-base font-bold'
            }
          >
            {renderInlineEmphasis(title)}
          </header>
        ) : null}
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={stripInlineEmphasis(title) ?? ''}
              className="size-20 shrink-0 rounded-xl border border-[var(--eb-paper-edge)] object-cover"
            />
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            {fields && fields.length > 0 ? (
              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {fields.map((field) => (
                  <div key={field.fieldId} className="flex min-w-0 flex-col gap-0.5">
                    <dt className="eb-muted-ink text-sm font-semibold">{renderInlineEmphasis(field.label)}</dt>
                    <dd className="min-w-0 break-all text-sm font-medium">{renderInlineEmphasis(field.value)}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {lines && lines.length > 0 ? (
              <div className="flex flex-col gap-1">
                {lines.map((line) => (
                  <p key={line.lineId} className="min-w-0 break-words text-pretty text-sm">
                    {renderInlineEmphasis(line.text)}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </article>
    )
  }

  if (variant === 'blog-post') {
    return (
      <article
        data-artifact-variant={variant}
        className="eb-chip-surface overflow-hidden rounded-2xl border shadow-xs"
      >
        <header className="eb-artifact-banner flex items-center gap-3 border-b px-4 py-3">
          {avatarSrc ? (
            <img src={avatarSrc} alt={stripInlineEmphasis(title) ?? ''} className="size-10 shrink-0 rounded-full border border-[var(--eb-paper-edge)] object-cover" />
          ) : null}
          {title ? <h3 className="min-w-0 break-words text-base font-bold">{renderInlineEmphasis(title)}</h3> : null}
        </header>
        <div className="flex flex-col gap-3 p-4">
          {lines && lines.length > 0 ? (
            <div className="flex flex-col gap-2">
              {lines.map((line) => {
                const translated = tr(translationKey.line(line.lineId))
                return (
                  <div key={line.lineId} className="flex flex-col gap-0.5">
                    <p className="max-w-prose text-pretty text-sm leading-relaxed">{renderInlineEmphasis(line.text)}</p>
                    {translated ? <p className="eb-muted-ink max-w-prose text-pretty text-sm">{renderInlineEmphasis(translated)}</p> : null}
                  </div>
                )
              })}
            </div>
          ) : null}
          {fields && fields.length > 0 ? (
            <dl className="flex flex-wrap gap-4 border-t border-[var(--eb-paper-edge)]/70 pt-3">
              {fields.map((field) => (
                <div key={field.fieldId} className="flex min-w-0 items-baseline gap-1.5 text-sm">
                  <dt className="eb-muted-ink shrink-0 font-semibold">{renderInlineEmphasis(field.label)}:</dt>
                  <dd className="min-w-0 break-all">{renderInlineEmphasis(field.value)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      </article>
    )
  }

  if (variant === 'memo') {
    return (
      <article
        data-artifact-variant={variant}
        className="eb-artifact-memo overflow-hidden rounded-2xl border shadow-xs"
      >
        <div aria-hidden="true" className="eb-artifact-memo-bar h-1.5 w-full" />
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          {title || avatarSrc ? (
            <header className="eb-artifact-memo-header flex items-center gap-3 border-b pb-2.5">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={stripInlineEmphasis(title) ?? ''}
                  className="size-10 shrink-0 rounded-lg border border-[var(--eb-paper-edge)] object-cover"
                />
              ) : null}
              {title ? <h3 className="eb-accent-ink min-w-0 break-words text-base font-bold tracking-tight">{renderInlineEmphasis(title)}</h3> : null}
            </header>
          ) : null}
          {fields && fields.length > 0 ? (
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {fields.map((field) => (
                <div key={field.fieldId} className="flex min-w-0 items-baseline gap-1.5 text-sm">
                  <dt className="eb-muted-ink shrink-0 font-semibold">{renderInlineEmphasis(field.label)}:</dt>
                  <dd className="min-w-0 break-words font-medium">{renderInlineEmphasis(field.value)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {lines && lines.length > 0 ? (
            <div className="flex flex-col gap-2">
              {lines.map((line) => {
                const translated = tr(translationKey.line(line.lineId))
                return (
                  <div key={line.lineId} className="flex flex-col gap-0.5">
                    <p className="max-w-prose whitespace-pre-line text-pretty text-sm leading-relaxed">
                      {renderInlineEmphasis(line.text)}
                    </p>
                    {translated ? (
                      <p className="eb-muted-ink max-w-prose whitespace-pre-line text-pretty text-sm">{renderInlineEmphasis(translated)}</p>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : null}
        </div>
      </article>
    )
  }

  if (variant === 'letter') {
    return (
      <article
        data-artifact-variant={variant}
        className="eb-artifact-letter overflow-hidden rounded-2xl border shadow-xs"
      >
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          {title || avatarSrc ? (
            <header className="eb-artifact-letter-header flex items-center gap-3 border-b pb-3">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={stripInlineEmphasis(title) ?? ''}
                  className="size-11 shrink-0 rounded-full border border-[var(--eb-paper-edge)] object-cover"
                />
              ) : null}
              {title ? <h3 className="eb-accent-ink min-w-0 break-words text-base font-bold tracking-tight">{renderInlineEmphasis(title)}</h3> : null}
            </header>
          ) : null}
          {fields && fields.length > 0 ? (
            <dl className="eb-artifact-letter-header flex flex-col gap-1.5 border-b pb-3 text-sm">
              {fields.map((field) => (
                <div key={field.fieldId} className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <dt className="eb-muted-ink shrink-0 font-semibold">{renderInlineEmphasis(field.label)}:</dt>
                  <dd className="min-w-0 break-words font-medium">{renderInlineEmphasis(field.value)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {lines && lines.length > 0 ? (
            <div className="flex flex-col gap-3">
              {lines.map((line) => {
                const translated = tr(translationKey.line(line.lineId))
                return (
                  <div key={line.lineId} className="flex flex-col gap-1">
                    <p className="max-w-prose whitespace-pre-line text-pretty text-base leading-loose">
                      {renderInlineEmphasis(line.text)}
                    </p>
                    {translated ? (
                      <p className="eb-muted-ink max-w-prose whitespace-pre-line text-pretty text-sm leading-relaxed">
                        {renderInlineEmphasis(translated)}
                      </p>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : null}
        </div>
      </article>
    )
  }

  if (variant === 'sms') {
    return (
      <article
        data-artifact-variant={variant}
        className="eb-artifact-sms mx-auto w-full max-w-lg overflow-hidden rounded-2xl border shadow-xs"
      >
        {title || avatarSrc ? (
          <header className="eb-artifact-sms-header flex items-center justify-between gap-3 border-b px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt=""
                  className="size-9 shrink-0 rounded-full border border-[var(--eb-paper-edge)] object-cover"
                />
              ) : null}
              {title ? <h3 className="min-w-0 break-words text-sm font-bold tracking-tight">{renderInlineEmphasis(title)}</h3> : null}
            </div>
            <span aria-hidden="true" className="eb-artifact-sms-dot size-2 shrink-0 rounded-full" />
          </header>
        ) : null}
        {fields && fields.length > 0 ? (
          <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[var(--eb-paper-edge)]/70 px-4 py-2 text-sm">
            {fields.map((field) => (
              <div key={field.fieldId} className="flex min-w-0 flex-wrap items-baseline gap-1.5">
                <dt className="eb-muted-ink shrink-0 font-semibold">{renderInlineEmphasis(field.label)}:</dt>
                <dd className="min-w-0 break-words font-medium">{renderInlineEmphasis(field.value)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {lines && lines.length > 0 ? (
          <div className="flex flex-col gap-2.5 p-4">
            {lines.map((line) => {
              const translated = tr(translationKey.line(line.lineId))
              return (
                <div
                  key={line.lineId}
                  className="eb-artifact-sms-bubble flex max-w-[92%] flex-col gap-1 self-start rounded-2xl rounded-tl-sm border px-3.5 py-2.5 shadow-2xs"
                >
                  <p className="min-w-0 whitespace-pre-line break-words text-pretty text-sm leading-relaxed">
                    {renderInlineEmphasis(line.text)}
                  </p>
                  {translated ? (
                    <p className="eb-muted-ink min-w-0 whitespace-pre-line break-words text-pretty text-sm">
                      {renderInlineEmphasis(translated)}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : null}
      </article>
    )
  }

  if (variant === 'ticket') {
    return (
      <article
        data-artifact-variant={variant}
        className="eb-artifact-ticket overflow-hidden rounded-2xl border shadow-xs"
      >
        {title || avatarSrc ? (
          <header className="eb-artifact-ticket-header flex items-center gap-3 border-b px-4 py-3 sm:px-5">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt=""
                className="size-10 shrink-0 rounded-lg border border-[var(--eb-paper-edge)] object-cover"
              />
            ) : null}
            {title ? (
              <h3 className="eb-accent-ink min-w-0 break-words text-base font-extrabold tracking-tight">{renderInlineEmphasis(title)}</h3>
            ) : null}
          </header>
        ) : null}
        {fields && fields.length > 0 ? (
          <dl className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 sm:p-5">
            {fields.map((field) => (
              <div
                key={field.fieldId}
                className="eb-artifact-ticket-field flex min-w-0 flex-col gap-0.5 rounded-xl border px-3 py-2"
              >
                <dt className="eb-muted-ink text-sm font-semibold">{renderInlineEmphasis(field.label)}</dt>
                <dd className="min-w-0 break-words text-base font-bold">{renderInlineEmphasis(field.value)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {lines && lines.length > 0 ? (
          <>
            <div aria-hidden="true" className="eb-artifact-ticket-tear mx-0" />
            <div className="eb-artifact-ticket-stub flex flex-col gap-1.5 px-4 py-3 sm:px-5">
              {lines.map((line) => {
                const translated = tr(translationKey.line(line.lineId))
                return (
                  <div key={line.lineId} className="flex flex-col gap-0.5">
                    <p className="max-w-prose whitespace-pre-line break-words text-pretty text-sm leading-relaxed">
                      {renderInlineEmphasis(line.text)}
                    </p>
                    {translated ? (
                      <p className="eb-muted-ink max-w-prose whitespace-pre-line break-words text-pretty text-sm">
                        {renderInlineEmphasis(translated)}
                      </p>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </>
        ) : null}
      </article>
    )
  }

  if (variant === 'notice') {
    return (
      <article
        data-artifact-variant={variant}
        className="eb-artifact-notice overflow-hidden rounded-2xl border-2 shadow-xs"
      >
        <div aria-hidden="true" className="eb-artifact-notice-bar h-1.5 w-full" />
        {title || avatarSrc ? (
          <header className="eb-artifact-notice-header flex items-center gap-3 border-b px-4 py-3 sm:px-5">
            <span
              aria-hidden="true"
              className="eb-artifact-notice-mark inline-flex size-6 shrink-0 items-center justify-center rounded-md text-sm font-extrabold"
            >
              !
            </span>
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt=""
                className="size-9 shrink-0 rounded-lg border border-[var(--eb-paper-edge)] object-cover"
              />
            ) : null}
            {title ? (
              <h3 className="eb-accent-ink min-w-0 break-words text-base font-extrabold tracking-tight">{renderInlineEmphasis(title)}</h3>
            ) : null}
          </header>
        ) : null}
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          {fields && fields.length > 0 ? (
            <dl className="eb-artifact-notice-meta flex flex-col gap-1.5 rounded-xl border p-3 text-sm">
              {fields.map((field) => (
                <div key={field.fieldId} className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <dt className="eb-muted-ink shrink-0 font-semibold">{renderInlineEmphasis(field.label)}:</dt>
                  <dd className="min-w-0 break-words font-medium">{renderInlineEmphasis(field.value)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {lines && lines.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {lines.map((line) => {
                const translated = tr(translationKey.line(line.lineId))
                return (
                  <li key={line.lineId} className="flex min-w-0 items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="eb-artifact-notice-bullet mt-[0.55em] size-1.5 shrink-0 rounded-full"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p className="max-w-prose whitespace-pre-line break-words text-pretty text-sm leading-relaxed">
                        {renderInlineEmphasis(line.text)}
                      </p>
                      {translated ? (
                        <p className="eb-muted-ink max-w-prose whitespace-pre-line break-words text-pretty text-sm">
                          {renderInlineEmphasis(translated)}
                        </p>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      </article>
    )
  }

  if (variant === 'profile-form') {
    return (
      <article
        data-artifact-variant={variant}
        className="eb-artifact-form overflow-hidden rounded-2xl border shadow-xs"
      >
        {title || avatarSrc ? (
          <header className="eb-artifact-form-header flex items-center gap-3 border-b px-4 py-3 sm:px-5">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt=""
                className="size-11 shrink-0 rounded-xl border border-[var(--eb-paper-edge)] object-cover"
              />
            ) : null}
            {title ? <h3 className="min-w-0 break-words text-base font-extrabold tracking-tight">{renderInlineEmphasis(title)}</h3> : null}
          </header>
        ) : null}
        {fields && fields.length > 0 ? (
          <dl className="divide-y divide-[var(--eb-paper-edge)]">
            {fields.map((field) => (
              <div
                key={field.fieldId}
                className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-[minmax(8rem,34%)_minmax(0,1fr)] sm:items-baseline sm:gap-4 sm:px-5"
              >
                <dt className="eb-muted-ink text-sm font-semibold">{renderInlineEmphasis(field.label)}</dt>
                <dd className="min-w-0 break-words text-sm font-medium text-[var(--eb-ink)]">{renderInlineEmphasis(field.value)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {lines && lines.length > 0 ? (
          <div className="flex flex-col gap-1.5 border-t border-[var(--eb-paper-edge)] px-4 py-3 sm:px-5">
            {lines.map((line) => {
              const translated = tr(translationKey.line(line.lineId))
              return (
                <div key={line.lineId} className="flex flex-col gap-0.5">
                  <p className="max-w-prose whitespace-pre-line break-words text-pretty text-sm leading-relaxed">
                    {renderInlineEmphasis(line.text)}
                  </p>
                  {translated ? (
                    <p className="eb-muted-ink max-w-prose whitespace-pre-line break-words text-pretty text-sm">
                      {renderInlineEmphasis(translated)}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : null}
      </article>
    )
  }

  return (
    <article
      data-artifact-variant={variant}
      className="eb-chip-surface flex flex-col gap-3 rounded-2xl border-2 p-4 shadow-xs sm:p-5"
    >
      <div className="flex items-center gap-3 border-b border-[var(--eb-paper-edge)]/70 pb-3">
        {avatarSrc ? (
          <img src={avatarSrc} alt={stripInlineEmphasis(title) ?? ''} className="size-12 shrink-0 rounded-lg border border-[var(--eb-paper-edge)] object-cover" />
        ) : null}
        {title ? <h3 className="min-w-0 break-words text-base font-extrabold tracking-tight">{renderInlineEmphasis(title)}</h3> : null}
      </div>
      {fields && fields.length > 0 ? (
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.fieldId} className="flex min-w-0 flex-col gap-0.5">
              <dt className="eb-muted-ink text-sm font-semibold">{renderInlineEmphasis(field.label)}</dt>
              <dd className="min-w-0 break-all text-sm font-medium">{renderInlineEmphasis(field.value)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {lines && lines.length > 0 ? (
        <div className="flex flex-col gap-1">
          {lines.map((line) => (
            <p key={line.lineId} className="min-w-0 break-words text-pretty text-sm">
              {renderInlineEmphasis(line.text)}
            </p>
          ))}
        </div>
      ) : null}
    </article>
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

function captionText(host: EbookRuntimeHost, blockId: string, caption?: string): string | undefined {
  const { source, translated } = bilingualText(host, caption, translationKey.caption(blockId))
  if (source && translated) return `${source} · ${translated}`
  return source ?? translated
}

export function ContentBlockView({ block }: { block: EbookContentBlock }): ReactNode {
  const { coreKit, capabilities } = useKit()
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
      return block.payload.level === 1 ? (
        <coreKit.ChapterHeader
          title={block.payload.title}
          subtitle={block.payload.subtitle}
          translation={tr(translationKey.block(block.blockId), block.payload.title)}
          badge={resolvedBadge}
          appearance={block.appearance}
          audioCue={headingAudio}
        />
      ) : (
        <coreKit.SectionHeading
          title={block.payload.title}
          subtitle={block.payload.subtitle}
          translation={tr(translationKey.block(block.blockId), block.payload.title)}
          badge={resolvedBadge}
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
      if (!guideVisible) {
        if (!studyGuide.isPrimaryMaskedNote(block.blockId)) {
          return null
        }
        const hint = studyGuide.hiddenHintForNote(block.blockId)
        return (
          <coreKit.NoteCallout
            tone={block.payload.tone}
            title={noteTitle}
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
          body={block.payload.body}
          translation={translated}
          continuation={block.payload.continuation}
          appearance={block.appearance}
          marker={block.payload.marker}
          level={block.payload.level}
        >
          {block.payload.body ? <p className="max-w-prose whitespace-pre-line text-pretty">{renderInlineEmphasis(block.payload.body)}</p> : null}
          {translated ? (
            <p
              lang={host.translationLang}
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
      const gridClass = vocabGridClass(block.kind, columns)
      const wrapperClass =
        block.kind === 'glossary-box' && mode === 'crafted'
          ? 'eb-glossary-surface flex flex-col gap-3 rounded-2xl p-4'
          : 'flex flex-col gap-3'
      return (
        <div data-vocab-kind={block.kind} className={wrapperClass}>
          {block.payload.title ? <h3 className="text-sm font-semibold">{renderInlineEmphasis(block.payload.title)}</h3> : null}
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
      const isTranslationBox = block.appearance === 'translation-box'
      const boxedTranslations = isTranslationBox
        ? block.payload.lines.flatMap((line) => {
            const text = tr(translationKey.line(line.lineId), line.text)
            if (!text) return []
            return [{ lineId: line.lineId, speaker: speakerMap.get(line.speakerId) ?? line.speakerId, text }]
          })
        : []
      const hasSceneImages = block.payload.lines.some((line) => line.assetId !== undefined)
      const renderDialogueLine = (line: (typeof block.payload.lines)[number], idx: number) => {
        const item = (
          <coreKit.DialogueItem
            key={line.lineId}
            speaker={speakerMap.get(line.speakerId) ?? line.speakerId}
            translation={isTranslationBox ? undefined : tr(translationKey.line(line.lineId), line.text)}
            translationLang={host.translationLang}
            appearance={block.appearance}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-pretty">{renderInlineEmphasis(line.text)}</p>
              {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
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
      const scenes = hasSceneImages ? groupLinesByScene(block.payload.lines) : null
      return (
        <div data-appearance={block.appearance} className="eb-dialogue flex flex-col gap-3">
          {hasHeader ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {block.payload.title ? <h3 className="text-sm font-semibold text-foreground">{renderInlineEmphasis(block.payload.title)}</h3> : null}
              {block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : null}
            </div>
          ) : null}
          {scenes ? (
            <div className="flex flex-col gap-3">
              {scenes.map((scene, sceneIdx) => {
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
                  <div
                    key={scene.key}
                    data-line-scene={scene.assetId ? '' : undefined}
                    data-group-start={scene.groupStart ? 'true' : undefined}
                    className={`eb-line-scene flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-4 ${
                      scene.groupStart && sceneIdx > 0 ? 'border-t border-[var(--eb-paper-edge)]/60 pt-3' : ''
                    }`}
                  >
                    {scene.assetId ? (
                      imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={alt}
                          data-media-slot={scene.assetId}
                          className="max-h-48 w-auto shrink-0 rounded-xl object-contain sm:w-44"
                        />
                      ) : (
                        <div
                          role="img"
                          aria-label={alt}
                          lang={useMetaAlt ? host.translationLang : undefined}
                          data-media-slot={scene.assetId}
                          style={aspectStyle}
                          className="eb-image-placeholder flex min-h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border p-3 text-center text-xs sm:w-44"
                        >
                          <span className="line-clamp-4">{renderInlineEmphasis(rawAlt)}</span>
                        </div>
                      )
                    ) : null}
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      {scene.lines.map((line, idx) => renderDialogueLine(line, idx))}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {block.payload.lines.map((line, idx) => renderDialogueLine(line, idx))}
            </div>
          )}
          {boxedTranslations.length > 0 ? (
            <div
              data-dialogue-translation-box=""
              lang={host.translationLang}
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

    case 'reading-passage':
      return (
        <article className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {block.payload.title ? <h3 data-free-name="" className="text-balance text-base font-semibold text-foreground">{renderInlineEmphasis(block.payload.title)}</h3> : null}
            {block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : null}
          </div>
          <div className="flex flex-col gap-3">
            {block.payload.paragraphs.map((para) => {
              const translated = tr(translationKey.line(para.lineId), para.text)
              const avatarSrc = para.avatarAssetId ? host.resolveMediaUrl(para.avatarAssetId) : null
              return (
                <div key={para.lineId} data-paragraph={para.lineId} className="flex items-start gap-3">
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
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    {para.speaker ? <span className="text-sm font-bold text-foreground">{renderInlineEmphasis(para.speaker)}</span> : null}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="max-w-prose whitespace-pre-line text-pretty text-base leading-relaxed text-foreground">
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
                </div>
              )
            })}
          </div>
        </article>
      )

    case 'grammar-box': {
      const explainSource = block.payload.explanation
      const explainTranslated = resolveTranslation(host, translationKey.explain(block.blockId), explainSource)
      const rawTitle = block.payload.title.replace(/^[•·●]\s*/, '').trim()
      return (
        <section data-grammar-box={block.blockId} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span aria-hidden="true" className="eb-grammar-dot size-2.5 shrink-0 rounded-full" />
            <h3 className="eb-accent-ink text-lg font-extrabold tracking-tight">
              {renderInlineEmphasis(rawTitle || block.payload.title)}
            </h3>
            {block.payload.pattern ? (
              <span className="eb-grammar-pattern inline-flex items-center rounded-md border px-2.5 py-0.5 text-sm font-semibold">
                {renderInlineEmphasis(block.payload.pattern)}
              </span>
            ) : null}
          </div>
          {explainSource ? (
            <p className="max-w-prose text-pretty text-sm leading-relaxed text-[var(--eb-ink)] sm:pl-5">
              {renderInlineEmphasis(explainSource)}
            </p>
          ) : null}
          {explainTranslated ? (
            <p lang={host.translationLang} className="eb-muted-ink max-w-prose text-pretty text-sm leading-relaxed sm:pl-5">
              {renderInlineEmphasis(explainTranslated)}
            </p>
          ) : null}
          {block.payload.examples.length > 0 ? (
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
                      {renderInlineEmphasis(ex.text)}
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
      const isWordForms = block.appearance === 'word-forms'
      const wordFormIndentByLineId = new Map<string, string>()
      if (isWordForms) {
        let lastLeftPrefix = ''
        for (const line of block.payload.lines) {
          const splitMatch = /^(.+?\s+[–-]\s+)(.*)$/.exec(line.text)
          if (splitMatch) {
            lastLeftPrefix = splitMatch[1]!
          } else if (lastLeftPrefix.length > 0) {
            wordFormIndentByLineId.set(line.lineId, lastLeftPrefix)
          }
        }
      }
      const renderLine = (line: (typeof block.payload.lines)[number]) => {
        const translated = tr(translationKey.line(line.lineId), line.text)
        const callout = line.role === 'callout'
        const caption = line.role === 'caption'
        const wfIndent = isWordForms ? wordFormIndentByLineId.get(line.lineId) : undefined
        if (variant === 'ordering' && !callout && !caption) {
          return (
            <div key={line.lineId} className="eb-example-line flex flex-col gap-0.5">
              <div className="eb-example-line-source flex items-start gap-2 text-base text-foreground">
                {line.speaker ? <span className="shrink-0 font-medium">{renderInlineEmphasis(line.speaker)}</span> : null}
                <p className="min-w-0 flex-1 whitespace-pre-line text-pretty">{renderInlineEmphasis(line.text)}</p>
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
                <p className="whitespace-pre-line text-pretty">{renderInlineEmphasis(line.text)}</p>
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
              <p className="whitespace-pre-line text-pretty">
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
                {renderInlineEmphasis(line.text)}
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
      const resolvedLabel =
        labelParts !== undefined
          ? labelParts.source && labelParts.translated
            ? `${labelParts.source} · ${labelParts.translated}`
            : (labelParts.source ?? labelParts.translated)
          : variant === 'ordering' || block.appearance !== undefined
            ? undefined
            : host.t('ebook.example.defaultLabel')
      const hasFramedScenes = framed.some((line) => line.assetId !== undefined)
      const framedBody = hasFramedScenes ? (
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
              <div
                key={scene.key}
                data-line-scene={scene.assetId ? '' : undefined}
                data-group-start={scene.groupStart ? 'true' : undefined}
                className={`eb-line-scene flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-4 ${
                  scene.groupStart && sceneIdx > 0 ? 'border-t border-[var(--eb-paper-edge)]/60 pt-3' : ''
                }`}
              >
                {scene.assetId ? (
                  imgSrc ? (
                    <img src={imgSrc} alt={alt} data-media-slot={scene.assetId} className="max-h-48 w-auto shrink-0 rounded-xl object-contain sm:w-44" />
                  ) : (
                    <div
                      role="img"
                      aria-label={alt}
                      lang={useMetaAlt ? host.translationLang : undefined}
                      data-media-slot={scene.assetId}
                      style={aspectStyle}
                      className="eb-image-placeholder flex min-h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border p-3 text-center text-xs sm:w-44"
                    >
                      <span className="line-clamp-4">{renderInlineEmphasis(rawAlt)}</span>
                    </div>
                  )
                ) : null}
                <div className="flex min-w-0 flex-1 flex-col gap-2">{scene.lines.map(renderLine)}</div>
              </div>
            )
          })}
        </div>
      ) : (
        framed.map((line, idx) =>
          line.groupStart ? (
            <div
              key={line.lineId}
              data-group-start="true"
              className={idx > 0 ? 'mt-2 border-t border-[var(--eb-paper-edge)]/60 pt-3' : undefined}
            >
              {renderLine(line)}
            </div>
          ) : (
            renderLine(line)
          ),
        )
      )
      const frame = (
        <coreKit.ExampleFrame label={resolvedLabel} variant={variant} appearance={block.appearance}>
          {framedBody}
        </coreKit.ExampleFrame>
      )
      if (captions.length === 0) return frame
      return (
        <div data-example-captioned="" className="flex flex-col gap-3">
          {frame}
          {captions.map(renderLine)}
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
        span: group.span,
        translated: group.label.length > 0 ? tr(translationKey.columnGroup(block.blockId, idx), group.label) : undefined,
      }))
      const resolvedHeaderCells = block.payload.headerCells?.map((cell) => ({
        content: renderCueTableCell(host, block.blockId, cell),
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
          audioCue={block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : undefined}
          layout={block.payload.layout}
          appearance={block.appearance}
          headers={block.payload.headers}
          headerCells={resolvedHeaderCells}
          headerColumns={block.payload.headerColumns}
          cellEmpty={cellEmpty}
          rows={block.payload.rows.map((row, rowIdx) => {
            const rowHasCellTranslations = cueTableRowHasCellTranslations(row)
            const rowTr = rowHasCellTranslations ? undefined : tr(translationKey.line(row.lineId))
            let lastVisibleIdx = row.cells.length - 1
            for (let idx = row.cells.length - 1; idx >= 0; idx -= 1) {
              const hiddenByFirst = idx === 0 && firstSpans?.[rowIdx] === 0
              const hiddenBySecond = idx === 1 && secondSpans?.[rowIdx] === 0
              if (!hiddenByFirst && !hiddenBySecond) {
                lastVisibleIdx = idx
                break
              }
            }
            return row.cells.map((cell, cellIdx) => {
              const rendered =
                cellIdx === 0 && row.group !== undefined ? (
                  <BookTableGroupLabel
                    key={`group-${row.lineId}`}
                    translated={showTr ? resolveTranslation(host, translationKey.rowGroup(block.blockId, row.group)) : undefined}
                    translationLang={host.translationLang}
                  >
                    {renderCueTableCell(host, block.blockId, cell)}
                  </BookTableGroupLabel>
                ) : (
                  renderCueTableCell(host, block.blockId, cell)
                )
              if (rowTr && cellIdx === lastVisibleIdx) {
                return (
                  <div key={`row-tr-${row.lineId}`} className="flex flex-col gap-0.5">
                    <div>{rendered}</div>
                    <p lang={host.translationLang} className="tr-translation-vi eb-muted-ink text-pretty text-xs font-normal leading-5">
                      {renderInlineEmphasis(rowTr)}
                    </p>
                  </div>
                )
              }
              return rendered
            })
          })}
          columnGroups={resolvedColumnGroups}
          firstCellSpans={firstSpans}
          secondCellSpans={secondSpans}
          cellMeta={cellMeta}
          headerHidden={block.payload.headerHidden}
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
      return (
        <coreKit.IllustrationFrame
          src={host.resolveMediaUrl(block.payload.assetId)}
          alt={alt}
          caption={caption}
          assetId={block.payload.assetId}
        />
      )
    }

    case 'illustration-gallery':
      return (
        <capabilities.IllustrationGallery
          columns={block.payload.columns}
          appearance={block.appearance}
          items={block.payload.items.map((item) => {
            const { source, translated } = bilingualText(host, item.caption, translationKey.item(item.itemId))
            return {
              itemId: item.itemId,
              src: host.resolveMediaUrl(item.assetId),
              alt: item.alt,
              caption: source && translated ? `${source} · ${translated}` : (source ?? translated),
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
      const isOverlay = block.appearance === 'overlay'
      const isNumbers = block.appearance === 'numbers'
      return (
        <div data-appearance={block.appearance} className="flex flex-col gap-3">
          {diagramCaption && isOverlay ? (
            <p data-diagram-caption="top" className="eb-diagram-caption-top text-center text-pretty text-base font-bold">
              {renderInlineEmphasis(diagramCaption)}
            </p>
          ) : null}
          <capabilities.LabeledDiagramOverlay
            src={diagramSrc}
            alt={tr(translationKey.alt(block.blockId)) ?? block.payload.alt}
            appearance={block.appearance}
            assetId={block.payload.assetId}
          >
            {diagramSrc !== null
              ? block.payload.hotspots.map((spot, idx) => {
                  const pinText = spot.marker ?? String(idx + 1)
                  const pinAriaLabel = isNumbers ? stripInlineEmphasis(spot.label) : `${pinText}. ${stripInlineEmphasis(spot.label)}`
                  return (
                    <button
                      key={`pin-${spot.itemId}`}
                      type="button"
                      data-diagram-pin={spot.itemId}
                      aria-label={pinAriaLabel}
                      style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                      onClick={() => handleSpotSelect(spot)}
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
          {diagramCaption && !isOverlay ? (
            <p data-diagram-caption="" className="eb-muted-ink text-center text-pretty text-sm font-medium">
              {renderInlineEmphasis(diagramCaption)}
            </p>
          ) : null}
          {isNumbers ? null : (
            <div className={isOverlay ? 'grid grid-cols-1 gap-2 sm:hidden' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
              {block.payload.hotspots.map((spot, idx) => {
                const meaning = spot.vocabId ? host.translations[translationKey.vocab(spot.vocabId)] : undefined
                return (
                  <coreKit.VocabChip
                    key={spot.itemId}
                    term={spot.label}
                    subtext={meaning}
                    media={<coreKit.ItemNumber value={spot.marker ?? idx + 1} />}
                    saved={spot.vocabId !== undefined && host.savedVocabKeys.has(spot.vocabId)}
                    onSelect={() => handleSpotSelect(spot)}
                  />
                )
              })}
            </div>
          )}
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
