import type { ReactNode } from 'react'

import type { EbookCustomBlockRenderProps } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { translationKey } from '../../../../core/schema/index.ts'
import { recipePatternDataSchema } from '../model/custom-blocks.schema.ts'
import { PotIcon } from './ornaments.tsx'

function SpeakerBust({ speaker, label }: { speaker: 'male' | 'female'; label?: string }): ReactNode {
  const defaultName = speaker === 'male' ? '남자' : '여자'
  return (
    <div className="flex shrink-0 flex-col items-center gap-0.5">
      <svg aria-hidden="true" viewBox="0 0 36 42" className="h-9 w-8">
        {speaker === 'male' ? (
          <>
            <path d="M9 13c0-5.5 4-9 9-9s9 3.5 9 9c0-2-2.5-3.5-9-3.5S9 11 9 13Z" fill="#5b5c64" />
            <circle cx="18" cy="14" r="6.8" fill="#ffffff" stroke="#5b5c64" strokeWidth="1.5" />
            <circle cx="15.5" cy="13.5" r="0.9" fill="#5b5c64" />
            <circle cx="20.5" cy="13.5" r="0.9" fill="#5b5c64" />
            <path d="M15.8 16.5c1.2 1 3.2 1 4.4 0" fill="none" stroke="#5b5c64" strokeWidth="1.1" strokeLinecap="round" />
            <path d="M8 38v-8c0-4 4.5-6.5 10-6.5S28 26 28 30v8Z" fill="#8e919b" stroke="#5b5c64" strokeWidth="1.4" />
            <path d="M15 24l3 5 3-5" fill="#ffffff" stroke="#5b5c64" strokeWidth="1.1" />
          </>
        ) : (
          <>
            <path d="M8 16c0-7 4.2-11.5 10-11.5S28 9 28 16v7H8v-7Z" fill="#5b5c64" />
            <circle cx="18" cy="14.5" r="6.4" fill="#ffffff" stroke="#5b5c64" strokeWidth="1.5" />
            <circle cx="15.7" cy="14" r="0.9" fill="#5b5c64" />
            <circle cx="20.3" cy="14" r="0.9" fill="#5b5c64" />
            <path d="M16 17c1.1 1 2.9 1 4 0" fill="none" stroke="#5b5c64" strokeWidth="1.1" strokeLinecap="round" />
            <path d="M9 38v-7.5c0-3.8 4-6.2 9-6.2s9 2.4 9 6.2V38Z" fill="#b77983" stroke="#5b5c64" strokeWidth="1.4" />
            <path d="M15 24.8l3 4 3-4" fill="#ffffff" stroke="#5b5c64" strokeWidth="1.1" />
          </>
        )}
      </svg>
      {label ? (
        <span className="eb-muted-ink text-[11px] font-medium">{renderInlineEmphasis(label)}</span>
      ) : (
        <span className="sr-only">{defaultName}</span>
      )}
    </div>
  )
}

