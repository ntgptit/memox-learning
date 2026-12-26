import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { BookCorrectMark } from '../../../../core/primitives/book-correct-mark.tsx'
import type { QuestionPresentationStrategy } from '../../../../core/strategies/contracts.ts'
import { textbookQuestionStrategy } from '../../../../core/strategies/question-textbook.tsx'
import { FillBody, FillItem } from './fill.tsx'
import { ItemGroups } from './item-groups.tsx'

const OPTION_MARK = /^([ⓐ-ⓩ①-⑳])\s*/u

/** Three short choices share a line, wider ones take the width they need; longer ones stand two by two. */
function perRow(labels: readonly string[]): '2' | '3' | 'flow' | 'full' {
  const longest = Math.max(...labels.map((label) => label.length))
  if (labels.length % 3 !== 0) return '2'
  if (labels.length === 6 && longest <= 14) return '3'
  if (longest <= 9) return '3'
  if (longest > 16 || labels.length !== 3) return '2'
  return labels.join('').length > 36 ? 'full' : 'flow'
}

export const printedQuestions: QuestionPresentationStrategy = {
  ...textbookQuestionStrategy,
  id: 'korean-general-book-4-questions',
  BlockPrompt: ({ source, explanationLang, translated, audioCue, replayControl, outdatedLabel, continued }) => (
    <div className={continued && !audioCue && !replayControl && !outdatedLabel ? 'sr-only' : 'b4-prompt'}>
      {source ? (
        <h3 lang={explanationLang} data-continued-prompt={continued ? 'hidden' : undefined} className={continued ? 'sr-only' : 'b4-instruction'}>
          {renderInlineEmphasis(source)}
        </h3>
      ) : null}
      {audioCue}
      {replayControl}
      {translated && !continued ? <p className={source ? 'b4-tr' : 'b4-instruction'}>{renderInlineEmphasis(translated)}</p> : null}
      {outdatedLabel ? <span className="b4-tr">{outdatedLabel}</span> : null}
    </div>
  ),
  ItemFrame: ({ sourceLabel, continuedFrom, number, prompt, media, audioCue, gradeBadge, cueChips, translationSource, hint, materials, sourceCitation, children }) => translationSource ? (
    <div data-item-label={sourceLabel} data-numbered-row="" className="b4-translate">
      <div className="b4-translate-text">{translationSource}</div>
      <div className="b4-translate-answer">
        <span className="b4-item-lead">{number}</span>
        <div className="b4-item-body">
          {hint}
          {children}
        </div>
      </div>
    </div>
  ) : (
    <div data-item-label={sourceLabel} data-item-continued={continuedFrom} {...(number === null || !(prompt || media || sourceLabel) ? { 'data-unnumbered': '' } : { 'data-numbered-row': '' })} className="b4-item">
      {number === null || !(prompt || media || sourceLabel) ? null : <span className="b4-item-lead">{number}</span>}
      <div className="b4-item-body">
        {prompt || audioCue || gradeBadge || cueChips ? (
          <div className="b4-item-head">
            {prompt}
            {audioCue}
            {cueChips}
            {gradeBadge}
          </div>
        ) : null}
        {media ? <div className="b4-item-media">{media}</div> : null}
        {translationSource}
        {hint}
        {materials}
        {children}
        {sourceCitation ? <p data-source-citation="" className="b4-citation">{renderInlineEmphasis(sourceCitation)}</p> : null}
      </div>
    </div>
  ),
  FillItem,
  FillBody,
  ItemGroups,
  ChoiceList: ({ groupProps, choiceLayout, optionLabels = [], children }) => (
    <div {...groupProps} data-choice-layout={choiceLayout === 'row' ? 'options-row' : 'options-wrap'} data-per-row={choiceLayout === 'row' ? perRow(optionLabels) : undefined} className="b4-options">
      {children}
    </div>
  ),
  ChoiceOption: ({ itemId, optionId, rawLabel, label, selected, disabled, correctMark, isWrongSelected, ariaLabel, onSelect }) => {
    const mark = rawLabel ? OPTION_MARK.exec(rawLabel) : null
    return (
      <button
        type="button"
        onClick={onSelect}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={ariaLabel}
        data-evidence-anchor={itemId ? `option:${itemId}:${optionId}` : undefined}
        data-choice-selected={selected ? '' : undefined}
        data-choice-correct-revealed={correctMark === undefined ? undefined : ''}
        data-choice-wrong={isWrongSelected ? '' : undefined}
        className="b4-option"
      >
        <span aria-hidden={mark ? undefined : true} className="b4-option-mark">{mark?.[1] ?? ''}</span>
        <span className="b4-option-text">{mark && rawLabel ? renderInlineEmphasis(rawLabel.slice(mark[0].length)) : label}</span>
        {correctMark === undefined ? null : <BookCorrectMark label={correctMark} />}
      </button>
    )
  },
}
