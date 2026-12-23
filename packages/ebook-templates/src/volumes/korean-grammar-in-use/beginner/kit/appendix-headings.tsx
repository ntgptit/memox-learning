import type { ComponentType, ReactNode } from 'react'

import type { EbookCoreKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { KgiuHeadingTranslation } from '../../../../series/korean-grammar-in-use/blocks-shared.tsx'

type SectionHeadingProps = Parameters<EbookCoreKit['SectionHeading']>[0]

function HeadingTag({ level = 2, className, children }: { level?: SectionHeadingProps['level']; className: string; children: ReactNode }): ReactNode {
  const Tag = level === 2 ? 'h2' : level === 3 ? 'h3' : 'h4'
  return <Tag className={className}>{children}</Tag>
}

/** Chapter card of the appendix: brown, hanging from a narrow yellow strip at the top of the page. */
function TabHeading({ title, translation, level, appearance, audioCue }: SectionHeadingProps): ReactNode {
  return (
    <div data-kgiu-heading="tab" className="kgiu-beg-tab-strip">
      <div className="kgiu-beg-tab-card">
        <HeadingTag level={level} className="text-balance text-center font-medium leading-tight">{renderInlineEmphasis(title)}</HeadingTag>
        <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} className="text-center text-sm opacity-90" />
        {audioCue}
      </div>
    </div>
  )
}

/** Plain bold line on the paper, only its number is brown. */
function TopicHeading({ title, translation, badge, level, appearance, audioCue }: SectionHeadingProps): ReactNode {
  return (
    <div data-kgiu-heading="topic" className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <HeadingTag level={level} className="kgiu-beg-topic min-w-0 flex-1 text-pretty font-bold leading-snug tracking-tight">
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
function WordBoxHeading({ title, translation, badge, level, appearance, audioCue }: SectionHeadingProps): ReactNode {
  return (
    <div data-kgiu-heading="word-box" className="kgiu-beg-word-row">
      {badge ? <span className="kgiu-beg-word-badge font-sans font-bold tabular-nums">{renderInlineEmphasis(badge)}</span> : null}
      <div className="kgiu-beg-word-box min-w-0">
        <HeadingTag level={level} className="whitespace-pre-line text-pretty font-normal">{renderInlineEmphasis(title)}</HeadingTag>
        <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} className="kgiu-beg-word-meaning whitespace-pre-line text-pretty" />
      </div>
      {audioCue}
    </div>
  )
}

export const BEGINNER_APPENDIX_HEADINGS: Readonly<Record<string, ComponentType<SectionHeadingProps> | undefined>> = {
  tab: TabHeading,
  topic: TopicHeading,
  'word-box': WordBoxHeading,
}
