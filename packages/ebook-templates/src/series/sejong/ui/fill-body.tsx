import type { ReactNode } from 'react'

import type { FillBodyRenderProps } from '../../../core/strategies/contracts.ts'
import { findFillItemMeta, SejongFillContext } from './block-lookup.tsx'
import { useSejongPageBlocks } from './frames.tsx'
import { SejongOrderSlotsWrap } from './wave3-order.tsx'

export function SejongFillBody({
  appearance,
  layout,
  columns,
  promptPlacement,
  surface,
  mediaSize,
  wordBank,
  materials,
  renderMaterials,
  rowEntries,
  rows,
}: FillBodyRenderProps): ReactNode {
  const pageBlocks = useSejongPageBlocks()
  const firstMeta = findFillItemMeta(pageBlocks, rowEntries[0]?.itemId)
  const inSet = firstMeta?.inSet === true
  const setAppearance = firstMeta?.setAppearance
  const effectiveAppearance = appearance ?? setAppearance
  const materialIds = materials.map((m) => m.id)
  const hasWordBank = Boolean(wordBank)
  const hasBetweenMat =
    materialIds.some((id) => pageBlocks.get(id)?.appearance === 'sj-between') ||
    (inSet && hasWordBank && materials.some((m) => m.kind === 'illustration-gallery'))
  const hasOrderGallery =
    appearance === 'sj-order-slots' ||
    materialIds.some((id) => pageBlocks.get(id)?.appearance === 'sj-order-gallery') ||
    (!hasWordBank &&
      columns === undefined &&
      materials.some((m) => m.kind === 'illustration-gallery') &&
      Boolean(firstMeta?.segments?.some((s) => s.kind === 'choice')))
  const isStoryBox = inSet && hasWordBank && rowEntries.length === 1 && rowEntries[0]?.text === 'lines' && !rowEntries[0]?.sourceLabel && !hasBetweenMat
  const fillCtxValue = {
    surface,
    appearance,
    setAppearance,
    inSet,
    hasWordBank,
    columns,
    inlineWordBank: appearance === 'sj-item-chips' ? wordBank : undefined,
  }

  let body: ReactNode
  if (appearance === 'sj-family-tree') {
    const gen1 = rowEntries.slice(0, 2)
    const gen2 = rowEntries.slice(2)
    body = (
      <div
        data-fill-layout={layout}
        data-fill-appearance={appearance}
        data-sj-family-tree=""
        className="sj-ft-wrap flex flex-col"
      >
        <div data-sj-items="" className="sj-ft-panel relative flex flex-col items-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 385 240"
            preserveAspectRatio="none"
            className="sj-ft-lines-svg pointer-events-none hidden sm:block"
            fill="none"
          >
            <line x1="150" y1="68" x2="235" y2="68" />
            <line x1="192.5" y1="68" x2="192.5" y2="184" />
            <line x1="115" y1="184" x2="270" y2="184" />
          </svg>
          <div className="sj-ft-gen sj-ft-gen-1 relative z-10 flex items-end justify-center">
            {gen1.map((entry) => <div key={entry.itemId} className="sj-ft-slot">{entry.node}</div>)}
          </div>
          <div className="sj-ft-gen sj-ft-gen-2 relative z-10 flex items-end justify-center">
            {gen2.map((entry) => <div key={entry.itemId} className="sj-ft-slot">{entry.node}</div>)}
          </div>
        </div>
        {wordBank ? (
          <div data-sj-bank="" data-sj-bank-chips="true" data-sj-bank-grid="3" className="sj-chip-bank-wrap">
            {wordBank}
          </div>
        ) : null}
      </div>
    )
  } else if (appearance === 'sj-picture-answer') {
    body = (
      <div
        data-fill-layout={layout}
        data-fill-columns={columns}
        data-fill-appearance={appearance}
        data-sj-picture-answer=""
        className="sj-pa-wrap flex flex-col"
      >
        <div data-sj-items="" className="sj-pa-row flex flex-wrap items-end justify-center">
          {rows}
        </div>
        {wordBank ? (
          <div data-sj-bank="" data-sj-bank-chips="true" className="sj-chip-bank-wrap">
            {wordBank}
          </div>
        ) : null}
      </div>
    )
  } else if (appearance === 'sj-gray-panel') {
    body = (
      <div
        data-fill-layout={layout}
        data-fill-columns={columns}
        data-fill-appearance={appearance}
        data-sj-gray-panel="true"
        className="sj-gp-wrap flex flex-col"
      >
        <div className="sj-gp-panel flex flex-col">
          <div data-sj-items="" className="sj-gp-grid grid grid-cols-1 sm:grid-cols-2">
            {rows}
          </div>
        </div>
        {wordBank ? (
          <div data-sj-bank="" data-sj-bank-chips="true" className="sj-chip-bank-wrap">
            {wordBank}
          </div>
        ) : null}
      </div>
    )
  } else if (effectiveAppearance === 'sj-boxed-item') {
    body = (
      <div
        data-fill-layout={layout}
        data-fill-columns={columns}
        data-fill-appearance={effectiveAppearance}
        data-sj-boxed-item="true"
        data-sj-has-bank={hasWordBank ? 'true' : undefined}
        className="sj-boxed-item-wrap flex flex-col"
      >
        <div data-sj-items="" className="sj-boxed-item-card flex flex-col">
          {rows}
        </div>
        {materialIds.length > 0 ? renderMaterials(materialIds) : null}
        {wordBank ? (
          <div data-sj-bank="" data-sj-bank-chips="true" className="sj-chip-bank-wrap">
            {wordBank}
          </div>
        ) : null}
      </div>
    )
  } else if (appearance === 'sj-clock-table') {
    body = (
      <div data-fill-layout={layout} data-fill-columns={columns} data-fill-appearance={appearance} data-sj-clock-table="true" className="sj-clock-wrap flex flex-col">
        <div data-sj-items="" className="sj-clock-grid grid grid-cols-1 sm:grid-cols-3">{rows}</div>
        {wordBank ? <div data-sj-bank="" className="sj-clock-bank">{wordBank}</div> : null}
      </div>
    )
  } else if (appearance === 'sj-number-boxes') {
    body = (
      <div data-fill-layout={layout} data-fill-columns={columns} data-fill-surface={surface} data-fill-appearance={appearance} data-sj-number-boxes="true" className="sj-nb-wrap flex flex-col">
        {wordBank}
        <div data-sj-items="" className="sj-nb-grid grid grid-cols-1 sm:grid-cols-2">{rows}</div>
      </div>
    )
  } else if (hasBetweenMat) {
    body = (
      <div data-fill-layout={layout} data-fill-appearance={appearance} data-sj-between-wrap="true" data-sj-has-bank={hasWordBank ? 'true' : undefined} className="sj-fill-bank-chips-wrap sj-between-wrap flex flex-col">
        <div className="sj-between-row relative flex flex-col sm:flex-row sm:items-center sm:justify-center">
          <div className="sj-between-gallery-host">{renderMaterials(materialIds)}</div>
          <div data-sj-items="" className="sj-between-inputs relative z-10 flex flex-col">{rows}</div>
        </div>
        {wordBank ? <div data-sj-bank="" data-sj-bank-chips="true" className="sj-chip-bank-wrap">{wordBank}</div> : null}
      </div>
    )
  } else if (appearance === 'sj-picture-side') {
    body = (
      <div data-fill-layout={layout} data-fill-appearance={appearance} data-sj-picture-side="true" className="sj-pic-side-wrap flex flex-col">
        <div className="sj-pic-side-row flex flex-col sm:flex-row sm:items-center">
          {materialIds.length > 0 ? <div data-sj-picture="" className="sj-pic-side-media shrink-0">{renderMaterials(materialIds)}</div> : null}
          <div data-sj-items="" className="sj-items-list flex min-w-0 flex-1 flex-col">{rows}</div>
        </div>
        {wordBank ? <div data-sj-bank="" data-sj-bank-chips="true" className="sj-chip-bank-wrap">{wordBank}</div> : null}
      </div>
    )
  } else if (hasOrderGallery) {
    body = (
      <div data-fill-layout={layout} data-fill-appearance={appearance ?? 'sj-order-slots'} data-sj-order-slots-body="true" className="sj-order-slots-body flex flex-col">
        {materialIds.length > 0 ? <div className="sj-order-slots-mats flex flex-col">{renderMaterials(materialIds)}</div> : null}
        <SejongOrderSlotsWrap>{rows}</SejongOrderSlotsWrap>
      </div>
    )
  } else if (appearance === 'sj-item-chips') {
    body = (
      <div data-fill-layout={layout} data-fill-columns={columns} data-fill-appearance={appearance} data-sj-item-chips-wrap="true" className="sj-item-chips-wrap flex flex-col">
        <div data-sj-items="" className="sj-items-list flex flex-col">{rows}</div>
      </div>
    )
  } else if (appearance === 'sj-item-bank' || appearance === 'sj-item-bank-color' || appearance === 'sj-bank-two-color' || appearance === 'sj-bank-rows') {
    body = (
      <div data-fill-layout={layout} data-fill-columns={columns} data-fill-appearance={appearance} data-sj-item-bank={appearance} className="sj-item-bank-wrap flex flex-col">
        {wordBank}
        {materialIds.length > 0 ? renderMaterials(materialIds) : null}
        <div data-sj-items="" className="sj-items-list flex flex-col">{rows}</div>
      </div>
    )
  } else if (appearance === 'sj-bank-chips' || (inSet && hasWordBank)) {
    body = (
      <div
        data-fill-layout={layout}
        data-fill-columns={columns}
        data-prompt-placement={promptPlacement}
        data-fill-surface={surface}
        data-fill-appearance={appearance}
        data-media-size={mediaSize}
        data-sj-has-bank="true"
        data-sj-story-box={isStoryBox ? 'true' : undefined}
        className={isStoryBox ? 'sj-fill-bank-chips-wrap sj-story-box-wrap flex flex-col' : 'sj-fill-bank-chips-wrap flex flex-col'}
      >
        <div data-sj-items="" className={isStoryBox ? 'sj-items-list sj-story-box-panel flex flex-col' : 'sj-items-list flex flex-col'}>
          {rows}
        </div>
        {materialIds.length > 0 ? renderMaterials(materialIds) : null}
        {wordBank ? (
          <div data-sj-bank="" data-sj-bank-chips="true" className="sj-chip-bank-wrap">
            {wordBank}
          </div>
        ) : null}
      </div>
    )
  } else if (appearance === 'sj-picture-cards') {
    body = (
      <div
        data-fill-layout={layout}
        data-fill-columns={columns}
        data-prompt-placement={promptPlacement}
        data-fill-surface={surface}
        data-fill-appearance={appearance}
        data-media-size={mediaSize}
        className="sj-fill-body-pic flex flex-col"
      >
        {wordBank}
        {materialIds.length > 0 ? renderMaterials(materialIds) : null}
        <div data-sj-items="" data-sj-picture-grid="" className="sj-picture-grid grid grid-cols-1 sm:grid-cols-2">
          {rows}
        </div>
      </div>
    )
  } else if (columns === 2 && materialIds.length > 0) {
    body = (
      <div
        data-fill-layout={layout}
        data-fill-columns={columns}
        data-prompt-placement={promptPlacement}
        data-fill-surface={surface}
        data-fill-appearance={appearance}
        data-media-size={mediaSize}
        data-sj-fill-bank-below="true"
        className="sj-fill-body-bank-below flex flex-col"
      >
        {wordBank}
        <div data-sj-items="" className="sj-fill-two-col grid grid-cols-1 gap-4 sm:grid-cols-2">{rows}</div>
        <div data-sj-bank="" className="sj-fill-bank-tray">{renderMaterials(materialIds)}</div>
      </div>
    )
  } else if (inSet && materialIds.length > 0) {
    body = (
      <div
        data-fill-layout={layout}
        data-fill-columns={columns}
        data-prompt-placement={promptPlacement}
        data-fill-surface={surface}
        data-fill-appearance={appearance}
        data-media-size={mediaSize}
        data-sj-has-bank="true"
        className="sj-fill-bank-chips-wrap flex flex-col"
      >
        {wordBank}
        <div data-sj-items="" className="sj-items-list flex flex-col">{rows}</div>
        <div data-sj-bank="" className="sj-fill-bank-tray-wide">{renderMaterials(materialIds)}</div>
      </div>
    )
  } else {
    body = (
      <div
        data-fill-layout={layout}
        data-fill-columns={columns}
        data-prompt-placement={promptPlacement}
        data-fill-surface={surface}
        data-fill-appearance={appearance}
        data-media-size={mediaSize}
        data-sj-items=""
        className="flex flex-col gap-3"
      >
        {wordBank}
        {materialIds.length > 0 ? <div data-sj-shared-media="true" className="sj-shared-media">{renderMaterials(materialIds)}</div> : null}
        {rows}
      </div>
    )
  }

  return <SejongFillContext.Provider value={fillCtxValue}>{body}</SejongFillContext.Provider>
}
