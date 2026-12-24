import { createContext, useContext, type ReactNode } from 'react'

import { useHost } from '../kit/context.tsx'
import { renderInlineEmphasis } from '../primitives/index.ts'
import { translationKey, type EbookBlock } from '../schema/index.ts'
import { resolveTranslation } from './translation-text.ts'

export type ArtifactCardBlock = Extract<EbookBlock, { kind: 'artifact-card' }>
export type ArtifactField = NonNullable<ArtifactCardBlock['payload']['fields']>[number]
export type ArtifactLine = NonNullable<ArtifactCardBlock['payload']['lines']>[number]

export function ArtifactShell({
  variant,
  className,
  tone,
  bare = false,
  children,
}: {
  variant: string
  className: string
  tone?: string
  bare?: boolean
  children: ReactNode
}): ReactNode {
  return (
    <article
      data-artifact-variant={variant}
      data-artifact-tone={tone}
      className={`${bare ? '' : 'overflow-hidden rounded-2xl border shadow-xs '}${className}`}
    >
      {children}
    </article>
  )
}

/** Translation of the title of the card being drawn; every variant prints it under its own title. */
export const ArtifactTitleTranslationContext = createContext<string | undefined>(undefined)

export function ArtifactTitleTranslation(): ReactNode {
  const host = useHost()
  const text = useContext(ArtifactTitleTranslationContext)
  if (text === undefined) return null
  return (
    <span data-title-translation="" lang={host.translationLang} className="block whitespace-pre-line text-pretty text-sm font-medium normal-case tracking-normal">
      {renderInlineEmphasis(text)}
    </span>
  )
}

export function ArtifactTitle({ title, className = '' }: { title?: string; className?: string }): ReactNode {
  if (!title) return null
  return <h3 className={`min-w-0 max-w-full break-words text-base font-extrabold tracking-tight ${className}`}>
      {renderInlineEmphasis(title)}
      <ArtifactTitleTranslation />
    </h3>
}

export function PlainCardLine({ text, translated }: { text: string; translated: string | undefined }): ReactNode {
  const printed = <p className="min-w-0 break-words text-pretty text-sm">{renderInlineEmphasis(text)}</p>
  if (!translated) return printed
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {printed}
      <p className="eb-muted-ink min-w-0 whitespace-pre-line break-words text-pretty text-sm">{renderInlineEmphasis(translated)}</p>
    </div>
  )
}

export function ArtifactPicture({ assetId, className }: { assetId?: string; className: string }): ReactNode {
  const host = useHost()
  if (!assetId) return null
  const src = host.resolveMediaUrl(assetId)
  if (!src) return <div aria-hidden="true" className={`eb-image-placeholder ${className}`} />
  return <img src={src} alt="" className={`object-cover ${className}`} />
}

export type FieldLayout = 'meta' | 'rows' | 'leaders' | 'boxes' | 'chips'

