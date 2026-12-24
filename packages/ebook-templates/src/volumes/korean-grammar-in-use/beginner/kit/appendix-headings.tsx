import type { ComponentType, ReactNode } from 'react'

import { explanationLangAttrs, printedLangAttrs } from '../../../../core/explanation/lang-attrs.ts'
import type { EbookCoreKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { KgiuHeadingTranslation } from '../../../../series/korean-grammar-in-use/blocks-shared.tsx'

type SectionHeadingProps = Parameters<EbookCoreKit['SectionHeading']>[0]

function HeadingTag({ level = 2, lang, className, children }: { level?: SectionHeadingProps['level']; lang?: string; className: string; children: ReactNode }): ReactNode {
  const Tag = level === 2 ? 'h2' : level === 3 ? 'h3' : 'h4'
  return <Tag {...explanationLangAttrs(lang)} className={className}>{children}</Tag>
}

/** Chapter card of the appendix: brown, hanging from a narrow yellow strip at the top of the page. */
function TabHeading({ title, titleLang, translation, level, appearance, audioCue }: SectionHeadingProps): ReactNode {
  return (
    <div data-kgiu-heading="tab" className="kgiu-beg-tab-strip">
      <div className="kgiu-beg-tab-card">
        <HeadingTag level={level} lang={titleLang} className="text-balance text-center font-medium leading-tight">{renderInlineEmphasis(title)}</HeadingTag>
        <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} className="text-center text-sm opacity-90" />
        {audioCue}
      </div>
    </div>
  )
}

/** Plain bold line on the paper, only its number is brown. */
function TopicHeading({ title, titleLang, translation, badge, level, appearance, audioCue }: SectionHeadingProps): ReactNode {
  return (
    <div data-kgiu-heading="topic" className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <HeadingTag level={level} lang={titleLang} className="kgiu-beg-topic min-w-0 flex-1 text-pretty font-bold leading-snug tracking-tight">
          {badge ? <span className="kgiu-beg-topic-num mr-3 tabular-nums">{renderInlineEmphasis(badge)}</span> : null}
          {renderInlineEmphasis(title)}
        </HeadingTag>
        {audioCue}
      </div>
      <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
    </div>
  )
}

/** The words a section compares, with their meanings on the same line; the translation of that line goes under it. */
function WordBoxHeading({ title, titleLang, translation, badge, level, appearance, audioCue }: SectionHeadingProps): ReactNode {
  return (
    <div data-kgiu-heading="word-box" className="kgiu-beg-word-row">
      {badge ? <span className="kgiu-beg-word-badge font-sans font-bold tabular-nums">{renderInlineEmphasis(badge)}</span> : null}
      <div className="kgiu-beg-word-box min-w-0">
        <HeadingTag level={level} lang={titleLang} className="whitespace-pre-line text-pretty font-normal">{renderInlineEmphasis(title)}</HeadingTag>
        <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} className="kgiu-beg-word-meaning whitespace-pre-line text-pretty" />
      </div>
      {audioCue}
    </div>
  )
}

/** Title of the reference pages: brown serif line above the first point. */
function ReferenceTitle({ title, titleLang, translation, level, appearance }: SectionHeadingProps): ReactNode {
  return (
    <div data-kgiu-heading="reference-title">
      <HeadingTag level={level} lang={titleLang} className="kgiu-beg-ref-title text-pretty leading-snug">{renderInlineEmphasis(title)}</HeadingTag>
      <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
    </div>
  )
}

/** Unit label of the reference pages: gold plate with a brown edge. */
function ReferenceUnit({ title, titleLang, translation, badge, badgeLang, level, appearance }: SectionHeadingProps): ReactNode {
  return (
    <div data-kgiu-heading="reference-unit">
      <HeadingTag level={level} lang={titleLang} className="kgiu-beg-ref-unit inline-block max-w-full text-pretty font-bold leading-snug">
        {badge ? <><span lang={badgeLang ?? 'en'} className="tabular-nums">{renderInlineEmphasis(badge)}</span>{' '}</> : null}
        {renderInlineEmphasis(title)}
      </HeadingTag>
      <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
    </div>
  )
}

/** Lesson name of the reference pages: "01" is a round badge, "1." is a plain number. */
function ReferenceItem({ title, titleLang, translation, badge, level, appearance }: SectionHeadingProps): ReactNode {
  return (
    <div data-kgiu-heading="reference-item">
      <HeadingTag level={level} lang={titleLang} className="kgiu-beg-ref-item text-pretty font-bold leading-snug">
        {badge ? <><span data-kgiu-ref-badge={badge.endsWith('.') ? 'plain' : 'round'} className="tabular-nums">{renderInlineEmphasis(badge)}</span>{' '}</> : null}
        {renderInlineEmphasis(title)}
      </HeadingTag>
      <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
    </div>
  )
}

/** Label of a remark or a comparison on the reference pages; a dotted rule runs from it to the edge of the column. */
function ReferenceLabel({ title, titleLang, translation, level, appearance }: SectionHeadingProps): ReactNode {
  return (
    <div data-kgiu-heading={appearance}>
      <div className="flex items-center">
        <HeadingTag level={level} className="kgiu-beg-ref-label shrink-0 font-bold leading-tight">
          <span {...printedLangAttrs(title, titleLang)}>{renderInlineEmphasis(title)}</span>
        </HeadingTag>
        <span data-kgiu-ref-rule="" aria-hidden="true" className="min-w-4 flex-1" />
      </div>
      <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
    </div>
  )
}

export const BEGINNER_APPENDIX_HEADINGS: Readonly<Record<string, ComponentType<SectionHeadingProps> | undefined>> = {
  tab: TabHeading,
  topic: TopicHeading,
  'word-box': WordBoxHeading,
  'reference-title': ReferenceTitle,
  'reference-unit': ReferenceUnit,
  'reference-item': ReferenceItem,
  'reference-more': ReferenceLabel,
  'reference-compare': ReferenceLabel,
}
