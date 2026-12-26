import type { ReactNode } from 'react'

import { explanationLangAttrs } from '../../../core/explanation/lang-attrs.ts'
import { useHost } from '../../../core/kit/context.tsx'
import type { EbookCoreKit } from '../../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import { SejongGrammarArrowSvg, SejongOpenerCommaSvg, SejongPillTabSvg, SejongRibbonFoldSvg } from './icons.tsx'
import { useSejongPageContext } from './page-frame.tsx'
import { isSejongAppearance, sejongPartOfPageKind } from '../model/tokens.ts'

function SejongGloss({ text, lang, className = '' }: { text?: string; lang?: string; className?: string }): ReactNode {
  if (!text) return null
  return (
    <p lang={lang} className={`sj-gloss text-pretty ${className}`}>
      {renderInlineEmphasis(text)}
    </p>
  )
}

export const SejongChapterHeader: EbookCoreKit['ChapterHeader'] = ({
  title,
  titleLang,
  badgeLang,
  subtitle,
  translation,
  badge,
  appearance,
  audioCue,
}) => {
  const host = useHost()
  const resolvedAppearance = appearance && isSejongAppearance(appearance) ? appearance : 'default'

  if (resolvedAppearance === 'sj-review-title') {
    return (
      <header
        data-appearance={appearance}
        data-sj-heading="sj-review-title"
        className="sj-review-header flex flex-col gap-2"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-3 sm:gap-y-1">
          <h1 {...explanationLangAttrs(titleLang)} className="sj-review-title-text text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
            {renderInlineEmphasis(title)}
          </h1>
          <SejongGloss text={translation} lang={host.translationLang} className="sj-review-title-gloss text-sm font-semibold sm:text-base" />
          {audioCue}
        </div>
        {badge ? (
          <p {...explanationLangAttrs(badgeLang)} className="sj-review-range text-sm font-bold">
            {renderInlineEmphasis(badge)}
          </p>
        ) : null}
        {subtitle ? <p className="sj-gloss text-pretty text-sm">{renderInlineEmphasis(subtitle)}</p> : null}
      </header>
    )
  }

  return (
    <header
      data-appearance={appearance}
      data-sj-heading={resolvedAppearance}
      className="sj-opener-header flex flex-col"
    >
      {badge ? (
        <span
          {...explanationLangAttrs(badgeLang)}
          data-sj-badge-len={stripInlineEmphasis(badge).trim().length}
          className="sj-opener-badge relative inline-flex shrink-0 items-center justify-center self-end"
        >
          <SejongOpenerCommaSvg />
          <span className="sj-opener-badge-content relative z-10 flex flex-col items-center justify-center text-center leading-none">
            <span className="sj-opener-badge-text">{renderInlineEmphasis(badge)}</span>
          </span>
        </span>
      ) : null}
      <div data-sj-opener-title="" className="sj-opener-title-group flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <h1 {...explanationLangAttrs(titleLang)} className="sj-opener-title text-balance leading-none">
            {renderInlineEmphasis(title)}
          </h1>
          {audioCue}
        </div>
        {subtitle ? <p className="sj-opener-subtitle text-pretty text-sm font-medium">{renderInlineEmphasis(subtitle)}</p> : null}
        <SejongGloss text={translation} lang={host.translationLang} className="sj-opener-gloss" />
      </div>
    </header>
  )
}