export function ArtifactFields({ fields, layout }: { fields?: readonly ArtifactField[]; layout: FieldLayout }): ReactNode {
  if (!fields || fields.length === 0) return null
  if (layout === 'meta') {
    return (
      <dl data-artifact-fields={layout} className="eb-muted-ink flex flex-wrap gap-x-3 gap-y-1 text-sm">
        {fields.map((field) => (
          <div key={field.fieldId} className="flex min-w-0 flex-wrap items-baseline gap-x-1">
            <dt className="min-w-0 break-words font-semibold">{renderInlineEmphasis(field.label)}</dt>
            <dd className="min-w-0 break-words">{renderInlineEmphasis(field.value)}</dd>
          </div>
        ))}
      </dl>
    )
  }
  if (layout === 'chips') {
    return (
      <dl data-artifact-fields={layout} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.fieldId} className="eb-soft-panel flex min-w-0 flex-col gap-0.5 rounded-xl border px-3 py-2">
            <dt className="eb-accent-ink text-sm font-bold">{renderInlineEmphasis(field.label)}</dt>
            <dd className="min-w-0 break-words text-sm font-medium">{renderInlineEmphasis(field.value)}</dd>
          </div>
        ))}
      </dl>
    )
  }
  if (layout === 'leaders') {
    return (
      <dl data-artifact-fields={layout} className="flex flex-col gap-2 text-sm">
        {fields.map((field) => (
          <div key={field.fieldId} className="flex min-w-0 items-baseline gap-2">
            <dt className="min-w-0 shrink break-words font-semibold">{renderInlineEmphasis(field.label)}</dt>
            <span aria-hidden="true" className="min-w-4 flex-1 border-b border-dotted border-[var(--eb-field-edge)]" />
            <dd className="min-w-0 max-w-[65%] shrink-0 break-words text-right font-bold tabular-nums">{renderInlineEmphasis(field.value)}</dd>
          </div>
        ))}
      </dl>
    )
  }
  return (
    <dl data-artifact-fields={layout} className="flex flex-col divide-y divide-[var(--eb-paper-edge)] text-sm">
      {fields.map((field) => (
        <div
          key={field.fieldId}
          className="grid grid-cols-1 gap-1 py-2 first:pt-0 last:pb-0 sm:grid-cols-[minmax(7rem,32%)_minmax(0,1fr)] sm:items-baseline sm:gap-4"
        >
          <dt className="eb-muted-ink font-semibold">{renderInlineEmphasis(field.label)}</dt>
          <dd
            className={
              layout === 'boxes'
                ? 'min-w-0 break-words rounded-md border border-[var(--eb-field-edge)] bg-[var(--eb-paper)] px-2.5 py-1 font-medium'
                : 'min-w-0 break-words font-medium'
            }
          >
            {renderInlineEmphasis(field.value)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function QuietFields({
  fields,
  layout,
  className = '',
  valueClassName = '',
}: {
  fields?: readonly ArtifactField[]
  layout: string
  className?: string
  valueClassName?: string
}): ReactNode {
  if (!fields || fields.length === 0) return null
  return (
    <dl data-artifact-fields={layout} className={`flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 ${className}`}>
      {fields.map((field) => (
        <div key={field.fieldId} className="flex min-w-0 items-baseline">
          <dt className="sr-only">{renderInlineEmphasis(field.label)}</dt>
          <dd className={`min-w-0 break-words ${valueClassName}`}>{renderInlineEmphasis(field.value)}</dd>
        </div>
      ))}
    </dl>
  )
}

export type LineLayout = 'paragraphs' | 'bullets' | 'numbered' | 'ruled' | 'qa' | 'mail' | 'article' | 'centered' | 'opening' | 'verse' | 'signature'

const PARAGRAPH_LAYOUT_CLASS: Partial<Record<LineLayout, string>> = {
  article: 'gap-2.5 indent-4',
  centered: 'items-center gap-1 text-center',
  opening: 'items-center gap-1 text-center',
  verse: 'items-center gap-1.5 text-center',
  signature: 'items-end gap-1 text-right font-semibold',
}

export function LineText({ line, quoted = false }: { line: ArtifactLine; quoted?: boolean }): ReactNode {
  const host = useHost()
  const text = quoted ? line.text.slice(2) : line.text
  const translated = resolveTranslation(host, translationKey.line(line.lineId), text)
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span data-artifact-line-text="" className="max-w-prose whitespace-pre-line break-words text-pretty text-sm leading-relaxed">{renderInlineEmphasis(text)}</span>
      {translated ? (
        <span lang={host.translationLang} className="eb-muted-ink max-w-prose whitespace-pre-line break-words text-pretty text-sm">
          {renderInlineEmphasis(translated)}
        </span>
      ) : null}
    </span>
  )
}

export function ArtifactLines({ lines, layout }: { lines?: readonly ArtifactLine[]; layout: LineLayout }): ReactNode {
  if (!lines || lines.length === 0) return null
  if (layout === 'bullets' || layout === 'numbered') {
    const List = layout === 'numbered' ? 'ol' : 'ul'
    return (
      <List data-artifact-lines={layout} className="flex flex-col gap-2">
        {lines.map((line, idx) => (
          <li key={line.lineId} className="flex min-w-0 items-start gap-2.5">
            {layout === 'numbered' ? (
              <span className="eb-accent-ink w-5 shrink-0 text-sm font-extrabold tabular-nums">
                {idx + 1}.
              </span>
            ) : (
              <span aria-hidden="true" className="eb-artifact-notice-bullet mt-[0.55em] size-1.5 shrink-0 rounded-full" />
            )}
            <LineText line={line} />
          </li>
        ))}
      </List>
    )
  }
  if (layout === 'qa') {
    return (
      <div data-artifact-lines={layout} className="flex flex-col gap-3">
        {lines.map((line, idx) => (
          <div key={line.lineId} className={`flex min-w-0 items-start gap-3 ${idx % 2 === 1 ? 'eb-soft-panel rounded-xl border p-3' : ''}`}>
            <span className="eb-accent-ink shrink-0 text-2xl font-black leading-none">
              {idx % 2 === 0 ? 'Q' : 'A'}
            </span>
            <LineText line={line} />
          </div>
        ))}
      </div>
    )
  }
  if (layout === 'ruled') {
    return (
      <div data-artifact-lines={layout} className="eb-notebook-surface flex flex-col rounded-xl border px-4 py-2">
        {lines.map((line) => (
          <div key={line.lineId} className="flex min-w-0 border-b border-[var(--eb-notebook-rule)] py-2 last:border-b-0">
            <LineText line={line} />
          </div>
        ))}
      </div>
    )
  }
  return (
    <div data-artifact-lines={layout} className={`flex max-w-full flex-col ${PARAGRAPH_LAYOUT_CLASS[layout] ?? 'gap-2'}`}>
      {lines.map((line) =>
        layout === 'mail' && line.text.startsWith('> ') ? (
          <blockquote key={line.lineId} data-artifact-quote="" className="eb-muted-ink flex min-w-0 border-l-4 border-[var(--eb-paper-edge)] pl-3">
            <LineText line={line} quoted />
          </blockquote>
        ) : (
          <div key={line.lineId} className="flex min-w-0 max-w-full">
            <LineText line={line} />
          </div>
        ),
      )}
    </div>
  )
}
