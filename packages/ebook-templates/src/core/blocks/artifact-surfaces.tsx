import type { ReactNode } from 'react'

import { useHost } from '../kit/context.tsx'
import { renderInlineEmphasis } from '../primitives/index.ts'
import { translationKey } from '../schema/index.ts'
import { AdBannerBackdrop, NoticePosterOrnament, selectAdBannerMotif } from './artifact-motifs.tsx'
import { ArtifactFields, ArtifactLines, ArtifactPicture, ArtifactShell, ArtifactTitle, ArtifactTitleTranslation, type ArtifactCardBlock } from './artifact-parts.tsx'
import { resolveTranslation } from './translation-text.ts'

type ArtifactView = (props: { block: ArtifactCardBlock }) => ReactNode

function BrowserWindow({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines, avatarAssetId } = block.payload
  return (
    <ArtifactShell
      variant="browser-window"
      className="eb-artifact-browser border-[var(--eb-field-edge)] bg-[var(--eb-paper)] text-[var(--eb-ink)]"
    >
      <div
        aria-hidden="true"
        className="eb-artifact-browser-bar flex flex-col gap-1.5 border-b border-[var(--eb-field-edge)] bg-[var(--eb-surface-soft)] px-3 py-2"
      >
        <div className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[var(--eb-ink-muted)] opacity-45" />
          <span className="size-2 rounded-full bg-[var(--eb-ink-muted)] opacity-30" />
          <span className="size-2 rounded-full bg-[var(--eb-ink-muted)] opacity-20" />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-5 items-center gap-1 rounded border border-[var(--eb-field-edge)] bg-[var(--eb-paper)] px-1.5 text-[10px] leading-none text-[var(--eb-ink-muted)]">
            ◀ ▶ ↻ ⌂ ✕
          </span>
          <span className="flex h-5 min-w-0 flex-1 items-center justify-end rounded border border-[var(--eb-field-edge)] bg-[var(--eb-paper)] px-2 text-[10px] text-[var(--eb-ink-muted)]">
            ⌕
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-3 px-5 py-4 sm:px-6 sm:py-5">
        {title ? <ArtifactTitle title={title} className="text-center text-lg font-bold tracking-tight" /> : null}
        <ArtifactPicture assetId={avatarAssetId} className="mx-auto max-h-40 w-auto rounded-lg" />
        <ArtifactFields fields={fields} layout="meta" />
        <ArtifactLines lines={lines} layout="paragraphs" />
      </div>
    </ArtifactShell>
  )
}

