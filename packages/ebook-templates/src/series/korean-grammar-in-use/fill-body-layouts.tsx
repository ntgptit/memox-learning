import { Children, isValidElement, type ReactNode } from 'react'

import type { FillBodyRenderProps } from '../../core/strategies/contracts.ts'

type KgiuFillBodyLayout = (props: FillBodyRenderProps) => ReactNode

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
  'example-first': (props) => {
    const allIds = props.materials.map((entry) => entry.id)
    if (props.hasGroups || allIds.length === 0) return renderDefaultFillBody(props, props.rows)
    const rowNodes = Children.toArray(props.rows)
    let splitIdx = 0
    while (splitIdx < rowNodes.length) {
      const node = rowNodes[splitIdx]
      const p = isValidElement(node) ? (node.props as { isAllGiven?: boolean; sourceLabel?: string }) : null
      if (p?.isAllGiven === true && p.sourceLabel?.trim() === '보기') splitIdx += 1
      else break
    }
    const lead = rowNodes.slice(0, splitIdx)
    const rest = rowNodes.slice(splitIdx)
    const restBlock =
      rest.length >= 2 ? (
        <div data-fill-grid="columns-2" className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {rest}
        </div>
      ) : (
        rest
      )
    return renderKgiuFillFrame(
      props,
      <>
        {props.wordBank}
        {lead}
        {props.renderMaterials(allIds)}
        {restBlock}
      </>,
    )
  },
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
