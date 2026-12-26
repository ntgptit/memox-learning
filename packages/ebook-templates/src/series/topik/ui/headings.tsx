import { createContext, useContext } from 'react'

import type { EbookCoreKit } from '../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import { ChapterTriangle, HanjiTexture, LatticeCorner } from './ornaments.tsx'

const LABEL_SPLIT = ' | '
const CHAPTER_LABEL = 'Chapter'
const EXAM_COVER_KICKER = '한·국·어·능·력·시·험·T·O·P·I·K·Ⅱ'
const LEADING_ARROW_RE = /^\s*[▶▸►]\s*/

function stripLeadingArrow(text: string): string {
  return text.replace(LEADING_ARROW_RE, '')
}

export const PageFrameContext = createContext<{ pageKind: string; side?: string }>({ pageKind: 'content' })

function ExamCoverHeader({
  title,
  subtitle,
  translation,
  badge,
}: {
  title: string
  subtitle?: string
  translation?: string
  badge?: string
}) {
  const parts = subtitle ? subtitle.split(/\s*[·•]\s*/).filter(Boolean) : []
  const levelLine = parts[0] ?? subtitle
  const skillsLine = parts.length > 1 ? parts.slice(1).join(' · ') : undefined

  return (
    <header data-tr-exam-cover-head="" className="flex w-full flex-col items-center gap-10 text-center">
      <div className="flex w-full max-w-xl flex-col items-stretch gap-2.5">
        <p className="tr-exam-cover-kicker text-right text-xs font-medium tracking-[0.28em] sm:text-sm">
          {renderInlineEmphasis(badge ?? EXAM_COVER_KICKER)}
        </p>
        <div className="tr-exam-cover-pill rounded-2xl px-5 py-7 sm:px-12 sm:py-10">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">{renderInlineEmphasis(title)}</h1>
        </div>
      </div>

      {levelLine ? (
        <div className="tr-exam-cover-level w-full max-w-xl border-y py-5">
          <p className="text-2xl font-extrabold tracking-tight sm:text-4xl">{renderInlineEmphasis(levelLine)}</p>
        </div>
      ) : null}

      {skillsLine ? (
        <p className="tr-exam-cover-skills mt-10 inline-block px-8 py-2 text-sm font-medium tracking-wide sm:px-16 sm:py-2.5 sm:text-base">
          {renderInlineEmphasis(skillsLine)}
        </p>
      ) : null}

      {translation ? (
        <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
      ) : null}
    </header>
  )
}

export function RecipeChapterHeader({
  title,
  subtitle,
  translation,
  badge,
}: {
  title: string
  subtitle?: string
  translation?: string
  badge?: string
}) {
  const { pageKind, side } = useContext(PageFrameContext)
  if (pageKind === 'exam-cover') {
    return <ExamCoverHeader title={title} subtitle={subtitle} translation={translation} badge={badge} />
  }
  const bleedClass =
    side === 'left'
      ? '-ml-4 -mt-5 sm:-ml-9 sm:-mt-8 sm:w-[calc(91%+2.25rem)]'
      : side === 'right'
        ? '-ml-4 -mt-5 sm:-ml-12 sm:-mt-8 sm:w-[calc(91%+3rem)]'
        : '-ml-4 -mt-5 sm:-ml-10 sm:-mt-8 sm:w-[calc(91%+2.5rem)]'

  return (
    <div className="flex flex-col gap-2">
      <div className={`relative pt-[46px] sm:pt-[55px] ${bleedClass}`}>
        <LatticeCorner className="absolute top-0 left-0 z-0 size-[94px] sm:size-[108px]" />
        {badge ? (
          <ChapterTriangle
            label={CHAPTER_LABEL}
            className="absolute top-[20px] left-[8px] z-10 sm:top-[27px] sm:left-[12px]"
          />
        ) : null}
        <header
          data-tr-opener=""
          className="tr-opener relative overflow-hidden rounded-r-2xl"
        >
          <HanjiTexture />
          <div className="relative z-20 flex h-[96px] items-end gap-2 px-3 pb-[15px] sm:h-[114px] sm:gap-2 sm:pl-[40px] sm:pr-8 sm:pb-[19px]">
            {badge ? (
              <span className="tr-chapter-num inline-flex w-[76px] shrink-0 -translate-y-[8px] items-end justify-center text-[74px] leading-[0.82] sm:w-[76px] sm:-translate-y-[10px] sm:text-[92px]">
                {renderInlineEmphasis(badge)}
              </span>
            ) : null}
            {badge ? <span aria-hidden="true" className="tr-dash-rule h-[60px] w-0 shrink-0 border-l-2 border-dashed sm:h-[74px] sm:-translate-y-[2px]" /> : null}
            <div className="flex min-w-0 flex-col gap-1 pl-3 pb-[12px] sm:pl-4 sm:pb-[17px]">
              <h1 className="tr-opener-title text-balance text-3xl leading-none sm:text-[38px]">{renderInlineEmphasis(title)}</h1>
              {subtitle ? <p className="tr-opener-sub text-pretty text-sm">{renderInlineEmphasis(subtitle)}</p> : null}
            </div>
          </div>
        </header>
      </div>
      {translation ? (
        <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
      ) : null}
    </div>
  )
}