function ChalkboardPoster({ block }: { block: ArtifactCardBlock }): ReactNode {
  const host = useHost()
  const { title, fields, lines, avatarAssetId } = block.payload
  const tr = (key: string, source?: string) => resolveTranslation(host, key, source)
  return (
    <div data-artifact-variant="chalkboard-poster" data-slot="artifact-surface" className="mx-auto flex w-full max-w-lg flex-col items-center">
      <svg aria-hidden="true" viewBox="0 0 220 26" className="h-6 w-52 overflow-visible">
        <path d="M10 26 L110 4 L210 26" fill="none" stroke="currentColor" strokeWidth="1.8" opacity="0.55" />
        <circle cx="110" cy="4" r="3" fill="currentColor" opacity="0.65" />
      </svg>
      <article className="eb-artifact-chalkboard w-full rounded-sm border-[10px] border-[#96989f] bg-[#2f3237] px-5 py-5 text-[#f4f4f6] shadow-sm sm:px-7 sm:py-6">
        <div className="flex flex-col gap-3">
          {title ? (
            <h3 className="text-center text-lg font-bold tracking-wide text-[#ffffff] underline decoration-[#d6d8de]/50 underline-offset-4">
              {renderInlineEmphasis(title)}
              <ArtifactTitleTranslation />
            </h3>
          ) : null}
          <ArtifactPicture assetId={avatarAssetId} className="mx-auto max-h-40 w-auto rounded-lg" />
          {fields && fields.length > 0 ? (
            <dl className="flex flex-col gap-1 text-sm text-[#e8eaef]">
              {fields.map((field) => (
                <div key={field.fieldId} className="flex flex-wrap items-baseline gap-1.5">
                  <dt className="font-semibold text-[#ffffff]">{renderInlineEmphasis(field.label)}:</dt>
                  <dd className="min-w-0 break-words">{renderInlineEmphasis(field.value)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {lines && lines.length > 0 ? (
            <div data-artifact-lines="paragraphs" className="flex flex-col gap-2 text-sm leading-7 text-[#f2f3f6]">
              {lines.map((line) => {
                const translated = tr(translationKey.line(line.lineId), line.text)
                return (
                  <div key={line.lineId} className="flex flex-col gap-0.5">
                    <p className="whitespace-pre-line text-pretty">{renderInlineEmphasis(line.text)}</p>
                    {translated ? (
                      <p lang={host.translationLang} className="eb-translation-line whitespace-pre-line text-pretty text-xs text-[#d2d5dc]">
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
    </div>
  )
}

function AdBanner({ block }: { block: ArtifactCardBlock }): ReactNode {
  const host = useHost()
  const { title, fields, lines, avatarAssetId } = block.payload
  const motif = selectAdBannerMotif(block.blockId, lines)
  const isPinned = motif === 'pinned'
  const tr = (key: string, source?: string) => resolveTranslation(host, key, source)

  return (
    <article
      data-artifact-variant="ad-banner"
      data-ad-motif={motif}
      className={`eb-artifact-ad-banner relative flex w-full flex-col justify-center overflow-hidden rounded-xl border border-[var(--eb-field-edge)] bg-[var(--eb-surface-soft)] text-[var(--eb-ink)] ${
        isPinned ? 'min-h-[5.5rem] px-5 pb-5 pt-7 sm:px-8 sm:pb-6 sm:pt-8' : 'min-h-[6rem] px-5 py-5 sm:min-h-[6.75rem] sm:px-8 sm:py-6'
      }`}
    >
      <AdBannerBackdrop motif={motif} />
      {!isPinned ? <div aria-hidden="true" className="eb-ad-copy-scrim pointer-events-none absolute inset-0" /> : null}
      <div
        className={`relative z-10 mx-auto flex w-full max-w-xl flex-col gap-2 ${
          isPinned ? 'items-start text-left' : 'items-center text-center'
        }`}
      >
        <ArtifactPicture assetId={avatarAssetId} className="mx-auto max-h-36 w-auto rounded-lg" />
        {title ? (
          <ArtifactTitle
            title={title}
            className="text-center text-base font-extrabold tracking-tight sm:text-lg"
          />
        ) : null}
        {lines && lines.length > 0 ? (
          <div data-artifact-lines={isPinned ? 'paragraphs' : 'centered'} className={`flex w-full flex-col gap-1.5 ${isPinned ? 'items-start' : 'items-center'}`}>
            {lines.map((line) => {
              const translated = tr(translationKey.line(line.lineId), line.text)
              return (
                <div key={line.lineId} className={`flex flex-col gap-0.5 ${isPinned ? 'items-start' : 'items-center'}`}>
                  <p className="whitespace-pre-line break-words text-balance text-[15px] font-semibold leading-relaxed tracking-tight sm:text-[17px]">
                    {renderInlineEmphasis(line.text)}
                  </p>
                  {translated ? (
                    <p lang={host.translationLang} className="eb-muted-ink whitespace-pre-line break-words text-pretty text-xs font-normal leading-relaxed sm:text-[13px]">
                      {renderInlineEmphasis(translated)}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : null}
        <ArtifactFields fields={fields} layout="chips" />
      </div>
    </article>
  )
}

function NoticeBanner({ block }: { block: ArtifactCardBlock }): ReactNode {
  const { title, fields, lines, avatarAssetId } = block.payload
  const hasPosterFields = fields !== undefined && fields.length > 0
  const hasExplicitLineMarkers = lines !== undefined && lines.some((line) => /^\s*[•·◎▪▣\-–]/.test(line.text))
  return (
    <ArtifactShell
      variant="notice-banner"
      className="eb-artifact-notice-banner relative flex flex-col gap-3 border border-[var(--eb-field-edge)] bg-[var(--eb-paper)] text-[var(--eb-ink)]"
    >
      <NoticePosterOrnament />
      <div aria-hidden="true" className="h-1 w-full bg-[var(--eb-accent)] opacity-75" />
      {title ? (
        <header className="eb-artifact-notice-banner-head relative z-10 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-surface-soft)] px-4 pb-3 pt-1 text-center sm:px-6">
          <ArtifactTitle title={title} className="text-base font-extrabold tracking-tight sm:text-[17px]" />
        </header>
      ) : null}
      <div className={`relative z-10 flex flex-col gap-2.5 px-4 pb-4 sm:px-6 sm:pb-5 ${title ? 'pt-0.5' : 'pt-3'}`}>
        <ArtifactPicture assetId={avatarAssetId} className="mx-auto max-h-36 w-auto rounded-lg" />
        {hasPosterFields ? (
          <dl data-artifact-fields="rows" className="flex flex-col gap-2 text-sm">
            {fields.map((field) => (
              <div key={field.fieldId} className="flex min-w-0 items-baseline gap-2 leading-relaxed">
                <span aria-hidden="true" className="eb-accent-ink shrink-0 text-[10px] leading-none">
                  ▣
                </span>
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5">
                  <dt className="shrink-0 font-bold">{renderInlineEmphasis(field.label)}:</dt>
                  <dd className="min-w-0 break-words whitespace-pre-line font-normal">{renderInlineEmphasis(field.value)}</dd>
                </div>
              </div>
            ))}
          </dl>
        ) : null}
        <ArtifactLines lines={lines} layout={hasExplicitLineMarkers ? 'paragraphs' : 'bullets'} />
      </div>
    </ArtifactShell>
  )
}

export const SURFACE_ARTIFACT_VARIANTS: Readonly<Record<string, ArtifactView>> = {
  'browser-window': BrowserWindow,
  'chalkboard-poster': ChalkboardPoster,
  'ad-banner': AdBanner,
  'notice-banner': NoticeBanner,
}
