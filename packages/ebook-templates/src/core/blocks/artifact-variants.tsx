import type { ReactNode } from 'react'

import { renderInlineEmphasis } from '../primitives/index.ts'
import { DOCUMENT_ARTIFACT_VARIANTS } from './artifact-documents.tsx'
import { ArtifactFields, ArtifactLines, ArtifactPicture, ArtifactShell, ArtifactTitle, type ArtifactCardBlock, type ArtifactField } from './artifact-parts.tsx'
import { SURFACE_ARTIFACT_VARIANTS } from './artifact-surfaces.tsx'

const RATING_RE = /^(\d+(?:\.\d+)?)\s*\/\s*(5|10|100)$/

function ratingPercent(value: string): number | null {
  const match = RATING_RE.exec(value)
  if (!match) return null
  const score = Number(match[1])
  const max = Number(match[2])
  return score <= max ? (score / max) * 100 : null
}

function RatingBar({ field, pct }: { field: ArtifactField; pct: number }): ReactNode {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="eb-muted-ink font-semibold">{renderInlineEmphasis(field.label)}</span>
        <span className="font-bold tabular-nums">{renderInlineEmphasis(field.value)}</span>
      </div>
      <div aria-hidden="true" data-artifact-rating="" className="h-2 overflow-hidden rounded-full bg-[var(--eb-surface-soft)]">
        <div className="h-full rounded-full bg-[var(--eb-accent)]" style={{ width: `${String(pct)}%` }} />
      </div>
    </div>
  )
}

function WebBoard({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="web-board" className="border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] text-[var(--eb-ink)]">
      <div aria-hidden="true" className="eb-artifact-banner flex items-center gap-1.5 border-b px-3 py-2">
        <span className="size-2.5 rounded-full bg-[var(--eb-accent)]" />
        <span className="size-2.5 rounded-full bg-[var(--eb-field-edge)]" />
        <span className="size-2.5 rounded-full bg-[var(--eb-field-edge)]" />
        <span className="ml-2 h-4 min-w-0 flex-1 rounded-full bg-[var(--eb-paper)]" />
      </div>
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-col gap-1.5 border-b border-[var(--eb-paper-edge)] pb-3">
          <ArtifactTitle title={title} />
          <ArtifactFields fields={fields} layout="meta" />
        </div>
        <ArtifactLines lines={lines} layout="paragraphs" />
      </div>
    </ArtifactShell>
  )
}

function QaPost({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="qa-post" className="flex flex-col gap-3 border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] p-4 text-[var(--eb-ink)] sm:p-5">
      <ArtifactTitle title={title} />
      <ArtifactFields fields={fields} layout="meta" />
      <ArtifactLines lines={lines} layout="qa" />
    </ArtifactShell>
  )
}

function Email({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="email" className="eb-artifact-letter">
      <div className="eb-artifact-letter-header flex flex-col gap-2 border-b px-4 py-3 sm:px-5">
        <ArtifactTitle title={title} />
        <ArtifactFields fields={fields} layout="rows" />
      </div>
      <div className="p-4 sm:p-5">
        <ArtifactLines lines={lines} layout="mail" />
      </div>
    </ArtifactShell>
  )
}

function Flyer({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines, avatarAssetId } = block.payload
  return (
    <ArtifactShell variant="flyer" className="border-2 border-[var(--eb-accent)] bg-[var(--eb-paper)] text-[var(--eb-ink)]">
      {title ? (
        <div className="bg-[var(--eb-accent-soft)] px-4 py-4 text-center sm:px-6">
          <ArtifactTitle title={title} className="text-xl sm:text-2xl" />
        </div>
      ) : null}
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <ArtifactPicture assetId={avatarAssetId} className="mx-auto h-40 w-full max-w-md rounded-xl" />
        <ArtifactFields fields={fields} layout="chips" />
        <ArtifactLines lines={lines} layout="bullets" />
      </div>
    </ArtifactShell>
  )
}

function RecipeCard({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines, avatarAssetId } = block.payload
  return (
    <ArtifactShell variant="recipe-card" className="border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] text-[var(--eb-ink)]">
      <div className="flex items-center gap-3 border-b border-[var(--eb-paper-edge)] px-4 py-3 sm:px-5">
        <ArtifactPicture assetId={avatarAssetId} className="size-14 shrink-0 rounded-xl" />
        <ArtifactTitle title={title} />
      </div>
      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:p-5">
        <div className="eb-soft-panel rounded-xl border p-3">
          <ArtifactFields fields={fields} layout="leaders" />
        </div>
        <ArtifactLines lines={lines} layout="numbered" />
      </div>
    </ArtifactShell>
  )
}

