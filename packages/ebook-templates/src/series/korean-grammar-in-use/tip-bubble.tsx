import type { ReactNode } from 'react'

import { printedLangAttrs } from '../../core/explanation/lang-attrs.ts'
import { useHost } from '../../core/kit/context.tsx'
import { renderInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import { translationKey, type EbookBlock } from '../../core/schema/index.ts'

export type GlossaryBoxBlock = Extract<EbookBlock, { kind: 'glossary-box' }>

export function KgiuTipBubble({ block }: { block: GlossaryBoxBlock }): ReactNode {
  const host = useHost()
  const entries = block.payload.entries
  const twoCols = entries.length >= 4
  const tipTitle = block.payload.title ?? 'Tip'
  return (
    <aside
      data-kgiu-tip-bubble={block.blockId}
      className="kgiu-tip-bubble relative mt-3 w-fit max-w-full rounded-xl border px-3.5 pt-4 pb-2"
    >
      <h4
        {...printedLangAttrs(tipTitle, host.explanationLanguages?.get(translationKey.block(block.blockId)))}
        className="kgiu-tip-badge absolute -top-3 left-3 inline-flex items-center rounded-full px-2.5 py-0.5 font-sans text-xs font-extrabold leading-none"
      >
        {renderInlineEmphasis(tipTitle)}
      </h4>
      <div className={twoCols ? 'grid grid-cols-1 gap-y-0.5 sm:-mx-1 sm:grid-cols-[auto_auto] sm:gap-x-2' : 'flex flex-col gap-0.5'}>
        {entries.map((entry) => {
          const meaning = host.translations[translationKey.vocab(entry.vocabId)]
          const saved = host.savedVocabKeys.has(entry.vocabId)
          return (
            <button
              key={entry.vocabId}
              type="button"
              data-slot="row"
              aria-pressed={saved}
              onClick={() =>
                host.onOpenVocab({
                  vocabId: entry.vocabId,
                  term: entry.term,
                  romanization: entry.romanization,
                  meaning,
                  audioCue: entry.audioCue,
                })
              }
              className="kgiu-tip-entry flex w-full cursor-pointer items-baseline gap-2 rounded px-1.5 py-0.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <strong className="shrink-0 font-sans font-bold text-[var(--eb-ink)]">
                {renderInlineEmphasis(entry.term)}
              </strong>
              {meaning ? (
                <span
                  lang={host.translationLang}
                  className="kgiu-tip-meaning min-w-0 flex-1 text-pretty font-sans text-[var(--eb-ink-muted)]"
                >
                  {renderInlineEmphasis(meaning)}
                </span>
              ) : null}
              {saved ? <span className="eb-accent-ink shrink-0 text-xs font-bold">✓</span> : null}
            </button>
          )
        })}
      </div>
    </aside>
  )
}

/** The Tip stands beside its lines when both fit on one row, otherwise under them at the right; it never narrows the lines. */
export function KgiuWithTip({
  tip,
  align,
  children,
}: {
  tip: GlossaryBoxBlock
  align: 'start' | 'end'
  children: ReactNode
}): ReactNode {
  return (
    <div
      data-kgiu-with-tip={align}
      className={`flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-4 sm:gap-y-1 ${align === 'end' ? 'sm:items-end' : 'sm:items-start'}`}
    >
      <div data-tip-host="" className="min-w-0 sm:grow sm:basis-auto">{children}</div>
      <div data-tip-slot="" className="max-w-full sm:ml-auto">
        <KgiuTipBubble block={tip} />
      </div>
    </div>
  )
}
