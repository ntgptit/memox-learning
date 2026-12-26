import { useState } from 'react'

import { explanationLangAttrs } from '../../../core/explanation/lang-attrs.ts'
import type { EbookCoreKit } from '../../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import { isRoundAssetId } from './block-lookup.tsx'
import { useSejongBlockAppearance } from './frames.tsx'
import { SejongSpeakBubbleSvg } from './icons.tsx'
import { isSejongAppearance } from '../model/tokens.ts'

export { SejongIllustrationGallery, SejongWordBank } from './wave3-content.tsx'

function splitBilingualLabel(label: string): { readonly primary: string; readonly secondary?: string } {
  const idx = label.indexOf(' · ')
  if (idx === -1) return { primary: label }
  return { primary: label.slice(0, idx), secondary: label.slice(idx + 3) }
}

export const SejongExampleFrame: EbookCoreKit['ExampleFrame'] = ({
  label,
  variant,
  appearance,
  children,
}) => {
  const resolved = appearance && isSejongAppearance(appearance) ? appearance : 'default'
  const showLabel = Boolean(label)

  if (resolved === 'sj-audio') {
    return <div data-example-variant={variant && variant !== 'default' ? variant : undefined} data-appearance={appearance} data-sj-example="sj-audio" className="sj-example sj-example-sj-audio"><div className="sj-audio-body">{children}</div></div>
  }

  if (resolved === 'sj-opener-list' && showLabel) {
    const parts = splitBilingualLabel(label!)
    return (
      <div data-example-variant={variant && variant !== 'default' ? variant : undefined} data-appearance={appearance} data-sj-example="sj-opener-list" data-sj-opener-list="" className="sj-example sj-example-sj-opener-list flex flex-col">
        <div className="sj-opener-list-head flex flex-wrap items-center">
          <span className="sj-example-label sj-opener-pill inline-flex shrink-0 items-center justify-center">{renderInlineEmphasis(parts.primary)}</span>
          {parts.secondary ? <span className="sj-opener-pill-gloss">{renderInlineEmphasis(parts.secondary)}</span> : null}
        </div>
        <div data-sj-lines="" className="sj-example-body flex flex-col">{children}</div>
      </div>
    )
  }

  if (resolved === 'sj-think' && showLabel) {
    const parts = splitBilingualLabel(label!)
    return (
      <div data-example-variant={variant && variant !== 'default' ? variant : undefined} data-appearance={appearance} data-sj-example="sj-think" data-sj-opener-think="" className="sj-example sj-example-sj-think flex flex-col">
        <div className="sj-example-label sj-think-bar inline-flex items-baseline">
          <span className="sj-think-bar-ko">{renderInlineEmphasis(parts.primary)}</span>
          {parts.secondary ? <span className="sj-think-bar-vi">{renderInlineEmphasis(parts.secondary)}</span> : null}
        </div>
        <div data-sj-lines="" className="sj-example-body flex flex-col">{children}</div>
      </div>
    )
  }

  if (resolved === 'sj-warmup' && showLabel) {
    const parts = splitBilingualLabel(label!)
    return (
      <div data-example-variant={variant && variant !== 'default' ? variant : undefined} data-appearance={appearance} data-sj-example="sj-warmup" className="sj-example sj-example-sj-warmup flex flex-col">
        <div className="sj-warmup-head relative flex items-start">
          <SejongSpeakBubbleSvg />
          <div className="sj-warmup-head-text flex min-w-0 flex-col">
            <span className="sj-example-label">{renderInlineEmphasis(parts.primary)}</span>
            {parts.secondary ? <span className="sj-gloss sj-warmup-head-gloss">{renderInlineEmphasis(parts.secondary)}</span> : null}
          </div>
        </div>
        <div data-sj-lines="" className="sj-example-body flex flex-col">{children}</div>
      </div>
    )
  }

  if (resolved === 'sj-model') {
    const parts = showLabel ? splitBilingualLabel(label!) : { primary: '보기' }
    return (
      <div data-example-variant={variant && variant !== 'default' ? variant : undefined} data-appearance={appearance} data-sj-example="sj-model" className="sj-example sj-example-sj-model relative flex flex-col">
        <div className="sj-model-label-row flex items-center gap-2">
          <span className="sj-example-label sj-model-tab inline-flex shrink-0 items-center justify-center">{renderInlineEmphasis(parts.primary)}</span>
          {parts.secondary ? <span className="sj-gloss sj-model-tab-gloss">{renderInlineEmphasis(parts.secondary)}</span> : null}
        </div>
        <div data-sj-lines="" className="sj-example-body flex flex-col">{children}</div>
      </div>
    )
  }

  const hasLRule = resolved === 'sj-vocab-rows' || resolved === 'sj-expression' || resolved === 'sj-expression-above'
  return (
    <div data-example-variant={variant && variant !== 'default' ? variant : undefined} data-appearance={appearance} data-sj-example={resolved} className={`sj-example sj-example-${resolved} relative flex flex-col`}>
      {hasLRule ? (
        <svg aria-hidden="true" viewBox="0 0 100 8.83" preserveAspectRatio="none" className="sj-lrule-svg pointer-events-none absolute top-0 left-0 overflow-visible" fill="none">
          <path d="M0 0.15 H100 V8.83" stroke="var(--sj-part2)" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
      {showLabel ? <div className="sj-example-label inline-flex max-w-full flex-wrap items-center self-start">{renderInlineEmphasis(label!)}</div> : null}
      <div data-sj-lines="" className="sj-example-body flex flex-col">{children}</div>
    </div>
  )
}

export const SejongDialogueItem: EbookCoreKit['DialogueItem'] = ({ speaker, children, translation, translationLang, appearance }) => (
  <div data-appearance={appearance} data-sj-dialogue="" className="eb-dialogue-line sj-dialogue-item flex flex-col gap-1 pl-3">
    <span className={appearance === 'sj-chat' ? 'sj-dialogue-speaker sr-only' : 'sj-dialogue-speaker text-sm font-bold'}>{renderInlineEmphasis(speaker)}</span>
    <div className="eb-dialogue-source text-base leading-relaxed">{children}</div>
    {translation ? <p lang={translationLang} className="eb-dialogue-translation sj-gloss text-pretty text-sm">{renderInlineEmphasis(translation)}</p> : null}
  </div>
)

export const SejongVocabChip: EbookCoreKit['VocabChip'] = ({
  term,
  termLang,
  subtext,
  media,
  saved,
  onSelect,
}) => (
  <button
    type="button"
    onClick={onSelect}
    data-saved={saved ? '' : undefined}
    data-sj-vocab-chip=""
    className="sj-vocab-chip flex min-h-11 h-full w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
  >
    {media ? <span data-sj-picture="" className="sj-vocab-media shrink-0">{media}</span> : null}
    <span className="sj-vocab-text flex min-w-0 flex-1 flex-wrap items-baseline">
      <span {...explanationLangAttrs(termLang)} className="sj-vocab-term leading-snug">{renderInlineEmphasis(term)}</span>
      {subtext ? <span className="sj-vocab-subtext sj-gloss text-pretty leading-snug">{renderInlineEmphasis(subtext)}</span> : null}
    </span>
    {saved ? <span aria-hidden="true" className="sj-vocab-saved inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold">✓</span> : null}
  </button>
)

export const SejongAnswerLine: EbookCoreKit['AnswerLine'] = ({ index, before, after, input, status }) => (
  <div data-grade-status={status} data-sj-answer-line="" className="sj-answer-line flex min-w-0 flex-wrap items-baseline gap-1.5 text-base leading-relaxed">
    {index !== undefined ? <span className="sj-item-num font-extrabold tabular-nums">{index}.</span> : null}
    {before ? <span className="text-pretty">{renderInlineEmphasis(before)}</span> : null}
    {input}
    {after ? <span className="text-pretty">{renderInlineEmphasis(after)}</span> : null}
  </div>
)

export const SejongItemNumber: EbookCoreKit['ItemNumber'] = ({ value, sourceLabel }) => {
  const isSubNum = (typeof value === 'string' && value.includes(')')) || Boolean(sourceLabel?.includes(')'))
  return (
    <span data-source-label={sourceLabel} data-sj-item-number="" data-sj-number="" data-sj-sub-num={isSubNum ? 'true' : undefined} className="sj-item-num inline-flex items-center justify-start leading-none tabular-nums">
      {typeof value === 'number' ? value : renderInlineEmphasis(value)}
    </span>
  )
}

export const SejongIllustrationFrame: EbookCoreKit['IllustrationFrame'] = ({ src, alt, caption, assetId }) => {
  const appearance = useSejongBlockAppearance()
  const [failed, setFailed] = useState(false)
  const [picShape, setPicShape] = useState<'portrait' | 'tall' | undefined>(undefined)
  const isDeco = appearance === 'sj-deco' || appearance === 'sj-instr-icon'
  const isCut = Boolean(assetId?.endsWith('-cut'))
  const isRound = isRoundAssetId(assetId)
  const activeSrc = !failed ? src : null
  if (isDeco && !activeSrc) return null
  return (
    <figure
      data-sj-illustration=""
      data-sj-picture=""
      data-sj-cut={isCut ? 'true' : undefined}
      data-sj-round={isRound ? 'true' : undefined}
      data-sj-pic-shape={picShape}
      data-media-slot={assetId}
      aria-hidden={isDeco ? 'true' : undefined}
      className="sj-illustration flex flex-col"
    >
      {activeSrc ? (
        <img
          src={activeSrc}
          alt={isDeco ? '' : stripInlineEmphasis(alt)}
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.currentTarget
            if (naturalWidth > 0 && naturalHeight > 0) {
              if (naturalHeight > naturalWidth) setPicShape('portrait')
              else if (naturalWidth / naturalHeight < 1.35) setPicShape('tall')
            }
          }}
          onError={() => setFailed(true)}
          className="sj-illustration-img mx-auto w-auto max-w-full object-contain"
        />
      ) : (
        <div role="img" aria-label={stripInlineEmphasis(alt)} className="sj-illustration-placeholder eb-image-placeholder flex min-h-24 items-center justify-center rounded-xl border border-dashed p-3 text-center text-pretty text-xs">
          {renderInlineEmphasis(alt)}
        </div>
      )}
      {caption && !isDeco ? (() => {
        const parts = splitBilingualLabel(caption)
        return (
          <figcaption className="sj-illustration-caption sj-gloss text-center text-pretty">
            <span className="sj-caption-ko">{renderInlineEmphasis(parts.primary)}</span>
            {parts.secondary ? <span className="sj-caption-vi">{renderInlineEmphasis(parts.secondary)}</span> : null}
          </figcaption>
        )
      })() : null}
    </figure>
  )
}
