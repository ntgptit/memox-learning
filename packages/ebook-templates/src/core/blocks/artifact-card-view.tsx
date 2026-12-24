import type { ReactNode } from 'react'

import { useEbookRenderContext, useHost } from '../kit/context.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import { translationKey, type EbookBlock } from '../schema/index.ts'
import { renderExtendedArtifactVariant } from './artifact-card-extra.tsx'
import { ArtifactTitleTranslation, ArtifactTitleTranslationContext, PlainCardLine } from './artifact-parts.tsx'
import { renderArtifactVariant } from './artifact-variants.tsx'
import { resolveTranslation, titleTranslation } from './translation-text.ts'

type ArtifactCardBlock = Extract<EbookBlock, { kind: 'artifact-card' }>

export function ArtifactCardView({ block }: { block: ArtifactCardBlock }): ReactNode {
  const host = useHost()
  return (
    <ArtifactTitleTranslationContext.Provider value={titleTranslation(host, translationKey.block(block.blockId), block.payload.title)}>
      <ArtifactCardBody block={block} />
    </ArtifactTitleTranslationContext.Provider>
  )
}

function ArtifactCardBody({ block }: { block: ArtifactCardBlock }): ReactNode {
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
      <article data-artifact-variant={variant} className="eb-chip-surface overflow-hidden rounded-2xl border shadow-xs">
        {title ? (
          <header className={mode === 'crafted' ? 'eb-artifact-banner border-b px-4 py-2.5 text-base font-extrabold tracking-wide' : 'eb-artifact-banner border-b px-4 py-2.5 text-base font-bold'}>
            {renderInlineEmphasis(title)}
            <ArtifactTitleTranslation />
          </header>
        ) : null}
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
          {avatarSrc ? <img src={avatarSrc} alt={stripInlineEmphasis(title) ?? ''} className="size-20 shrink-0 rounded-xl border border-[var(--eb-paper-edge)] object-cover" /> : null}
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
                  <PlainCardLine key={line.lineId} text={line.text} translated={tr(translationKey.line(line.lineId))} />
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
      <article data-artifact-variant={variant} className="eb-chip-surface overflow-hidden rounded-2xl border shadow-xs">
        <header className="eb-artifact-banner flex items-center gap-3 border-b px-4 py-3">
          {avatarSrc ? <img src={avatarSrc} alt={stripInlineEmphasis(title) ?? ''} className="size-10 shrink-0 rounded-full border border-[var(--eb-paper-edge)] object-cover" /> : null}
          {title ? <h3 className="min-w-0 break-words text-base font-bold">{renderInlineEmphasis(title)}<ArtifactTitleTranslation /></h3> : null}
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
      <article data-artifact-variant={variant} className="eb-artifact-memo overflow-hidden rounded-2xl border shadow-xs">
        <div aria-hidden="true" className="eb-artifact-memo-bar h-1.5 w-full" />
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          {title || avatarSrc ? (
            <header className="eb-artifact-memo-header flex items-center gap-3 border-b pb-2.5">
              {avatarSrc ? <img src={avatarSrc} alt={stripInlineEmphasis(title) ?? ''} className="size-10 shrink-0 rounded-lg border border-[var(--eb-paper-edge)] object-cover" /> : null}
              {title ? <h3 className="eb-accent-ink min-w-0 break-words text-base font-bold tracking-tight">{renderInlineEmphasis(title)}<ArtifactTitleTranslation /></h3> : null}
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
                    <p className="max-w-prose whitespace-pre-line text-pretty text-sm leading-relaxed">{renderInlineEmphasis(line.text)}</p>
                    {translated ? <p className="eb-muted-ink max-w-prose whitespace-pre-line text-pretty text-sm">{renderInlineEmphasis(translated)}</p> : null}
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
      <article data-artifact-variant={variant} className="eb-artifact-letter overflow-hidden rounded-2xl border shadow-xs">
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          {title || avatarSrc ? (
            <header className="eb-artifact-letter-header flex items-center gap-3 border-b pb-3">
              {avatarSrc ? <img src={avatarSrc} alt={stripInlineEmphasis(title) ?? ''} className="size-11 shrink-0 rounded-full border border-[var(--eb-paper-edge)] object-cover" /> : null}
              {title ? <h3 className="eb-accent-ink min-w-0 break-words text-base font-bold tracking-tight">{renderInlineEmphasis(title)}<ArtifactTitleTranslation /></h3> : null}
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
                    <p className="max-w-prose whitespace-pre-line text-pretty text-base leading-loose">{renderInlineEmphasis(line.text)}</p>
                    {translated ? <p className="eb-muted-ink max-w-prose whitespace-pre-line text-pretty text-sm leading-relaxed">{renderInlineEmphasis(translated)}</p> : null}
                  </div>
                )
              })}
            </div>
          ) : null}
        </div>
      </article>
    )
  }

  return renderExtendedArtifactVariant({ variant, title, fields, lines, avatarSrc, tr })
}