function MenuBoard({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="menu-board" className="flex flex-col gap-3 border-[var(--eb-paper-edge)] bg-[var(--eb-surface-soft)] p-4 text-[var(--eb-ink)] sm:p-6">
      <ArtifactTitle title={title} className="eb-accent-ink text-center text-lg" />
      <ArtifactFields fields={fields} layout="leaders" />
      <ArtifactLines lines={lines} layout="paragraphs" />
    </ArtifactShell>
  )
}

function Receipt({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="receipt" className="mx-auto flex w-full max-w-sm flex-col gap-3 border-dashed border-[var(--eb-field-edge)] bg-[var(--eb-paper)] p-4 text-[var(--eb-ink)]">
      <ArtifactTitle title={title} className="text-center" />
      <div className="border-y border-dashed border-[var(--eb-field-edge)] py-3">
        <ArtifactFields fields={fields} layout="leaders" />
      </div>
      <ArtifactLines lines={lines} layout="paragraphs" />
    </ArtifactShell>
  )
}

function BankForm({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="bank-form" className="eb-artifact-form">
      <div className="eb-artifact-form-header border-b px-4 py-3 sm:px-5">
        <ArtifactTitle title={title} />
      </div>
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <ArtifactFields fields={fields} layout="boxes" />
        <ArtifactLines lines={lines} layout="paragraphs" />
      </div>
    </ArtifactShell>
  )
}

function ClassifiedAd({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines, avatarAssetId } = block.payload
  return (
    <ArtifactShell
      variant="classified-ad"
      className={`grid grid-cols-1 border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] text-[var(--eb-ink)] ${avatarAssetId ? 'sm:grid-cols-[10rem_minmax(0,1fr)]' : ''}`}
    >
      <ArtifactPicture assetId={avatarAssetId} className="h-40 w-full sm:h-full" />
      <div className="flex min-w-0 flex-col gap-2 p-4">
        <ArtifactTitle title={title} />
        <ArtifactFields fields={fields} layout="rows" />
        <ArtifactLines lines={lines} layout="paragraphs" />
      </div>
    </ArtifactShell>
  )
}

function JobPosting({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="job-posting" className="eb-artifact-notice border-2">
      <div aria-hidden="true" className="eb-artifact-notice-bar h-1.5 w-full" />
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <ArtifactTitle title={title} className="eb-accent-ink" />
        <ArtifactFields fields={fields} layout="rows" />
        <ArtifactLines lines={lines} layout="bullets" />
      </div>
    </ArtifactShell>
  )
}

function Diary({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines } = block.payload
  return (
    <ArtifactShell variant="diary" className="eb-artifact-memo flex flex-col gap-2 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <ArtifactTitle title={title} />
        <ArtifactFields fields={fields} layout="meta" />
      </div>
      <ArtifactLines lines={lines} layout="ruled" />
    </ArtifactShell>
  )
}

function MovieCard({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines, avatarAssetId } = block.payload
  const scored = (fields ?? []).map((field) => ({ field, pct: ratingPercent(field.value) }))
  const ratings = scored.flatMap(({ field, pct }) => (pct === null ? [] : [{ field, pct }]))
  const facts = scored.flatMap(({ field, pct }) => (pct === null ? [field] : []))
  return (
    <ArtifactShell
      variant="movie-card"
      className={`grid grid-cols-1 border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] text-[var(--eb-ink)] ${avatarAssetId ? 'sm:grid-cols-[9rem_minmax(0,1fr)]' : ''}`}
    >
      <ArtifactPicture assetId={avatarAssetId} className="aspect-[2/3] w-full max-sm:mx-auto max-sm:mt-4 max-sm:w-32 max-sm:rounded-lg" />
      <div className="flex min-w-0 flex-col gap-3 p-4">
        <ArtifactTitle title={title} />
        <ArtifactFields fields={facts} layout="rows" />
        {ratings.length > 0 ? (
          <div className="flex flex-col gap-2">
            {ratings.map(({ field, pct }) => (
              <RatingBar key={field.fieldId} field={field} pct={pct} />
            ))}
          </div>
        ) : null}
        <ArtifactLines lines={lines} layout="paragraphs" />
      </div>
    </ArtifactShell>
  )
}

const ARTIFACT_VARIANT_VIEWS: Readonly<Record<string, (props: { block: ArtifactCardBlock }) => ReactNode>> = {
  'web-board': WebBoard,
  'qa-post': QaPost,
  email: Email,
  flyer: Flyer,
  'recipe-card': RecipeCard,
  'menu-board': MenuBoard,
  receipt: Receipt,
  'bank-form': BankForm,
  'classified-ad': ClassifiedAd,
  'job-posting': JobPosting,
  diary: Diary,
  'movie-card': MovieCard,
  ...DOCUMENT_ARTIFACT_VARIANTS,
  ...SURFACE_ARTIFACT_VARIANTS,
}

export function renderArtifactVariant(block: ArtifactCardBlock): ReactNode | undefined {
  const View = ARTIFACT_VARIANT_VIEWS[block.payload.variant]
  return View ? <View block={block} /> : undefined
}
