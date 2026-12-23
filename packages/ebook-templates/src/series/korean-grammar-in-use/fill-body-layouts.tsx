import type { ReactNode } from 'react'

import type { FillBodyRenderProps, FillBodyRowEntry } from '../../core/strategies/contracts.ts'
import { NewsFrame } from './news-frame.tsx'
import type { KgiuFillBodyAppearance } from './supported-appearances.ts'

type KgiuFillBodyLayout = (props: FillBodyRenderProps) => ReactNode

function splitLeadingBogi(rowEntries: readonly FillBodyRowEntry[]): {
  readonly leadBogi: readonly FillBodyRowEntry[]
  readonly rest: readonly FillBodyRowEntry[]
} {
  let idx = 0
  while (idx < rowEntries.length) {
    const entry = rowEntries[idx]!
    if (entry.kind === 'given' && entry.sourceLabel?.trim() === '보기') idx += 1
    else break
  }
  return {
    leadBogi: rowEntries.slice(0, idx),
    rest: rowEntries.slice(idx),
  }
}

function renderMergedBogiGroup(entries: readonly FillBodyRowEntry[], spanFull?: boolean): ReactNode {
  return (
    <div
      data-bogi-merged="true"
      className={`kgiu-bogi-box kgiu-bogi-merged grid grid-cols-1 gap-4 rounded-lg border border-dotted px-4 py-3 sm:grid-cols-2${
        spanFull ? ' sm:col-span-2' : ''
      }`}
    >
      {entries.map((entry) => (
        <div key={entry.itemId} data-bogi-merged-col="" className="min-w-0">
          {entry.node}
        </div>
      ))}
    </div>
  )
}

function renderRowsWithMergedBogi(props: FillBodyRenderProps): ReactNode {
  if (props.hasGroups) return props.rows
  const { leadBogi, rest } = splitLeadingBogi(props.rowEntries)
  if (leadBogi.length < 2) return props.rows
  return (
    <>
      {renderMergedBogiGroup(leadBogi)}
      {rest.map((entry) => entry.node)}
    </>
  )
}

