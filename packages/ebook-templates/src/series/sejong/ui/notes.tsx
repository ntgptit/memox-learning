import { Fragment, type ReactNode } from 'react'

import { explanationLangAttrs } from '../../../core/explanation/lang-attrs.ts'
import { useHost } from '../../../core/kit/context.tsx'
import type { EbookCoreKit, EbookOptionalCapabilities } from '../../../core/kit/contract.ts'
import { needsScrollingTable } from '../../../core/primitives/book-cue-table-parts.tsx'
import { DefaultCueTable } from '../../../core/primitives/book-cue-table.tsx'
import { renderInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import { StackingCueTable } from '../../../core/primitives/book-stacking-table.tsx'
import { SejongGrammarArrowSvg } from './icons.tsx'
import { useSejongPageContext } from './page-frame.tsx'
import { isSejongAppearance } from '../model/tokens.ts'
import { renderSejongAttentionNote, renderSejongTipNote } from './notes-extra.tsx'

export function renderInlineWithCross(text: string, variant: 'table' | 'prompt'): ReactNode {
  if (!text.includes('×')) return renderInlineEmphasis(text)
  const parts = text.split('×')
  return parts.map((part, idx) => (
    <Fragment key={idx}>
      {renderInlineEmphasis(part)}
      {idx < parts.length - 1 ? (
        <span className={`sj-cross-mark sj-cross-${variant}`}>
          <span className="sr-only">×</span>
        </span>
      ) : null}
    </Fragment>
  ))
}

export const SejongCueTable: NonNullable<EbookOptionalCapabilities['CueTable']> = (props) => {
  const host = useHost()
  const fallbackLabel = host.t('ebook.table.label')
  const rows =
    props.appearance === 'sj-form-table' && props.cellText
      ? props.rows.map((row, rowIdx) =>
          row.map((cell, cellIdx) => {
            const raw = props.cellText?.[rowIdx]?.[cellIdx]
            return raw !== undefined && raw.includes('×') ? renderInlineWithCross(raw, 'table') : cell
          }),
        )
      : props.rows
  const nextProps = { ...props, rows }
  const tableEl =
    props.appearance === 'sj-form-table' || needsScrollingTable(props) ? (
      <DefaultCueTable {...nextProps} fallbackLabel={fallbackLabel} />
    ) : (
      <StackingCueTable {...nextProps} fallbackLabel={fallbackLabel} />
    )
  if (props.appearance === 'sj-form-table' && props.headers.length !== 3) {
    return <div data-sj-table-cols={String(props.headers.length)}>{tableEl}</div>
  }
  return tableEl
}

export const SejongNoteCallout: EbookCoreKit['NoteCallout'] = ({
  tone,
  title,
  titleLang,
  titleTranslation,
  translationLang,
  body,
  translation,
  continuation,
  appearance,
  marker,
  level,
  children,
}) => {
  const pageCtx = useSejongPageContext()
  const resolved = appearance && isSejongAppearance(appearance) ? appearance : 'default'
  const indent = level === 3 ? 'pl-6' : level === 2 ? 'pl-3' : ''

  if (resolved === 'sj-tip') {
    return renderSejongTipNote({ tone, appearance, level, continuation, title, titleTranslation, body, translation, translationLang, indent })
  }
  if (resolved === 'sj-footnote') {
    return (
      <div data-tone={tone} data-appearance={appearance} data-sj-note="sj-footnote" className="sj-note sj-note-footnote flex flex-col">
        {body ? <p className="sj-footnote-ko text-pretty">{renderInlineEmphasis(body)}</p> : null}
        {translation ? <p lang={translationLang} className="sj-gloss sj-footnote-vi text-pretty">{renderInlineEmphasis(translation)}</p> : null}
      </div>
    )
  }

  if (resolved === 'sj-attention' || resolved === 'sj-attention-chips') {
    return renderSejongAttentionNote({ tone, appearance, resolved, level, continuation, title, body, translation, translationLang, indent, children })
  }

  if (resolved === 'sj-form-more') {
    return (
      <aside
        data-tone={tone}
        data-appearance={appearance}
        data-note-level={level}
        data-continuation={continuation ? 'true' : undefined}
        data-sj-note="sj-form-more"
        className={`sj-note sj-note-form-more flex flex-col ${indent}`}
      >
        <div className="sj-note-body sj-note-form-body min-w-0 flex-1 text-pretty">{children}</div>
      </aside>
    )
  }

  if (resolved === 'sj-meaning' || resolved === 'sj-form') {
    const isForm = resolved === 'sj-form'
    return (
      <aside
        data-tone={tone}
        data-appearance={appearance}
        data-note-level={level}
        data-continuation={continuation ? 'true' : undefined}
        data-sj-note={resolved}
        data-sj-meaning-cont={resolved === 'sj-meaning' && !title ? 'true' : undefined}
        className={`sj-note sj-note-pill-row flex flex-col gap-2 sm:flex-row sm:items-start ${indent}`}
      >
        {title ? (
          <div className="sj-note-pill-col flex shrink-0 flex-row items-center gap-2 sm:flex-col sm:items-center sm:gap-0.5">
            <span
              {...explanationLangAttrs(titleLang)}
              className="sj-coral-pill relative inline-flex items-center justify-center leading-none"
            >
              {renderInlineEmphasis(title)}
              <SejongGrammarArrowSvg className="sj-coral-pill-tail" />
            </span>
            {titleTranslation ? (
              <span lang={translationLang} className="sj-gloss sj-coral-pill-gloss text-center">
                {renderInlineEmphasis(titleTranslation)}
              </span>
            ) : null}
          </div>
        ) : null}
        <div
          className={
            isForm
              ? 'sj-note-body sj-note-form-body min-w-0 flex-1 text-pretty'
              : 'sj-note-body sj-note-meaning-body min-w-0 flex-1 text-pretty'
          }
        >
          {marker ? <span data-note-marker="" className="mr-1.5 font-bold">{renderInlineEmphasis(marker)}</span> : null}
          {children}
        </div>
      </aside>
    )
  }

  if (resolved === 'sj-instruction') {
    const isListening = pageCtx.pageKind === 'listening'
    const isReading = pageCtx.pageKind === 'reading'
    return (
      <aside
        data-tone={tone}
        data-appearance={appearance}
        data-note-level={level}
        data-continuation={continuation ? 'true' : undefined}
        data-sj-note="sj-instruction"
        data-sj-instruction-kind={isListening ? 'listening' : isReading ? 'reading' : 'default'}
        className={`sj-note sj-note-instruction flex items-center ${indent}`}
      >
        <div className="sj-note-instruction-content flex min-w-0 flex-1 flex-col">
          {title ? (
            <div className="flex flex-col gap-0.5">
              <div {...explanationLangAttrs(titleLang)} className="sj-note-title font-bold">
                {renderInlineEmphasis(title)}
              </div>
              {titleTranslation ? (
                <p lang={translationLang} className="sj-gloss text-pretty text-sm">
                  {renderInlineEmphasis(titleTranslation)}
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="sj-note-body min-w-0 text-pretty">{children}</div>
        </div>
      </aside>
    )
  }

  if (resolved === 'sj-transcript') {
    return (
      <aside
        data-tone={tone}
        data-appearance={appearance}
        data-note-level={level}
        data-continuation={continuation ? 'true' : undefined}
        data-sj-note="sj-transcript"
        className={`sj-note sj-note-transcript flex flex-col gap-2 rounded-xl px-4 py-3.5 text-sm ${indent}`}
      >
        {title ? (
          <div className="flex flex-col gap-0.5">
            <div {...explanationLangAttrs(titleLang)} className="sj-note-transcript-title font-extrabold">
              {renderInlineEmphasis(title)}
            </div>
            {titleTranslation ? (
              <p lang={translationLang} className="sj-gloss text-pretty text-sm">
                {renderInlineEmphasis(titleTranslation)}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="sj-note-body min-w-0 text-pretty leading-relaxed">{children}</div>
      </aside>
    )
  }

  return (
    <aside
      data-tone={tone}
      data-appearance={appearance}
      data-note-level={level}
      data-continuation={continuation ? 'true' : undefined}
      data-sj-note={resolved}
      className={`sj-note sj-note-default flex flex-col gap-1.5 rounded-xl border px-4 py-3.5 text-sm ${indent}`}
    >
      {title ? (
        <div className="flex flex-col gap-0.5">
          <div {...explanationLangAttrs(titleLang)} className="sj-note-title font-bold">
            {renderInlineEmphasis(title)}
          </div>
          {titleTranslation ? (
            <p lang={translationLang} className="sj-gloss text-pretty text-sm">
              {renderInlineEmphasis(titleTranslation)}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className={marker ? 'flex items-baseline gap-2' : undefined}>
        {marker ? (
          <span data-note-marker="" className="shrink-0 font-bold">
            {renderInlineEmphasis(marker)}
          </span>
        ) : null}
        <div className="sj-note-body min-w-0 flex-1 text-pretty leading-relaxed">{children}</div>
      </div>
    </aside>
  )
}
