import { useContext, type ReactNode } from 'react'

import type { FillItemRenderProps } from '../../core/strategies/contracts.ts'
import {
  hasFillPromptContent,
  KgiuInlinePromptCell,
  KgiuItemHeadline,
  KgiuItemSourceBox,
  KgiuPageKindContext,
  KgiuPromptTranslation,
  renderKgiuChapterTestStemItem,
  renderKgiuContextItem,
  renderKgiuItemBox,
} from './fill-prompt-helpers.tsx'
import { NewsFrame } from './news-frame.tsx'
import type { KgiuFillItemAppearance } from './supported-appearances.ts'

export { KgiuFillBody } from './fill-body-layouts.tsx'

type KgiuFillItemLayout = (props: FillItemRenderProps) => ReactNode

function renderKgiuItemShell(
  props: FillItemRenderProps,
  body: ReactNode,
  opts?: { bogiBox?: boolean; bogiSpanFull?: boolean; omitPrompt?: boolean; omitHintHead?: boolean; alignTop?: boolean },
): ReactNode {
  const isBogiGiven = props.isAllGiven && props.sourceLabel?.trim() === '보기'
  const showPrompt = opts?.omitPrompt !== true && hasFillPromptContent(props)
  const showInlinePrompt = showPrompt && props.promptPlacement === 'inline'
  const showHeadlinePrompt = showPrompt && !showInlinePrompt
  const hintHeadNode = opts?.omitHintHead ? null : props.hintHead
  const headlineNode = showHeadlinePrompt ? (
    <KgiuItemHeadline itemId={props.itemId} {...props.promptParts} />
  ) : null

  if (isBogiGiven && opts?.bogiBox === false) {
    return (
      <div className="flex flex-col gap-1.5">
        {headlineNode}
        <div
          data-given-item="true"
          data-bogi-item="true"
          data-has-media={props.media !== null || props.itemMedia !== null ? 'true' : undefined}
          className={`eb-f-item text-base leading-relaxed${opts?.alignTop ? ' items-start' : ''}`}
        >
          <span className="kgiu-bogi-pill shrink-0 rounded px-2 py-0.5 font-sans text-xs font-bold leading-none">
            보기
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {hintHeadNode}
            {body}
            {props.openSamples}
          </div>
        </div>
      </div>
    )
  }

  if (isBogiGiven) {
    const bogiInner = (
      <div
        data-given-item="true"
        data-bogi-item="true"
        className={`kgiu-bogi-box flex flex-wrap gap-3 rounded-lg border border-dotted px-4 py-3 text-base leading-relaxed${
          opts?.alignTop ? ' items-start' : ' items-baseline'
        }${opts?.bogiSpanFull ? ' sm:col-span-2' : ''}`}
      >
        <span className="kgiu-bogi-pill shrink-0 rounded px-2 py-0.5 font-sans text-xs font-bold leading-none">
          보기
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {hintHeadNode}
          {body}
          {props.openSamples}
        </div>
      </div>
    )
    return headlineNode ? (
      <div className={`flex flex-col gap-1.5${opts?.bogiSpanFull ? ' sm:col-span-2' : ''}`}>
        {headlineNode}
        {bogiInner}
      </div>
    ) : (
      bogiInner
    )
  }

  const row = (
    <div
      data-numbered-row={!props.hideNumber ? '' : undefined}
      data-given-item={props.isAllGiven ? 'true' : undefined}
      data-no-num={props.number === null ? 'true' : undefined}
      data-has-media={props.media !== null || props.itemMedia !== null ? 'true' : undefined}
      data-has-inline-prompt={showInlinePrompt ? 'true' : undefined}
      className={`eb-f-item text-base leading-relaxed${opts?.alignTop ? ' items-start' : ''}`}
    >
      {props.number}
      {showInlinePrompt ? <KgiuInlinePromptCell {...props.promptParts} /> : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {hintHeadNode}
        {body}
        {props.openSamples}
      </div>
    </div>
  )

  return headlineNode ? (
    <div className="flex flex-col gap-1.5">
      {headlineNode}
      {row}
    </div>
  ) : (
    row
  )
}

function renderDefaultInlineFlowItem(
  props: FillItemRenderProps,
  opts?: { flow?: 'lines' | 'prose'; bogiSpanFull?: boolean; omitPrompt?: boolean },
): ReactNode {
  const isAbove = props.mediaPlacement === 'above'
  if (props.itemMedia !== null && (isAbove || props.itemHint !== null)) {
    const sentence = props.renderInlineFlowBody({ mediaPlacement: 'external', flow: opts?.flow })
    const body = isAbove ? (
      <div data-media-above="" className="flex min-w-0 flex-col gap-2.5">{props.itemMedia}{props.itemHint}{sentence}</div>
    ) : (
      <div data-kgiu-media-hint-row="true" className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        <div className="kgiu-item-media-col flex flex-col items-center gap-1 sm:shrink-0">
          {props.itemMedia}
          <div className="kgiu-item-media-hint text-center">{props.itemHint}</div>
        </div>
        <div className="min-w-0 flex-1">{sentence}</div>
      </div>
    )
    return renderKgiuItemShell(props, body, {
      bogiSpanFull: opts?.bogiSpanFull,
      omitPrompt: opts?.omitPrompt,
      omitHintHead: true,
      alignTop: true,
    })
  }

  const flowBody = props.renderInlineFlowBody(opts?.flow ? { flow: opts.flow } : undefined)
  const body =
    props.hasLines || props.media === null ? (
      flowBody
    ) : (
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        {props.media}
        {flowBody}
      </div>
    )
  return renderKgiuItemShell(props, body, {
    bogiSpanFull: opts?.bogiSpanFull,
    omitPrompt: opts?.omitPrompt,
    alignTop: props.media !== null || props.itemMedia !== null,
  })
}

function ColumnHead({ line }: { line: ReturnType<FillItemRenderProps['renderContextLines']>[number] }): ReactNode {
  return (
    <div>
      {line.content}
      <KgiuPromptTranslation translated={line.translated} />
    </div>
  )
}

function renderSpeechBubbleItem(props: FillItemRenderProps, withArrow: boolean): ReactNode {
  if (props.isContext && props.index === 0 && props.hasLines && props.lineCount >= 2) {
    const headerLines = props.renderContextLines()
    return (
      <div
        data-fill-context="true"
        data-speech-bubble-header="true"
        className="kgiu-speech-col-header grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-lg px-3 py-2 text-center text-sm font-semibold sm:grid-cols-2 sm:px-4"
      >
        <ColumnHead line={headerLines[0]!} />
        <span aria-hidden="true" className="text-xs opacity-75 sm:hidden">→</span>
        <ColumnHead line={headerLines[1]!} />
      </div>
    )
  }
  if (props.isContext) return renderKgiuContextItem(props)
  if (!props.media) return renderDefaultInlineFlowItem(props)

  const arrow = withArrow ? (
    <span aria-hidden="true" className="kgiu-speech-arrow hidden shrink-0 text-lg font-bold sm:inline">
      →
    </span>
  ) : null

  const body = props.hasLines ? (
    <div data-speech-bubble-row="" className="kgiu-speech-row flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-3">
      <div className="kgiu-speech-media flex min-w-0 flex-col gap-2 sm:w-[30%] sm:shrink-0">
        {props.media}
        {props.lineCount > 1 ? props.renderInlineFlowLineRange(0, props.lineCount - 1) : null}
      </div>
      {arrow}
      <div data-speech-bubble-box="" className="kgiu-speech-bubble min-w-0 flex-1">
        {props.audioCue}
        {props.renderInlineFlowLineRange(props.lineCount - 1)}
      </div>
    </div>
  ) : (
    <div data-speech-bubble-row="" className="kgiu-speech-row flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-3">
      <div className="kgiu-speech-media sm:w-[30%] sm:shrink-0">{props.media}</div>
      {arrow}
      <div data-speech-bubble-box="" className="kgiu-speech-bubble min-w-0 flex-1">
        {props.renderInlineFlowBody()}
      </div>
    </div>
  )
  return renderKgiuItemShell(props, body)
}

function renderItemSourceItem(props: FillItemRenderProps, frame?: (source: ReactNode) => ReactNode): ReactNode {
  if (props.isContext) return renderKgiuContextItem(props)
  const sourceBox = hasFillPromptContent(props) ? (
    <KgiuItemSourceBox itemId={props.itemId} {...props.promptParts} />
  ) : null
  return (
    <div data-kgiu-item-source-group={props.itemId} className="flex flex-col gap-2">
      {sourceBox !== null && frame !== undefined ? frame(sourceBox) : sourceBox}
      {renderDefaultInlineFlowItem(props, { omitPrompt: true })}
    </div>
  )
}

function renderColumns3Item(props: FillItemRenderProps): ReactNode {
  if (props.isContext) return renderKgiuContextItem(props)
  const flowBody = props.renderInlineFlowBody()
  const body =
    !props.hasLines && props.media !== null ? (
      <div className="kgiu-pic-card-body flex min-w-0 flex-col items-center gap-2">
        <div className="w-full">{props.media}</div>
        <div className="w-full text-center">{flowBody}</div>
      </div>
    ) : props.hasLines || props.media === null ? (
      flowBody
    ) : (
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        {props.media}
        {flowBody}
      </div>
    )
  return renderKgiuItemShell(props, body, { bogiBox: false })
}

function renderColumnHeaderItem(props: FillItemRenderProps): ReactNode {
  if (props.isContext && props.index === 0 && props.hasLines && props.lineCount >= 2) {
    const headerLines = props.renderContextLines()
    return (
      <div
        data-fill-context="true"
        data-column-header-bar="true"
        className="kgiu-col-header-bar grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-xs px-3 py-2 text-center text-sm font-bold sm:grid-cols-[minmax(9rem,32%)_minmax(0,1fr)] sm:px-4"
      >
        <ColumnHead line={headerLines[0]!} />
        <span aria-hidden="true" className="text-xs opacity-80 sm:hidden">→</span>
        <ColumnHead line={headerLines[1]!} />
      </div>
    )
  }
  if (props.isContext) return renderKgiuContextItem(props)
  return renderDefaultInlineFlowItem(props)
}

export const KGIU_FILL_ITEM_LAYOUTS: Readonly<Record<KgiuFillItemAppearance, KgiuFillItemLayout>> = {
  'column-header': renderColumnHeaderItem,
  'speech-bubble': (props) => renderSpeechBubbleItem(props, false),
  'speech-bubble-arrow': (props) => renderSpeechBubbleItem(props, true),
  'passage-box': (props) =>
    props.isContext ? renderKgiuContextItem(props) : renderDefaultInlineFlowItem(props, { flow: 'prose' }),
  'columns-2': (props) =>
    props.isContext ? renderKgiuContextItem(props) : renderDefaultInlineFlowItem(props, { bogiSpanFull: true }),
  'columns-3': renderColumns3Item,
  headlines: (props) => (props.isContext ? renderKgiuContextItem(props) : renderDefaultInlineFlowItem(props)),
  'item-news': (props) => renderItemSourceItem(props, (source) => <NewsFrame hook="item">{source}</NewsFrame>),
  'item-source': (props) => renderItemSourceItem(props),
  'item-box': (props) => renderKgiuItemBox(props, renderKgiuContextItem),
  'stem-box': (props) => renderKgiuChapterTestStemItem(props, true, renderKgiuContextItem),
}

export function KgiuFillItem(props: FillItemRenderProps): ReactNode {
  const pageKind = useContext(KgiuPageKindContext)
  if (!props.isContext && !props.hasSegmentsOrLines) {
    return props.renderSingleBlank({ useEmUnits: true })
  }
  const layouts: Readonly<Record<string, KgiuFillItemLayout>> = KGIU_FILL_ITEM_LAYOUTS
  const specialized = props.appearance !== undefined ? layouts[props.appearance] : undefined
  if (specialized !== undefined) return specialized(props)
  if (props.isContext) return renderKgiuContextItem(props)
  if (pageKind === 'chapter-test' && (hasFillPromptContent(props) || props.leadLineCount > 0)) {
    return renderKgiuChapterTestStemItem(props, false, renderKgiuContextItem)
  }
  return renderDefaultInlineFlowItem(props)
}