export function renderRecipePattern({
  blockId,
  payloadVersion,
  data,
  fallbackText,
  mode,
  host,
}: EbookCustomBlockRenderProps): ReactNode {
  if (payloadVersion !== 1) {
    return (
      <div data-custom-block="recipe-pattern" className="rounded-xl border border-border p-4 text-sm">
        <p className="whitespace-pre-line">{renderInlineEmphasis(fallbackText)}</p>
      </div>
    )
  }

  const parsed = recipePatternDataSchema.safeParse(data)
  if (!parsed.success) {
    return (
      <div data-custom-block="recipe-pattern" className="rounded-xl border border-border p-4 text-sm">
        <p className="whitespace-pre-line">{renderInlineEmphasis(fallbackText)}</p>
      </div>
    )
  }

  const pattern = parsed.data
  const tr = (key: string) => (host.showTranslation ? host.translations[key] : undefined)
  const blockTr = tr(translationKey.block(blockId))

  if (pattern.variant === 'chat-pattern') {
    const titleTr = tr(translationKey.customField(blockId, 'title'))
    const summaryPairTr = tr(translationKey.customField(blockId, 'summaryPair'))
    const turnsTr = tr(translationKey.customField(blockId, 'turns'))
    const tipTr = tr(translationKey.customField(blockId, 'tip'))

    if (mode === 'reading') {
      return (
        <section
          data-custom-block="recipe-pattern"
          data-pattern-variant="chat-pattern"
          className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
        >
          <div className="flex flex-col gap-0.5">
            <h4 className="text-base font-bold">{renderInlineEmphasis(pattern.title)}</h4>
            {titleTr ? <p className="eb-muted-ink text-xs">{renderInlineEmphasis(titleTr)}</p> : null}
          </div>
          {pattern.summaryPair ? (
            <div className="flex flex-col gap-0.5">
              <p className="text-sm">
                <strong>{renderInlineEmphasis(pattern.summaryPair.leftSpeaker)}:</strong> {renderInlineEmphasis(pattern.summaryPair.leftText)} /{' '}
                <strong>{renderInlineEmphasis(pattern.summaryPair.rightSpeaker)}:</strong> {renderInlineEmphasis(pattern.summaryPair.rightText)}
              </p>
              {summaryPairTr ? <p className="tr-translation-vi eb-muted-ink whitespace-pre-line text-xs">{renderInlineEmphasis(summaryPairTr)}</p> : null}
            </div>
          ) : null}
          <ol className="flex flex-col gap-1.5 text-sm">
            {pattern.turns.map((turn, idx) => {
              const exprs = turn.expressions ?? []
              return (
                <li key={idx}>
                  <span className="mr-1.5 font-semibold tabular-nums">{idx + 1}.</span>
                  <strong>{turn.speaker === 'male' ? '남자' : '여자'}:</strong>{' '}
                  {exprs.length > 0 ? renderInlineEmphasis(exprs.join(' / ')) : <span className="eb-muted-ink">…</span>}
                </li>
              )
            })}
          </ol>
          {turnsTr ? <p className="tr-translation-vi eb-muted-ink whitespace-pre-line text-xs">{renderInlineEmphasis(turnsTr)}</p> : null}
          {pattern.tip ? <p className="text-sm text-muted-foreground">{renderInlineEmphasis(pattern.tip)}</p> : null}
          {tipTr ? <p className="tr-translation-vi eb-muted-ink text-xs">{renderInlineEmphasis(tipTr)}</p> : null}
          {blockTr ? <p className="tr-translation-vi eb-muted-ink text-xs">{renderInlineEmphasis(blockTr)}</p> : null}
        </section>
      )
    }

    return (
      <section
        data-custom-block="recipe-pattern"
        data-pattern-variant="chat-pattern"
        className="tr-recipe-pattern flex flex-col gap-4 rounded-xl border px-4 py-4 sm:px-6 sm:py-5"
      >
        <div className="flex flex-col gap-0.5">
          <h4 className="text-base font-bold tracking-tight">
            <span aria-hidden="true" className="mr-1">•</span>
            {renderInlineEmphasis(pattern.title)}
          </h4>
          {titleTr ? <p className="tr-translation-vi eb-muted-ink text-xs">{renderInlineEmphasis(titleTr)}</p> : null}
        </div>

        {pattern.summaryPair ? (
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-8">
              <div className="flex items-center gap-2">
                <SpeakerBust speaker="male" label={pattern.summaryPair.leftSpeaker} />
                <div className="tr-chat-bubble tr-chat-bubble-left rounded-md border px-3 py-1.5 text-sm">
                  {renderInlineEmphasis(pattern.summaryPair.leftText)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="tr-chat-bubble tr-chat-bubble-right rounded-md border px-3 py-1.5 text-sm">
                  {renderInlineEmphasis(pattern.summaryPair.rightText)}
                </div>
                <SpeakerBust speaker="female" label={pattern.summaryPair.rightSpeaker} />
              </div>
            </div>
            {summaryPairTr ? <p className="tr-translation-vi eb-muted-ink whitespace-pre-line text-xs leading-5">{renderInlineEmphasis(summaryPairTr)}</p> : null}
          </div>
        ) : null}

        <div className="tr-chat-diagram flex flex-col divide-y divide-dashed border">
          {pattern.turns.map((turn, idx) => {
            const isMale = turn.speaker === 'male'
            const exprs = turn.expressions ?? []
            const multiCols = exprs.length >= 4
            return (
              <div
                key={idx}
                className={`flex items-center gap-3 px-3 py-3 sm:px-4 ${isMale ? 'justify-start' : 'justify-end'}`}
              >
                {isMale ? <SpeakerBust speaker="male" /> : null}
                <div
                  className={`tr-chat-bubble min-w-0 max-w-full rounded-md border px-3.5 py-2 text-sm leading-6 ${
                    isMale ? 'tr-chat-bubble-left' : 'tr-chat-bubble-right'
                  } ${exprs.length === 0 ? 'h-9 w-40 sm:w-56' : multiCols ? 'w-full max-w-xl' : 'min-w-[8rem]'}`}
                >
                  {exprs.length > 0 ? (
                    <ul className={multiCols ? 'grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-3' : 'flex flex-col gap-0.5'}>
                      {exprs.map((expr, eIdx) => (
                        <li key={eIdx} className="whitespace-pre-line">
                          {exprs.length > 1 ? <span aria-hidden="true" className="mr-1">•</span> : null}
                          {renderInlineEmphasis(expr)}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                {!isMale ? <SpeakerBust speaker="female" /> : null}
              </div>
            )
          })}
        </div>
        {turnsTr ? <p className="tr-translation-vi eb-muted-ink whitespace-pre-line text-xs leading-5">{renderInlineEmphasis(turnsTr)}</p> : null}

        {pattern.tip ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-start gap-2.5 text-sm leading-6">
              <PotIcon filled className="tr-pot-icon mt-1 h-4 w-5 shrink-0" />
              <p className="min-w-0 whitespace-pre-line text-pretty">{renderInlineEmphasis(pattern.tip)}</p>
            </div>
            {tipTr ? <p className="tr-translation-vi eb-muted-ink pl-7 text-xs leading-5">{renderInlineEmphasis(tipTr)}</p> : null}
          </div>
        ) : null}
        {blockTr ? <p className="tr-translation-vi eb-muted-ink text-xs leading-5">{renderInlineEmphasis(blockTr)}</p> : null}
      </section>
    )
  }

  const leadTr = tr(translationKey.customField(blockId, 'lead'))
  const formulaTr = tr(translationKey.customField(blockId, 'formula'))
  const choicesTr = tr(translationKey.customField(blockId, 'choices'))
  const stepsTr = tr(translationKey.customField(blockId, 'steps'))

  return (
    <section
      data-custom-block="recipe-pattern"
      data-pattern-variant="formula"
      className="tr-recipe-pattern flex flex-col gap-3.5 rounded-xl border px-4 py-4 sm:px-6 sm:py-5"
    >
      {pattern.lead ? (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-start gap-2 text-sm leading-6">
            <PotIcon filled className="tr-pot-icon mt-1 h-4 w-5 shrink-0" />
            <p className="min-w-0 text-pretty">{renderInlineEmphasis(pattern.lead)}</p>
          </div>
          {leadTr ? <p className="tr-translation-vi eb-muted-ink pl-7 text-xs leading-5">{renderInlineEmphasis(leadTr)}</p> : null}
        </div>
      ) : null}

      <div className="tr-formula-box border px-4 py-4 text-center text-lg font-bold tracking-wide sm:text-xl">
        {renderInlineEmphasis(pattern.formula)}
      </div>
      {formulaTr ? <p className="tr-translation-vi eb-muted-ink whitespace-pre-line text-center text-xs leading-5">{renderInlineEmphasis(formulaTr)}</p> : null}

      {pattern.choices && pattern.choices.length > 0 ? (
        <div className="flex flex-col items-center gap-1">
          <div className="tr-serif flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm sm:gap-x-8 sm:text-base">
            {pattern.choices.map((choice, idx) => (
              <span key={idx}>{renderInlineEmphasis(choice)}</span>
            ))}
          </div>
          {choicesTr ? <p className="tr-translation-vi eb-muted-ink whitespace-pre-line text-center text-xs leading-5">{renderInlineEmphasis(choicesTr)}</p> : null}
        </div>
      ) : null}

      {pattern.steps && pattern.steps.length > 0 ? (
        <ol className="flex flex-col gap-2 pt-1">
          {pattern.steps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm leading-6">
              <PotIcon number={idx + 1} className="tr-pot-icon mt-0.5 h-5 w-7 shrink-0" />
              <span className="min-w-0 text-pretty">{renderInlineEmphasis(step)}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {stepsTr ? <p className="tr-translation-vi eb-muted-ink whitespace-pre-line text-xs leading-5">{renderInlineEmphasis(stepsTr)}</p> : null}
      {blockTr ? <p className="tr-translation-vi eb-muted-ink whitespace-pre-line text-xs leading-5">{renderInlineEmphasis(blockTr)}</p> : null}
    </section>
  )
}
