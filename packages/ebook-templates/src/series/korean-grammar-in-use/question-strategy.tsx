import { createContext, useContext, useState, type ReactNode } from 'react'

import { EbookHostOverrideProvider, useHost } from '../../core/kit/context.tsx'
import { renderInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type { QuestionPresentationStrategy } from '../../core/strategies/contracts.ts'
import { textbookQuestionStrategy } from '../../core/strategies/question-textbook.tsx'
import { KgiuChoiceGroupLabelContext, KgiuChoiceList, KgiuChoiceOption } from './choice-helpers.tsx'
import { KgiuFillBody, KgiuFillItem } from './fill-layouts.tsx'
import { KgiuInlineChoiceMark } from './inline-choice-mark.tsx'
import { KgiuItemGroups } from './item-groups.tsx'

export const KgiuSingleTestNumContext = createContext<string | null>(null)
const KgiuExerciseToggleContext = createContext<{ blockId: string; toggleControl: ReactNode } | null>(null)
export const KgiuSharedExerciseTranslationContext = createContext<{
  revealedByExerciseId: Readonly<Record<string, boolean>>
  toggleExercise: (exerciseId: string) => void
  hasLeadBlock: (exerciseId: string) => boolean
} | null>(null)

function KgiuExerciseTranslationScope({
  blockId,
  hasTranslations = true,
  children,
}: {
  blockId: string
  hasTranslations?: boolean
  children: ReactNode
}): ReactNode {
  const host = useHost()
  const shared = useContext(KgiuSharedExerciseTranslationContext)
  const [localRevealed, setLocalRevealed] = useState(false)
  const revealed = shared ? shared.revealedByExerciseId[blockId] === true : localRevealed
  const toggle = () => {
    if (shared) shared.toggleExercise(blockId)
    else setLocalRevealed((prev) => !prev)
  }
  const hasAny = hasTranslations || (shared?.hasLeadBlock(blockId) === true)
  const effectiveShow = host.showTranslation && revealed
  const showToggle = host.showTranslation && hasAny
  const toggleControl = showToggle ? (
    <button
      type="button"
      lang={host.uiLang}
      data-slot="row"
      data-kgiu-tr-toggle={blockId}
      aria-pressed={revealed}
      onClick={toggle}
      className="kgiu-ex-tr-toggle inline-flex min-h-11 shrink-0 self-end items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-9 sm:self-auto"
    >
      {host.t('ebook.exercise.showTranslation')}
    </button>
  ) : null

  const scopedHost = { ...host, showTranslation: effectiveShow }
  return (
    <div data-kgiu-exercise-scope={blockId} className="flex flex-col gap-3">
      <KgiuExerciseToggleContext.Provider value={{ blockId, toggleControl }}>
        <EbookHostOverrideProvider host={scopedHost}>
          {children}
        </EbookHostOverrideProvider>
      </KgiuExerciseToggleContext.Provider>
    </div>
  )
}

export function createKgiuQuestionStrategy(options?: {
  hideExerciseTranslationsByDefault?: boolean
}): QuestionPresentationStrategy {
  const hideByDefault = options?.hideExerciseTranslationsByDefault === true
  return {
    ...textbookQuestionStrategy,
    id: hideByDefault ? 'kgiu-korean-only-exercise' : 'kgiu-bilingual-exercise',
    FillBody: KgiuFillBody,
    InlineChoiceMark: KgiuInlineChoiceMark,
    FillItem: KgiuFillItem,
    ItemGroups: KgiuItemGroups,
    ExerciseScope: hideByDefault
      ? ({ blockId, hasTranslations, children }) => (
          <KgiuExerciseTranslationScope blockId={blockId} hasTranslations={hasTranslations}>
            {children}
          </KgiuExerciseTranslationScope>
        )
      : undefined,
    BlockPrompt: ({ source, translated, audioCue, replayControl, outdatedLabel, continued, headerControl }) => {
      const host = useHost()
      const scopeInfo = useContext(KgiuExerciseToggleContext)
      const singleTestNum = useContext(KgiuSingleTestNumContext)
      const hidePromptVisually = continued === true
      const trailingControl = headerControl ?? scopeInfo?.toggleControl ?? null
      const sourceIsAscii = source !== undefined && !/[가-힣]/.test(source)
      const numPrefixMatch = source !== undefined ? /^(\d+)\.\s+([\s\S]+)$/.exec(source.trim()) : null
      const promptNum = numPrefixMatch?.[1]
      const promptBody = numPrefixMatch?.[2] ?? source
      const effectiveNum = promptNum ?? singleTestNum
      return (
        <div
          className={
            hidePromptVisually
              ? 'flex flex-wrap items-center justify-end gap-2'
              : 'flex flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between'
          }
        >
          <div
            data-continued-prompt={hidePromptVisually ? 'hidden' : undefined}
            className={hidePromptVisually ? 'sr-only' : 'flex min-w-0 flex-1 flex-wrap items-center gap-3'}
          >
            {source || translated ? (
              effectiveNum ? (
                <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2.5 gap-y-1">
                  <span
                    aria-hidden={promptNum === undefined ? 'true' : undefined}
                    data-prompt-num={promptNum}
                    data-kgiu-test-qnum={promptNum === undefined ? effectiveNum : undefined}
                    className={promptNum ? 'kgiu-prompt-num shrink-0 font-bold tabular-nums' : 'kgiu-item-num shrink-0 font-bold tabular-nums'}
                  >
                    {effectiveNum}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    {promptBody ? (
                      <p lang={sourceIsAscii ? 'en' : undefined} className="kgiu-ex-prompt text-pretty leading-snug text-[var(--eb-ink)]">
                        {renderInlineEmphasis(promptBody)}
                      </p>
                    ) : null}
                    {translated ? (
                      <p lang={host.translationLang} className="kgiu-translation-line text-pretty">
                        {renderInlineEmphasis(translated)}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  {source ? (
                    <p lang={sourceIsAscii ? 'en' : undefined} className="kgiu-ex-prompt text-pretty leading-snug text-[var(--eb-ink)]">
                      {renderInlineEmphasis(source)}
                    </p>
                  ) : null}
                  {translated ? (
                    <p
                      lang={host.translationLang}
                      className={source ? 'kgiu-translation-line text-pretty' : 'kgiu-ex-prompt text-pretty text-[var(--eb-ink)]'}
                    >
                      {renderInlineEmphasis(translated)}
                    </p>
                  ) : null}
                </div>
              )
            ) : null}
            {audioCue}
            {replayControl}
          </div>
          {trailingControl}
          {outdatedLabel ? <span lang={host.uiLang} className="eb-muted-ink text-sm font-medium">{outdatedLabel}</span> : null}
        </div>
      )
    },
    ItemFrame: ({
      itemId,
      sourceLabel,
      continuedFrom,
      number,
      prompt,
      media,
      audioCue,
      gradeBadge,
      cueChips,
      translationSource,
      hint,
      materials,
      sourceCitation,
      children,
    }) => {
      const promotedTestNum = useContext(KgiuSingleTestNumContext)
      const hideVisualItemNum = promotedTestNum !== null && promotedTestNum === sourceLabel
      const stemLabelId = `kgiu-choice-stem-${itemId}`
      const displayNumber =
        sourceLabel !== undefined ? (
          <span className={hideVisualItemNum ? 'sr-only' : 'kgiu-item-num inline-flex shrink-0 items-baseline tabular-nums'}>
            {renderInlineEmphasis(sourceLabel)}
          </span>
        ) : number !== null ? (
          <span className="kgiu-item-num inline-flex shrink-0 items-baseline tabular-nums">{number}</span>
        ) : null
      const hasStemHeader =
        prompt !== undefined ||
        media !== null ||
        audioCue !== undefined ||
        cueChips !== undefined

      if (!hasStemHeader && displayNumber !== null) {
        const hasBadge = gradeBadge !== undefined && gradeBadge !== null && gradeBadge !== false
        return (
          <KgiuChoiceGroupLabelContext.Provider value={stemLabelId}>
            <div data-item-label={sourceLabel} data-item-continued={continuedFrom} className="kgiu-choice-item flex flex-col gap-2">
              {hasBadge ? (
                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-2.5">
                  <div data-choice-num-row="" className="flex items-center justify-between gap-2 sm:contents">
                    <span id={stemLabelId} className={hideVisualItemNum ? 'sr-only' : 'shrink-0 sm:pt-2'}>{displayNumber}</span>
                    <span data-choice-mobile-badge="" className="shrink-0 sm:hidden">{gradeBadge}</span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    {translationSource}
                    {hint}
                    {materials}
                    {children}
                  </div>
                  <span data-choice-desktop-badge="" className="hidden shrink-0 sm:inline-flex">{gradeBadge}</span>
                </div>
              ) : (
                <div className="flex items-start gap-2.5">
                  <span id={stemLabelId} className={hideVisualItemNum ? 'sr-only' : 'shrink-0 pt-2'}>{displayNumber}</span>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    {translationSource}
                    {hint}
                    {materials}
                    {children}
                  </div>
                </div>
              )}
              {sourceCitation ? (
                <p data-source-citation="" className="eb-muted-ink mt-1 text-right text-xs">
                  {renderInlineEmphasis(sourceCitation)}
                </p>
              ) : null}
            </div>
          </KgiuChoiceGroupLabelContext.Provider>
        )
      }

      const hasMedia = media !== null && media !== undefined
      const hasHeader = displayNumber !== null || hasStemHeader || gradeBadge !== undefined
      return (
        <KgiuChoiceGroupLabelContext.Provider value={hasHeader ? stemLabelId : undefined}>
          <div data-item-label={sourceLabel} data-item-continued={continuedFrom} className="kgiu-choice-item flex flex-col gap-2">
            {hasHeader ? (
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div id={stemLabelId} data-numbered-row="" className="flex min-w-0 flex-1 items-start gap-2.5">
                  {displayNumber ? <span className={hideVisualItemNum ? 'sr-only' : 'shrink-0 pt-2'}>{displayNumber}</span> : null}
                  <div
                    data-choice-stem-media={hasMedia ? 'true' : undefined}
                    className={`kgiu-choice-stem flex min-w-0 flex-1 flex-col gap-2${
                      hasMedia ? ' sm:flex-row sm:items-start sm:gap-4' : ''
                    }`}
                  >
                    {hasMedia ? (
                      <>
                        <div className="kgiu-stem-media shrink-0">{media}</div>
                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                          {prompt}
                          {audioCue}
                          {cueChips}
                        </div>
                      </>
                    ) : (
                      <>
                        {prompt}
                        {audioCue}
                        {cueChips}
                      </>
                    )}
                  </div>
                </div>
                {gradeBadge}
              </div>
            ) : null}
            {translationSource}
            {hint}
            {materials}
            {children}
            {sourceCitation ? (
              <p data-source-citation="" className="eb-muted-ink mt-1 text-right text-xs">
                {renderInlineEmphasis(sourceCitation)}
              </p>
            ) : null}
          </div>
        </KgiuChoiceGroupLabelContext.Provider>
      )
    },
    ChoiceList: KgiuChoiceList,
    ChoiceOption: KgiuChoiceOption,
  }
}
