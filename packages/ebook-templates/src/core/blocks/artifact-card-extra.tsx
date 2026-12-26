import type { ReactNode } from 'react'

import { renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import { translationKey, type EbookBlock } from '../schema/index.ts'
import { ArtifactTitleTranslation, PlainCardLine } from './artifact-parts.tsx'

type ArtifactCardBlock = Extract<EbookBlock, { kind: 'artifact-card' }>

export function renderExtendedArtifactVariant({
  variant,
  title,
  fields,
  lines,
  avatarSrc,
  tr,
}: {
  variant: ArtifactCardBlock['payload']['variant']
  title?: string
  fields?: ArtifactCardBlock['payload']['fields']
  lines?: ArtifactCardBlock['payload']['lines']
  avatarSrc: string | null
  tr: (key: string, source?: string) => string | undefined
}): ReactNode | undefined {
  if (variant === 'sms') {
    return (
      <article data-artifact-variant={variant} className="eb-artifact-sms mx-auto w-full max-w-lg overflow-hidden rounded-2xl border shadow-xs">
        {title || avatarSrc ? (
          <header className="eb-artifact-sms-header flex items-center justify-between gap-3 border-b px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              {avatarSrc ? <img src={avatarSrc} alt="" className="size-9 shrink-0 rounded-full border border-[var(--eb-paper-edge)] object-cover" /> : null}
              {title ? <h3 className="min-w-0 break-words text-sm font-bold tracking-tight">{renderInlineEmphasis(title)}<ArtifactTitleTranslation /></h3> : null}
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
                <div key={line.lineId} className="eb-artifact-sms-bubble flex max-w-[92%] flex-col gap-1 self-start rounded-2xl rounded-tl-sm border px-3.5 py-2.5 shadow-2xs">
                  <p data-artifact-line-text="" className="min-w-0 whitespace-pre-line break-words text-pretty text-sm leading-relaxed">{renderInlineEmphasis(line.text)}</p>
                  {translated ? <p className="eb-muted-ink min-w-0 whitespace-pre-line break-words text-pretty text-sm">{renderInlineEmphasis(translated)}</p> : null}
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
      <article data-artifact-variant={variant} className="eb-artifact-ticket overflow-hidden rounded-2xl border shadow-xs">
        {title || avatarSrc ? (
          <header className="eb-artifact-ticket-header flex items-center gap-3 border-b px-4 py-3 sm:px-5">
            {avatarSrc ? <img src={avatarSrc} alt="" className="size-10 shrink-0 rounded-lg border border-[var(--eb-paper-edge)] object-cover" /> : null}
            {title ? <h3 className="eb-accent-ink min-w-0 break-words text-base font-extrabold tracking-tight">{renderInlineEmphasis(title)}<ArtifactTitleTranslation /></h3> : null}
          </header>
        ) : null}
        {fields && fields.length > 0 ? (
          <dl className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 sm:p-5">
            {fields.map((field) => (
              <div key={field.fieldId} className="eb-artifact-ticket-field flex min-w-0 flex-col gap-0.5 rounded-xl border px-3 py-2">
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
                    <p className="max-w-prose whitespace-pre-line break-words text-pretty text-sm leading-relaxed">{renderInlineEmphasis(line.text)}</p>
                    {translated ? <p className="eb-muted-ink max-w-prose whitespace-pre-line break-words text-pretty text-sm">{renderInlineEmphasis(translated)}</p> : null}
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
      <article data-artifact-variant={variant} className="eb-artifact-notice overflow-hidden rounded-2xl border-2 shadow-xs">
        <div aria-hidden="true" className="eb-artifact-notice-bar h-1.5 w-full" />
        {title || avatarSrc ? (
          <header className="eb-artifact-notice-header flex items-center gap-3 border-b px-4 py-3 sm:px-5">
            <span aria-hidden="true" className="eb-artifact-notice-mark inline-flex size-6 shrink-0 items-center justify-center rounded-md text-sm font-extrabold">!</span>
            {avatarSrc ? <img src={avatarSrc} alt="" className="size-9 shrink-0 rounded-lg border border-[var(--eb-paper-edge)] object-cover" /> : null}
            {title ? <h3 className="eb-accent-ink min-w-0 break-words text-base font-extrabold tracking-tight">{renderInlineEmphasis(title)}<ArtifactTitleTranslation /></h3> : null}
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
                    <span aria-hidden="true" className="eb-artifact-notice-bullet mt-[0.55em] size-1.5 shrink-0 rounded-full" />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p className="max-w-prose whitespace-pre-line break-words text-pretty text-sm leading-relaxed">{renderInlineEmphasis(line.text)}</p>
                      {translated ? <p className="eb-muted-ink max-w-prose whitespace-pre-line break-words text-pretty text-sm">{renderInlineEmphasis(translated)}</p> : null}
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
      <article data-artifact-variant={variant} className="eb-artifact-form overflow-hidden rounded-2xl border shadow-xs">
        {title || avatarSrc ? (
          <header className="eb-artifact-form-header flex items-center gap-3 border-b px-4 py-3 sm:px-5">
            {avatarSrc ? <img src={avatarSrc} alt="" className="size-11 shrink-0 rounded-xl border border-[var(--eb-paper-edge)] object-cover" /> : null}
            {title ? <h3 className="min-w-0 break-words text-base font-extrabold tracking-tight">{renderInlineEmphasis(title)}<ArtifactTitleTranslation /></h3> : null}
          </header>
        ) : null}
        {fields && fields.length > 0 ? (
          <dl className="divide-y divide-[var(--eb-paper-edge)]">
            {fields.map((field) => (
              <div key={field.fieldId} className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-[minmax(8rem,34%)_minmax(0,1fr)] sm:items-baseline sm:gap-4 sm:px-5">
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
                  <p className="max-w-prose whitespace-pre-line break-words text-pretty text-sm leading-relaxed">{renderInlineEmphasis(line.text)}</p>
                  {translated ? <p className="eb-muted-ink max-w-prose whitespace-pre-line break-words text-pretty text-sm">{renderInlineEmphasis(translated)}</p> : null}
                </div>
              )
            })}
          </div>
        ) : null}
      </article>
    )
  }

  return (
    <article data-artifact-variant={variant} className="eb-chip-surface flex flex-col gap-3 rounded-2xl border-2 p-4 shadow-xs sm:p-5">
      <div className="flex items-center gap-3 border-b border-[var(--eb-paper-edge)]/70 pb-3">
        {avatarSrc ? <img src={avatarSrc} alt={stripInlineEmphasis(title) ?? ''} className="size-12 shrink-0 rounded-lg border border-[var(--eb-paper-edge)] object-cover" /> : null}
        {title ? <h3 className="min-w-0 break-words text-base font-extrabold tracking-tight">{renderInlineEmphasis(title)}<ArtifactTitleTranslation /></h3> : null}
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
            <PlainCardLine key={line.lineId} text={line.text} translated={tr(translationKey.line(line.lineId))} />
          ))}
        </div>
      ) : null}
    </article>
  )
}
