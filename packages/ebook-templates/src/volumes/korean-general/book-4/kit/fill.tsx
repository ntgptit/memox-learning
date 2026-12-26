import type { CSSProperties, ReactNode } from 'react'

import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import type { FillBodyRenderProps, FillItemRenderProps } from '../../../../core/strategies/contracts.ts'

/** "cues-211": the words to use stand in a column of this printed width, the talk beside them. "-small": in small grey letters. */
const CUES = /^cues-(\d+)(-small)?$/u
const MODEL_NAME = /^(\u3008[^\u3009]+\u3009)\s*/u

/** "retell-2": the first two lines are heard, the others tell them to somebody else. */
const RETOLD = /^retell-(\d)$/u

/** "table-92x2": every item is a cell of a table with rows of this height; two of them share a row, the name of the row stands once at its left. "columns-92x2": the names stand above the cells. "titled-87x1-115": a line and a name over the table, the names of the rows 115 wide. "lined-...": names on white, the blanks ruled. */
const TABLE = /^(table|lined|titled|columns)-(\d+)x(\d)(?:-(\d+))?$/u

/** "sports -> yoga": two boxes with an arrow, the learner fills the second one; the talk about them at the right. */
function Swap({ model, itemId, number, promptParts, second, children }: { model: boolean; itemId: string; number: ReactNode; promptParts: FillItemRenderProps['promptParts']; second: ReactNode; children: ReactNode }): ReactNode {
  const { source = '', translated, explanationLang } = promptParts
  const name = model ? MODEL_NAME.exec(source)?.[1] : undefined
  return (
    <div data-item={itemId} data-fill-context={model ? 'true' : undefined} className={model ? 'b4-box b4-swap' : 'b4-item b4-swap'}>
      <span className={model ? 'b4-box-label' : 'b4-item-lead'}>{model ? name : number}</span>
      <div className="b4-swap-words">
        <div className="b4-swap-box">
          <p lang={explanationLang}>{renderInlineEmphasis(source.replace(MODEL_NAME, ''))}</p>
          {translated ? <p className="b4-tr">{renderInlineEmphasis(translated.replace(MODEL_NAME, ''))}</p> : null}
        </div>
        <span aria-hidden="true" className="b4-swap-arrow">{'\u21e8'}</span>
        <div className="b4-swap-box">{second}</div>
      </div>
      <div className="b4-swap-talk">{children}</div>
    </div>
  )
}

/** What was heard stands at the left (in the model as speech balloons beside the heads), what is passed on at the right. */
function Retold({ model, itemId, number, picture, heard, children }: { model: boolean; itemId: string; number: ReactNode; picture: ReactNode; heard: readonly ReactNode[]; children: ReactNode }): ReactNode {
  return (
    <div data-item={itemId} data-fill-context={model ? 'true' : undefined} className={model ? 'b4-box b4-retold-model' : 'b4-item b4-retold'}>
      <span className={model ? 'b4-box-label' : 'b4-item-lead'}>{number}</span>
      <div className="b4-retold-heard">
        {heard.map((line, idx) => (
          <div key={idx} data-turn={idx % 2 === 0 ? 'first' : 'second'} className="b4-retold-line">
            {picture ? <div className="b4-retold-head">{picture}</div> : null}
            {line}
          </div>
        ))}
      </div>
      <div className="b4-retold-said">{children}</div>
    </div>
  )
}

function Cue({ promptParts, model }: { promptParts: FillItemRenderProps['promptParts']; model: boolean }): ReactNode {
  const { source, translated, explanationLang } = promptParts
  const name = model && source ? MODEL_NAME.exec(source)?.[1] : undefined
  const words = name && source ? source.replace(MODEL_NAME, '') : source
  const meaning = name && translated ? translated.replace(MODEL_NAME, '') : translated
  return (
    <div className="b4-cue">
      {name ? <span className="b4-box-label">{name}</span> : null}
      {words ? <p lang={explanationLang}>{renderInlineEmphasis(words)}</p> : null}
      {meaning ? <p className="b4-tr">{renderInlineEmphasis(meaning)}</p> : null}
    </div>
  )
}