export const SejongSectionHeading: EbookCoreKit['SectionHeading'] = ({
  title,
  titleLang,
  badgeLang,
  subtitle,
  translation,
  badge,
  level = 2,
  appearance,
  audioCue,
}) => {
  const host = useHost()
  const pageCtx = useSejongPageContext()
  const resolved = appearance && isSejongAppearance(appearance) ? appearance : 'default'
  const HeadingTag = level === 1 ? 'h1' : level === 3 ? 'h3' : 'h2'

  if (resolved === 'sj-review-title') {
    return (
      <header data-appearance={appearance} data-sj-heading="sj-review-title" className="sj-review-header flex flex-col gap-2">
        <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-3 sm:gap-y-1">
          <HeadingTag {...explanationLangAttrs(titleLang)} className="sj-review-title-text text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
            {renderInlineEmphasis(title)}
          </HeadingTag>
          <SejongGloss text={translation} lang={host.translationLang} className="sj-review-title-gloss text-sm font-semibold sm:text-base" />
          {audioCue}
        </div>
        {badge ? <p {...explanationLangAttrs(badgeLang)} className="sj-review-range text-sm font-bold">{renderInlineEmphasis(badge)}</p> : null}
        {subtitle ? <p className="sj-gloss text-pretty text-sm">{renderInlineEmphasis(subtitle)}</p> : null}
      </header>
    )
  }

  if (resolved === 'sj-part-band') {
    const part = sejongPartOfPageKind(pageCtx.pageKind)
    const bandTone = part === '02' ? 'part-2' : 'part-1'
    return (
      <div
        data-appearance={appearance}
        data-sj-heading="sj-part-band"
        data-sj-band={bandTone}
        className={`sj-part-band sj-part-band-${bandTone} flex flex-wrap items-baseline`}
      >
        {badge ? (
          <span {...explanationLangAttrs(badgeLang)} className="sj-part-band-badge text-xs font-extrabold uppercase tracking-wider">
            {renderInlineEmphasis(badge)}
          </span>
        ) : null}
        <HeadingTag {...explanationLangAttrs(titleLang)} className="sj-part-band-title leading-none">
          {renderInlineEmphasis(title)}
        </HeadingTag>
        <SejongGloss text={translation} lang={host.translationLang} className="sj-part-band-gloss" />
        {subtitle ? <p className="sj-part-band-gloss text-pretty">{renderInlineEmphasis(subtitle)}</p> : null}
        {audioCue}
      </div>
    )
  }

  if (resolved === 'sj-topic-tab' || resolved === 'sj-task-tab') {
    return (
      <div data-appearance={appearance} data-sj-heading={resolved} className="sj-tab-anchor relative flex items-center justify-between">
        <div className="sj-pill-tab-wrap relative inline-flex">
          <SejongPillTabSvg />
          <div className="sj-pill-tab relative z-10 inline-flex items-baseline">
            <HeadingTag {...explanationLangAttrs(titleLang)} className="sj-topic-tab-title leading-none">
              {renderInlineEmphasis(title)}
            </HeadingTag>
            <SejongGloss text={translation} lang={host.translationLang} className="sj-tab-gloss" />
          </div>
        </div>
        {subtitle ? <p className="sj-gloss text-pretty text-sm">{renderInlineEmphasis(subtitle)}</p> : null}
        {audioCue}
      </div>
    )
  }

  if (resolved === 'sj-grammar-tab') {
    return (
      <div data-appearance={appearance} data-sj-heading="sj-grammar-tab" className="sj-grammar-tab-anchor relative flex items-center gap-2">
        <div className="sj-grammar-tab relative inline-flex items-center justify-center">
          <HeadingTag {...explanationLangAttrs(titleLang)} className="sj-grammar-tab-title leading-none">
            {renderInlineEmphasis(title)}
          </HeadingTag>
          <SejongGrammarArrowSvg className="sj-grammar-tab-tail" />
        </div>
        <SejongGloss text={translation} lang={host.translationLang} className="sj-grammar-tab-gloss" />
        {subtitle ? <p className="sj-gloss text-pretty text-sm">{renderInlineEmphasis(subtitle)}</p> : null}
        {audioCue}
      </div>
    )
  }

  if (resolved === 'sj-practice-tab') {
    return (
      <div data-appearance={appearance} data-sj-heading="sj-practice-tab" className="sj-practice-tab-row relative flex items-center">
        <div className="sj-practice-ribbon relative inline-flex shrink-0 items-center justify-center">
          <HeadingTag {...explanationLangAttrs(titleLang)} className="sj-practice-ribbon-title leading-none">
            {renderInlineEmphasis(title)}
          </HeadingTag>
          <span aria-hidden="true" className="sj-practice-fold">
            <SejongRibbonFoldSvg />
          </span>
        </div>
        <SejongGloss text={translation} lang={host.translationLang} className="sj-practice-ribbon-gloss" />
        {subtitle ? <p className="sj-gloss text-pretty text-sm">{renderInlineEmphasis(subtitle)}</p> : null}
        {audioCue}
      </div>
    )
  }

  return (
    <div data-appearance={appearance} data-sj-heading={resolved} className="sj-heading-default flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
          {badge ? (
            <span {...explanationLangAttrs(badgeLang)} className="sj-heading-badge inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold">
              {renderInlineEmphasis(badge)}
            </span>
          ) : null}
          <HeadingTag {...explanationLangAttrs(titleLang)} className="sj-heading-title text-balance text-lg font-extrabold tracking-tight">
            {renderInlineEmphasis(title)}
          </HeadingTag>
        </div>
        {audioCue}
      </div>
      {subtitle ? <p className="sj-gloss text-pretty text-sm">{renderInlineEmphasis(subtitle)}</p> : null}
      <SejongGloss text={translation} lang={host.translationLang} className="text-sm" />
    </div>
  )
}
