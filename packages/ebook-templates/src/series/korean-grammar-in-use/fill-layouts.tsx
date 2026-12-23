import type { ReactNode } from 'react'

import type { FillBodyRenderProps, FillItemRenderProps } from '../../core/strategies/contracts.ts'

type KgiuFillItemLayout = (props: FillItemRenderProps) => ReactNode
type KgiuFillBodyLayout = (props: FillBodyRenderProps) => ReactNode

function renderKgiuItemShell(
  props: FillItemRenderProps,
  body: ReactNode,
  opts?: { bogiBox?: boolean; bogiSpanFull?: boolean },
): ReactNode {
  const isBogiGiven = props.isAllGiven && props.sourceLabel?.trim() === '보기'
  if (isBogiGiven && opts?.bogiBox === false) {
    return (
      <div
        data-given-item="true"
        data-bogi-item="true"
        data-has-media={props.media !== null ? 'true' : undefined}
        className="eb-f-item text-base leading-relaxed"
      >
        <span className="kgiu-bogi-pill shrink-0 rounded px-2 py-0.5 font-sans text-xs font-bold leading-none">
          보기
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {props.prompt}
          {props.hintHead}
          {body}
          {props.openSamples}
        </div>
      </div>
    )
  }

  if (isBogiGiven) {
    return (
      <div
        data-given-item="true"
        data-bogi-item="true"
        className={`kgiu-bogi-box flex flex-wrap items-baseline gap-3 rounded-lg border border-dotted px-4 py-3 text-base leading-relaxed${
          opts?.bogiSpanFull ? ' sm:col-span-2' : ''
        }`}
      >
        <span className="kgiu-bogi-pill shrink-0 rounded px-2 py-0.5 font-sans text-xs font-bold leading-none">
          보기
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {props.prompt}
          {props.hintHead}
          {body}
          {props.openSamples}
        </div>
      </div>
    )
  }

  return (
    <div
      data-numbered-row={!props.hideNumber ? '' : undefined}
      data-given-item={props.isAllGiven ? 'true' : undefined}
      data-no-num={props.number === null ? 'true' : undefined}
      data-has-media={props.media !== null ? 'true' : undefined}
      className="eb-f-item text-base leading-relaxed"
    >
      {props.number}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {props.prompt}
        {props.hintHead}
        {body}
        {props.openSamples}
      </div>
    </div>
  )
}

function renderDefaultInlineFlowItem(
  props: FillItemRenderProps,
  opts?: { passageStyle?: boolean; bogiSpanFull?: boolean },
): ReactNode {
  const flowBody = props.renderInlineFlowBody(opts?.passageStyle ? { passageStyle: true } : undefined)
  const body =
    props.hasLines || props.media === null ? (
      flowBody
    ) : (
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        {props.media}
        {flowBody}
      </div>
    )
  return renderKgiuItemShell(props, body, { bogiSpanFull: opts?.bogiSpanFull })
}