/** A printed line of an exercise: its number, the picture, then what is said or written. */
export function FillItem({ appearance, isContext, hasNumberedItems, hasLines, hideNumber, number, prompt, promptParts, itemMedia, itemHint, openSamples, index, itemId, renderInlineFlowBody, renderInlineFlowLineRange, renderSingleBlank, hasSegmentsOrLines }: FillItemRenderProps): ReactNode {
  const grid = appearance === undefined ? null : TABLE.exec(appearance)
  if (grid?.[1] === 'titled' && isContext) return <div data-item={itemId} className="b4-fill-group">{prompt}{renderInlineFlowBody({ mediaPlacement: 'external' })}</div>
  if (grid?.[1] === 'titled' && !prompt) return <div data-item={itemId} className="b4-fill-title">{renderInlineFlowBody({ mediaPlacement: 'external' })}{openSamples}</div>
  if (grid) {
    return (
      <div data-item={itemId} className="b4-fill-pair">
        <div className={grid[1] === 'columns' || index % Number(grid[3]) === 0 ? 'b4-fill-head' : 'sr-only'}>{prompt || number}</div>
        <div className="b4-fill-cell">{hasSegmentsOrLines ? renderInlineFlowBody({ mediaPlacement: 'external' }) : renderSingleBlank({ useEmUnits: true })}{openSamples}</div>
      </div>
    )
  }
  if (!hasSegmentsOrLines && !isContext) return renderSingleBlank({ useEmUnits: true })
  if (appearance === 'boxes') {
    return (
      <Swap model={isContext} itemId={itemId} number={number} promptParts={promptParts} second={renderInlineFlowLineRange(0, 1, { mediaPlacement: 'external' })}>
        {renderInlineFlowLineRange(1, undefined, { mediaPlacement: 'external' })}
        {openSamples}
      </Swap>
    )
  }
  const heard = appearance === undefined ? 0 : Number(RETOLD.exec(appearance)?.[1] ?? 0)
  if (heard > 0) {
    return (
      <Retold model={isContext} itemId={itemId} number={isContext ? prompt : number} picture={itemMedia} heard={Array.from({ length: heard }, (_, line) => renderInlineFlowLineRange(line, line + 1, { mediaPlacement: 'external' }))}>
        {renderInlineFlowLineRange(heard, undefined, { mediaPlacement: 'external' })}
        {openSamples}
      </Retold>
    )
  }
  const body = renderInlineFlowBody({ mediaPlacement: 'external' })
  const isModel = isContext && Boolean(promptParts.source ?? promptParts.translated)
  const cued = appearance !== undefined && CUES.test(appearance) && Boolean(promptParts.source ?? promptParts.translated)
  if (isModel) {
    return (
      <div data-fill-context="true" data-item={itemId} data-labelled="" data-cued={cued ? '' : undefined} data-pictured={itemMedia ? '' : undefined} className="b4-box b4-model">
        {cued ? <Cue promptParts={promptParts} model /> : <span className="b4-box-label">{prompt}</span>}
        {itemMedia ? <div className="b4-model-picture">{itemMedia}</div> : null}
        <div className="b4-box-body">{body}</div>
      </div>
    )
  }
  const shown = hideNumber ? null : number
  return (
    <div
      data-fill-context={isContext ? 'true' : undefined}
      data-item={itemId}
      data-pictured={itemMedia ? (index % 2 === 0 ? 'even' : 'odd') : undefined}
      data-talk={hasLines ? '' : undefined}
      data-unnumbered={shown === null && !hasNumberedItems ? '' : undefined}
      className="b4-item"
    >
      <span className="b4-item-lead">{shown}</span>
      {itemMedia ? <div className="b4-item-picture">{itemMedia}</div> : null}
      <div data-cued={cued ? '' : undefined} className="b4-item-body">
        {cued ? <Cue promptParts={promptParts} model={false} /> : prompt}
        {cued ? <div className="b4-cued-talk">{itemHint}{body}{openSamples}</div> : <>{itemHint}{body}{openSamples}</>}
      </div>
    </div>
  )
}

/** "paper-yellow-pic-196x125": the picture of the text stands at the left of its first lines. */
const PAPER_PICTURE = /-pic-(\d+)x(\d+)$/u

/** The words to choose from stand in a frame of their own above the text, never on its paper. */
export function FillBody({ appearance, layout, columns, promptPlacement, surface, mediaSize, wordBank, materials, renderMaterials, rows }: FillBodyRenderProps): ReactNode {
  const cues = appearance === undefined ? null : CUES.exec(appearance)
  const table = appearance === undefined ? null : TABLE.exec(appearance)
  const photo = appearance === undefined ? null : PAPER_PICTURE.exec(appearance)
  const pictures = materials.length > 0 ? renderMaterials(materials.map((entry) => entry.id)) : null
  const measures = { ...(cues ? { '--b4-cue': cues[1] } : {}), ...(table ? { '--b4-row': table[2], '--b4-cells': table[3], ...(table[4] ? { '--b4-names': table[4] } : {}) } : {}) } as CSSProperties
  return (
    <div data-fill-layout={layout} data-fill-columns={columns} data-prompt-placement={promptPlacement} data-fill-surface={surface} data-fill-appearance={appearance} data-media-size={mediaSize} data-cues={cues ? (cues[2] ? 'small' : 'text') : undefined} data-cells={table?.[3]} data-heads={table?.[1] === 'columns' ? 'top' : table?.[1] === 'lined' ? 'plain' : undefined} style={cues || table ? measures : undefined} className="b4-fill">
      {wordBank}
      {photo ? null : pictures}
      <div data-photo={photo ? '' : undefined} className="b4-fill-rows">
        {photo ? <div style={{ '--b4-photo-w': photo[1], '--b4-photo-h': photo[2] } as CSSProperties} className="b4-fill-photo">{pictures}</div> : null}
        {rows}
      </div>
    </div>
  )
}