function LabelFrame({ title, subtitle, translation }: { title: string; subtitle?: string; translation?: string }) {
  const [head, ...rest] = title.split(LABEL_SPLIT)
  const tail = rest.join(LABEL_SPLIT)
  return (
    <div data-section-variant="label" className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="tr-label-frame inline-flex items-center gap-2 border px-2.5 py-0.5 text-xs leading-5 font-normal sm:text-sm">
          <span>{renderInlineEmphasis(head ?? title)}</span>
          {tail ? (
            <>
              <span aria-hidden="true" className="tr-label-bar h-3 w-px" />
              <span className="tr-label-tail">{renderInlineEmphasis(tail)}</span>
            </>
          ) : null}
        </h3>
        {subtitle ? (
          <span className="text-sm font-normal sm:text-base">
            <span aria-hidden="true" className="tr-section-arrow">▶ </span>
            {renderInlineEmphasis(stripLeadingArrow(subtitle))}
          </span>
        ) : null}
      </div>
      {translation ? (
        <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
      ) : null}
    </div>
  )
}

function YesangTab({ title, subtitle, translation }: { title: string; subtitle?: string; translation?: string }) {
  return (
    <div data-section-variant="tab" className="flex flex-col gap-1.5">
      <div className="tr-yesang-tab flex min-h-10 flex-wrap items-baseline gap-x-4 gap-y-1 border-x-[1.5px] border-t-[1.5px] px-5 pt-2.5 pb-1.5">
        <h2 className="text-2xl font-extrabold tracking-tight">{renderInlineEmphasis(title)}</h2>
        {subtitle ? <span className="eb-muted-ink text-sm font-medium">{renderInlineEmphasis(subtitle)}</span> : null}
      </div>
      {translation ? (
        <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
      ) : null}
    </div>
  )
}

function SectionNumber({
  badge,
  title,
  subtitle,
  translation,
}: {
  badge: string
  title: string
  subtitle?: string
  translation?: string
}) {
  return (
    <div data-section-variant="numbered" className="mt-2 flex flex-col gap-3 sm:mt-4">
      <div className="tr-section-title flex items-center gap-3.5">
        <span className="tr-section-badge inline-flex size-8 shrink-0 items-center justify-center border-[1.5px] text-xl font-semibold leading-none sm:size-[38px] sm:text-[22px]">
          {renderInlineEmphasis(badge)}
        </span>
        <h2 className="tr-section-heading min-w-0 text-balance text-2xl tracking-tight sm:text-[28px]">
          {renderInlineEmphasis(title)}
        </h2>
      </div>
      {subtitle ? (
        <p className="tr-lead text-pretty text-sm leading-6 sm:pl-9 sm:text-base sm:leading-7">
          <span aria-hidden="true" className="tr-section-arrow">▶ </span>
          {renderInlineEmphasis(stripLeadingArrow(subtitle))}
        </p>
      ) : null}
      {translation ? (
        <p className={`tr-heading-vi eb-muted-ink text-pretty text-sm leading-relaxed ${subtitle ? 'sm:pl-9' : ''}`}>
          {renderInlineEmphasis(translation)}
        </p>
      ) : null}
    </div>
  )
}

function ExamPill({
  badge,
  title,
  subtitle,
  translation,
}: {
  badge: string
  title: string
  subtitle?: string
  translation?: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3
          data-section-variant="exam-pill"
          className="tr-exam-pill inline-flex max-w-full flex-wrap items-baseline gap-x-2 self-start rounded-[calc(0.5lh+0.5rem)] border px-6 py-2 text-base font-bold tracking-tight sm:text-lg"
        >
          <span>{renderInlineEmphasis(badge)}</span>
          <span>{renderInlineEmphasis(title)}</span>
          {subtitle ? <span className="font-normal">{renderInlineEmphasis(subtitle)}</span> : null}
        </h3>
      </div>
      {translation ? (
        <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
      ) : null}
    </div>
  )
}

export const RecipeSectionHeading: EbookCoreKit['SectionHeading'] = ({ title, subtitle, translation, badge, level = 2 }) => {
  if (level === 3) {
    if (badge) return <ExamPill badge={badge} title={title} subtitle={subtitle} translation={translation} />
    return (
      <div data-section-level="3" className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h3 className="min-w-0 text-base font-bold">
            <span aria-hidden="true" className="eb-accent-ink">▶ </span>
            {renderInlineEmphasis(stripLeadingArrow(title))}
          </h3>
          {subtitle ? <span className="eb-muted-ink min-w-0 text-sm">{renderInlineEmphasis(subtitle)}</span> : null}
        </div>
        {translation ? (
          <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
        ) : null}
      </div>
    )
  }
  if (badge) return <SectionNumber badge={badge} title={title} subtitle={subtitle} translation={translation} />
  if (title.includes(LABEL_SPLIT)) return <LabelFrame title={title} subtitle={subtitle} translation={translation} />
  return <YesangTab title={title} subtitle={subtitle} translation={translation} />
}