function renderSpeechBubbleItem(props: FillItemRenderProps, withArrow: boolean): ReactNode {
  if (props.isContext && props.index === 0 && props.hasLines && props.lineCount >= 2) {
    return (
      <div
        data-fill-context="true"
        data-speech-bubble-header="true"
        className="kgiu-speech-col-header grid grid-cols-1 gap-2 rounded-lg px-4 py-2 text-center text-sm font-semibold sm:grid-cols-2"
      >
        {props.renderContextLines().map((line) => (
          <div key={line.lineId}>{line.content}</div>
        ))}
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

function renderKgiuContextItem(props: FillItemRenderProps): ReactNode {
  return (
    <div data-fill-context="true" className="flex items-baseline gap-2 text-base leading-relaxed text-[var(--eb-ink)]">
      {props.hasNumberedItems ? (
        <span aria-hidden="true" data-fill-context-spacer="" className="inline-block min-w-7 shrink-0" />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {props.prompt}
        {props.hintHead}
        {props.renderInlineFlowBody()}
      </div>
    </div>
  )
}

const KGIU_FILL_ITEM_LAYOUTS: Readonly<Record<string, KgiuFillItemLayout>> = {
  'speech-bubble': (props) => renderSpeechBubbleItem(props, false),
  'speech-bubble-arrow': (props) => renderSpeechBubbleItem(props, true),
  'passage-box': (props) =>
    props.isContext ? renderKgiuContextItem(props) : renderDefaultInlineFlowItem(props, { passageStyle: true }),
  'columns-2': (props) =>
    props.isContext ? renderKgiuContextItem(props) : renderDefaultInlineFlowItem(props, { bogiSpanFull: true }),
  'columns-3': renderColumns3Item,
}

export function KgiuFillItem(props: FillItemRenderProps): ReactNode {
  if (!props.isContext && !props.hasSegmentsOrLines) {
    return props.renderSingleBlank({ useEmUnits: true })
  }
  const specialized = props.appearance !== undefined ? KGIU_FILL_ITEM_LAYOUTS[props.appearance] : undefined
  if (specialized !== undefined) return specialized(props)
  if (props.isContext) return renderKgiuContextItem(props)
  return renderDefaultInlineFlowItem(props)
}

function renderKgiuFillFrame(props: FillBodyRenderProps, inner: ReactNode, pictureRight?: boolean): ReactNode {
  return (
    <div
      data-fill-layout={props.layout}
      data-fill-surface={props.surface}
      data-fill-appearance={props.appearance}
      data-media-size={props.mediaSize}
      data-picture-right={pictureRight ? 'true' : undefined}
      className={
        props.surface
          ? 'eb-fill-surface flex flex-col gap-3 rounded-xl border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] p-4'
          : 'flex flex-col gap-3'
      }
    >
      {inner}
    </div>
  )
}

function renderDefaultFillBody(props: FillBodyRenderProps, wrappedRows: ReactNode): ReactNode {
  const allMaterialIds = props.materials.map((entry) => entry.id)
  return renderKgiuFillFrame(
    props,
    <>
      {props.wordBank}
      {allMaterialIds.length > 0 ? props.renderMaterials(allMaterialIds) : null}
      {wrappedRows}
    </>,
  )
}

const KGIU_FILL_BODY_LAYOUTS: Readonly<Record<string, KgiuFillBodyLayout>> = {
  'columns-2': (props) =>
    renderDefaultFillBody(
      props,
      props.hasGroups ? (
        props.rows
      ) : (
        <div data-fill-grid="columns-2" className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {props.rows}
        </div>
      ),
    ),
  'columns-3': (props) =>
    renderDefaultFillBody(
      props,
      props.hasGroups ? (
        props.rows
      ) : (
        <div data-fill-grid="columns-3" className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          {props.rows}
        </div>
      ),
    ),
  'passage-box': (props) =>
    renderDefaultFillBody(
      props,
      <div
        data-passage-box="true"
        className="kgiu-passage-box flex flex-col gap-3 border border-[var(--eb-field-edge)] bg-transparent p-4 sm:p-6"
      >
        {props.rows}
      </div>,
    ),
  'picture-right': (props) => {
    const rightPicIds: string[] = []
    const leftMatIds: string[] = []
    for (const entry of props.materials) {
      if (entry.kind === 'illustration' || entry.kind === 'labeled-diagram') {
        rightPicIds.push(entry.id)
      } else {
        leftMatIds.push(entry.id)
      }
    }
    if (rightPicIds.length === 0) return renderDefaultFillBody(props, props.rows)
    return renderKgiuFillFrame(
      props,
      <div className="kgiu-pic-right-layout flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        <div className="kgiu-pic-right-media order-first mx-auto w-3/5 shrink-0 sm:order-last sm:mx-0 sm:w-1/3">
          {props.renderMaterials(rightPicIds)}
        </div>
        <div className="kgiu-pic-right-body flex min-w-0 flex-1 flex-col gap-3 sm:w-2/3">
          {props.wordBank}
          {leftMatIds.length > 0 ? props.renderMaterials(leftMatIds) : null}
          {props.rows}
        </div>
      </div>,
      true,
    )
  },
}

export function KgiuFillBody(props: FillBodyRenderProps): ReactNode {
  const specialized = props.appearance !== undefined ? KGIU_FILL_BODY_LAYOUTS[props.appearance] : undefined
  if (specialized !== undefined) return specialized(props)
  return renderDefaultFillBody(props, props.rows)
}
