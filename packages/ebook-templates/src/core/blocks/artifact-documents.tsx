import type { ReactNode } from 'react'

import { renderInlineEmphasis } from '../primitives/index.ts'
import { splitArtifactLines } from '../schema/index.ts'
import {
  ArtifactFields,
  ArtifactLines,
  ArtifactPicture,
  ArtifactShell,
  ArtifactTitle,
  LineText,
  QuietFields,
  type ArtifactCardBlock,
} from './artifact-parts.tsx'

type ArtifactView = (props: { block: ArtifactCardBlock }) => ReactNode

function splitFirstLine(text: string | undefined): [string | undefined, string | undefined] {
  if (text === undefined) return [undefined, undefined]
  const cut = text.indexOf('\n')
  if (cut === -1) return [text, undefined]
  const rest = text.slice(cut + 1).trim()
  return [text.slice(0, cut).trim(), rest.length > 0 ? rest : undefined]
}

function NewsArticle({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines, avatarAssetId } = block.payload
  const [headline, deck] = splitFirstLine(title)
  return (
    <ArtifactShell variant="news-article" className="flex flex-col gap-3 border-[var(--eb-field-edge)] bg-[var(--eb-paper)] p-4 text-[var(--eb-ink)] sm:p-6">
      {headline ? (
        <header className="flex min-w-0 flex-col gap-1 border-b-4 border-double border-[var(--eb-field-edge)] pb-3">
          <ArtifactTitle title={headline} className="text-lg leading-snug sm:text-xl" />
          {deck ? (
            <p data-artifact-deck="" className="eb-muted-ink min-w-0 whitespace-pre-line break-words text-sm font-semibold">
              {renderInlineEmphasis(deck)}
            </p>
          ) : null}
        </header>
      ) : null}
      <ArtifactPicture assetId={avatarAssetId} className="h-44 w-full rounded-lg sm:h-56" />
      <ArtifactLines lines={lines} layout="article" />
      <QuietFields fields={fields} layout="source" className="eb-muted-ink justify-end text-right text-sm" />
    </ArtifactShell>
  )
}

function HeadlineClipping({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="headline-clipping" bare className="mx-auto flex w-full max-w-md flex-col text-[var(--eb-ink)]">
      <div className="eb-artifact-clipping flex flex-col items-center gap-2 rounded-t-md border border-b-0 px-5 pb-3 pt-5 text-center">
        <ArtifactTitle title={title} className="whitespace-pre-line text-lg leading-snug sm:text-xl" />
        <ArtifactLines lines={lines} layout="centered" />
        <QuietFields fields={fields} layout="source" className="eb-muted-ink justify-center text-sm" />
      </div>
      <div aria-hidden="true" data-artifact-torn="" className="eb-artifact-torn h-3 w-full" />
    </ArtifactShell>
  )
}