function renderKgiuFillFrame(props: FillBodyRenderProps, inner: ReactNode, pictureRight?: boolean): ReactNode {
  return (
    <div
      data-fill-layout={props.layout}
      data-fill-columns={props.columns}
      data-prompt-placement={props.promptPlacement}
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

function wrapInFillColumns(nodes: ReactNode, columns: 2 | 3 | undefined): ReactNode {
  if (columns === 2) {
    return (
      <div data-fill-grid="columns-2" className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        {nodes}
      </div>
    )
  }
  if (columns === 3) {
    return (
      <div data-fill-grid="columns-3" className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {nodes}
      </div>
    )
  }
  return nodes
}

function renderDefaultFillBody(props: FillBodyRenderProps, wrappedRows: ReactNode): ReactNode {
  const allMaterialIds = props.materials.map((entry) => entry.id)
  return renderKgiuFillFrame(
    props,
    <>
      {props.wordBank}
      {allMaterialIds.length > 0 ? props.renderMaterials(allMaterialIds) : null}
      {props.promptPlacement === 'inline' ? (
        <div data-inline-prompt-grid="" className="flex flex-col gap-3">
          {wrappedRows}
        </div>
      ) : (
        wrappedRows
      )}
    </>,
  )
}

export const KGIU_FILL_BODY_LAYOUTS: Readonly<Record<KgiuFillBodyAppearance, KgiuFillBodyLayout>> = {
  'column-header': (props) =>
    renderDefaultFillBody(
      props,
      <div data-kgiu-column-header-list="true" className="kgiu-col-header-list flex flex-col gap-3">
        {renderRowsWithMergedBogi(props)}
      </div>,
    ),
  'columns-2': (props) => {
    if (props.hasGroups) return renderDefaultFillBody(props, props.rows)
    const { leadBogi, rest } = splitLeadingBogi(props.rowEntries)
    const gridContent =
      leadBogi.length >= 2 ? (
        <>
          {renderMergedBogiGroup(leadBogi, true)}
          {rest.map((entry) => entry.node)}
        </>
      ) : (
        props.rows
      )
    return renderDefaultFillBody(
      props,
      <div data-fill-grid="columns-2" className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        {gridContent}
      </div>,
    )
  },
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
        className="kgiu-passage-box flex flex-col gap-3 border border-[var(--eb-field-edge)] p-4 sm:p-6"
      >
        {props.rows}
      </div>,
    ),
  'example-first': (props) => {
    const allIds = props.materials.map((entry) => entry.id)
    if (props.hasGroups || allIds.length === 0) {
      return renderDefaultFillBody(props, wrapInFillColumns(renderRowsWithMergedBogi(props), props.hasGroups ? undefined : props.columns))
    }
    const { leadBogi, rest } = splitLeadingBogi(props.rowEntries)
    const leadNode =
      leadBogi.length >= 2 ? renderMergedBogiGroup(leadBogi) : leadBogi.map((entry) => entry.node)
    const restNodes = rest.map((entry) => entry.node)
    const restBlock = rest.length >= 2 ? wrapInFillColumns(restNodes, props.columns) : restNodes
    return renderKgiuFillFrame(
      props,
      <>
        {props.wordBank}
        {leadNode}
        {props.renderMaterials(allIds)}
        {restBlock}
      </>,
    )
  },
  headlines: (props) =>
    renderDefaultFillBody(
      { ...props, wordBank: props.wordBank ? <NewsFrame hook="headlines">{props.wordBank}</NewsFrame> : null },
      renderRowsWithMergedBogi(props),
    ),
  'picture-first': (props) => {
    const allMaterialIds = props.materials.map((entry) => entry.id)
    return renderKgiuFillFrame(
      props,
      <>
        {allMaterialIds.length > 0 ? props.renderMaterials(allMaterialIds) : null}
        {props.wordBank}
        {renderRowsWithMergedBogi(props)}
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
    if (rightPicIds.length === 0) return renderDefaultFillBody(props, renderRowsWithMergedBogi(props))
    return renderKgiuFillFrame(
      props,
      <div className="kgiu-pic-right-layout flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        <div className="kgiu-pic-right-media order-first mx-auto w-3/5 shrink-0 sm:order-last sm:mx-0 sm:w-1/3">
          {props.renderMaterials(rightPicIds)}
        </div>
        <div className="kgiu-pic-right-body flex min-w-0 flex-1 flex-col gap-3 sm:w-2/3">
          {props.wordBank}
          {leftMatIds.length > 0 ? props.renderMaterials(leftMatIds) : null}
          {renderRowsWithMergedBogi(props)}
        </div>
      </div>,
      true,
    )
  },
  'picture-left': (props) => {
    if (props.hasGroups) return renderDefaultFillBody(props, props.rows)
    const leftPicIds: string[] = []
    const rightMatIds: string[] = []
    for (const entry of props.materials) {
      if (entry.kind === 'illustration' || entry.kind === 'labeled-diagram') {
        leftPicIds.push(entry.id)
      } else {
        rightMatIds.push(entry.id)
      }
    }
    if (leftPicIds.length === 0) return renderDefaultFillBody(props, renderRowsWithMergedBogi(props))
    if (props.rowEntries.length === 1 && props.rowEntries[0]!.text === 'passage') {
      return renderKgiuFillFrame(
        props,
        <>
          {props.wordBank}
          <div data-picture-flow="left" className="flex flex-col gap-4">
            {props.renderMaterials(leftPicIds)}
            {rightMatIds.length > 0 ? props.renderMaterials(rightMatIds) : null}
            {props.rows}
          </div>
        </>,
      )
    }
    return renderKgiuFillFrame(
      props,
      <div data-picture-left="true" className="kgiu-pic-left-layout flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
        <div className="kgiu-pic-left-media mx-auto w-3/5 shrink-0 sm:mx-0 sm:w-auto sm:max-w-[36%]">
          {props.renderMaterials(leftPicIds)}
        </div>
        <div className="kgiu-pic-left-body flex min-w-0 flex-1 flex-col gap-3">
          {props.wordBank}
          {rightMatIds.length > 0 ? props.renderMaterials(rightMatIds) : null}
          {renderRowsWithMergedBogi(props)}
        </div>
      </div>,
    )
  },
}

export function KgiuFillBody(props: FillBodyRenderProps): ReactNode {
  const layouts: Readonly<Record<string, KgiuFillBodyLayout>> = KGIU_FILL_BODY_LAYOUTS
  const specialized = props.appearance !== undefined ? layouts[props.appearance] : undefined
  if (specialized !== undefined) return specialized(props)
  if (!props.hasGroups && props.columns !== undefined) {
    const { leadBogi, rest } = splitLeadingBogi(props.rowEntries)
    const leadNode = leadBogi.length >= 2 ? renderMergedBogiGroup(leadBogi) : leadBogi.map((entry) => entry.node)
    return renderDefaultFillBody(
      props,
      <>
        {leadNode}
        {wrapInFillColumns(rest.map((entry) => entry.node), props.columns)}
      </>,
    )
  }
  return renderDefaultFillBody(props, renderRowsWithMergedBogi(props))
}