function CeremonyCard({ block, tone }: { block: ArtifactCardBlock; tone: 'celebration' | 'mourning' }): ReactNode {
  const { title, fields, lines = [] } = block.payload
  const { opening, closing } = splitArtifactLines(lines)
  const frame = tone === 'celebration' ? 'border-[var(--eb-accent)]' : 'border-[var(--eb-ink)]'
  return (
    <ArtifactShell
      variant={block.payload.variant}
      tone={tone}
      className={`mx-auto w-full max-w-lg border-4 border-double bg-[var(--eb-paper)] p-1.5 text-[var(--eb-ink)] ${frame}`}
    >
      <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--eb-paper-edge)] px-4 py-5 text-center sm:px-6">
        <ArtifactTitle title={title} className="text-lg" />
        <ArtifactLines lines={opening} layout="opening" />
        {fields && fields.length > 0 ? (
          <dl data-artifact-fields="ceremony" className="flex min-w-0 max-w-full flex-col gap-1 text-left text-sm">
            {fields.map((field) => (
              <div key={field.fieldId} className="flex min-w-0 items-baseline gap-1.5">
                <span aria-hidden="true" className="shrink-0">
                  ○
                </span>
                <dt className="shrink-0 font-semibold">{renderInlineEmphasis(field.label)}</dt>
                <span aria-hidden="true" className="shrink-0">
                  :
                </span>
                <dd className="min-w-0 break-words">{renderInlineEmphasis(field.value)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {closing.map((line) => (
          <div key={line.lineId} data-artifact-closing="" className="flex min-w-0 max-w-full font-semibold">
            <LineText line={line} />
          </div>
        ))}
      </div>
    </ArtifactShell>
  )
}

function Invitation({ block }: { block: ArtifactCardBlock }): ReactNode {
  return <CeremonyCard block={block} tone="celebration" />
}

function Obituary({ block }: { block: ArtifactCardBlock }): ReactNode {
  return <CeremonyCard block={block} tone="mourning" />
}

function BioCard({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines, avatarAssetId } = block.payload
  const name = (
    <>
      <ArtifactTitle title={title} />
      <QuietFields fields={fields} layout="years" className={`eb-muted-ink text-sm ${avatarAssetId ? 'justify-center' : ''}`} />
    </>
  )
  return (
    <ArtifactShell
      variant="bio-card"
      className={`grid grid-cols-1 gap-4 border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] p-4 text-[var(--eb-ink)] ${
        avatarAssetId ? 'sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-start' : ''
      }`}
    >
      {avatarAssetId ? (
        <figure className="flex min-w-0 flex-col items-center gap-1.5 text-center">
          <ArtifactPicture assetId={avatarAssetId} className="aspect-[4/5] w-28 rounded-lg" />
          <figcaption className="flex min-w-0 max-w-full flex-col items-center gap-0.5">{name}</figcaption>
        </figure>
      ) : (
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">{name}</div>
      )}
      <ArtifactLines lines={lines} layout="bullets" />
    </ArtifactShell>
  )
}

function DictionaryEntry({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="dictionary-entry" className="flex flex-col gap-2 border-[var(--eb-field-edge)] bg-[var(--eb-paper)] px-4 py-3 text-[var(--eb-ink)] sm:px-5">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
        <ArtifactTitle title={title} className="text-lg" />
        <QuietFields
          fields={fields}
          layout="tags"
          className="gap-x-1.5 text-sm"
          valueClassName="rounded border border-[var(--eb-field-edge)] px-1 font-bold leading-tight"
        />
      </div>
      {lines && lines.length > 0 ? (
        <ol data-artifact-lines="senses" className="flex flex-col gap-1.5">
          {lines.map((line, idx) => (
            <li key={line.lineId} className="flex min-w-0 items-start gap-2">
              <span className="eb-accent-ink w-4 shrink-0 text-sm font-extrabold tabular-nums">{idx + 1}</span>
              <LineText line={line} />
            </li>
          ))}
        </ol>
      ) : null}
    </ArtifactShell>
  )
}

function AdSlogan({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell
      variant="ad-slogan"
      className="mx-auto flex w-full max-w-md flex-col gap-2 border-2 border-dotted border-[var(--eb-accent)] bg-[var(--eb-accent-soft)] px-4 py-3 text-[var(--eb-ink)]"
    >
      <div data-artifact-slogan-row="" className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <ArtifactTitle title={title} className="eb-accent-ink" />
        <QuietFields fields={fields} layout="contact" valueClassName="font-bold tabular-nums" />
      </div>
      <ArtifactLines lines={lines} layout="signature" />
    </ArtifactShell>
  )
}

function Lyrics({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines, avatarAssetId } = block.payload
  return (
    <ArtifactShell
      variant="lyrics"
      className="mx-auto flex w-full max-w-md flex-col items-center gap-3 border-[var(--eb-paper-edge)] bg-[var(--eb-accent-soft)] p-4 text-center text-[var(--eb-ink)] sm:p-5"
    >
      <div className="flex min-w-0 max-w-full items-baseline gap-1.5">
        <ArtifactTitle title={title} />
        <span aria-hidden="true" data-artifact-note="" className="eb-accent-ink shrink-0 font-bold">
          ♪
        </span>
      </div>
      <ArtifactPicture assetId={avatarAssetId} className="aspect-square w-36 rounded-lg" />
      <ArtifactLines lines={lines} layout="verse" />
      <ArtifactFields fields={fields} layout="meta" />
    </ArtifactShell>
  )
}

function SurveyForm({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="survey-form" className="eb-artifact-memo flex flex-col gap-3 p-4 sm:p-5">
      <ArtifactTitle title={title} className="text-center text-lg" />
      <ArtifactFields fields={fields} layout="meta" />
      {lines && lines.length > 0 ? (
        <ol data-artifact-lines="survey" className="flex flex-col gap-3">
          {lines.map((line, idx) => {
            const [question = '', options] = splitFirstLine(line.text)
            return (
              <li key={line.lineId} className="flex min-w-0 flex-col gap-1.5">
                <div className="flex min-w-0 items-start gap-2">
                  <span className="w-7 shrink-0 text-sm font-bold tabular-nums">({idx + 1})</span>
                  <LineText line={{ ...line, text: question }} />
                </div>
                {options ? (
                  <p data-artifact-options="" className="min-w-0 whitespace-pre-line break-words pl-9 text-sm">
                    {renderInlineEmphasis(options)}
                  </p>
                ) : (
                  <div aria-hidden="true" data-artifact-answer-rule="" className="ml-9 h-6 border-b border-dashed border-[var(--eb-field-edge)]" />
                )}
              </li>
            )
          })}
        </ol>
      ) : null}
    </ArtifactShell>
  )
}

export const DOCUMENT_ARTIFACT_VARIANTS: Readonly<Record<string, ArtifactView>> = {
  'news-article': NewsArticle,
  'headline-clipping': HeadlineClipping,
  invitation: Invitation,
  obituary: Obituary,
  'bio-card': BioCard,
  'dictionary-entry': DictionaryEntry,
  'ad-slogan': AdSlogan,
  lyrics: Lyrics,
  'survey-form': SurveyForm,
}
