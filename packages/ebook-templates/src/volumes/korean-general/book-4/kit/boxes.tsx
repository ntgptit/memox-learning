import type { ReactNode } from 'react'

import { useHost } from '../../../../core/kit/context.tsx'
import type { EbookCoreKit, EbookOptionalCapabilities, ExampleBoxCapabilityProps, ExampleBoxLineView } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { BinList } from './bins.tsx'
import { DialogueLine } from './lines.tsx'
import { sizesOf } from './look.ts'
import { useInsideTip } from './notes.tsx'

const EXAMPLE_MARK = /^(예\))\s*/u

const WORD_BREAK = ' \u00b7 '

/** Examples in a TIPS box: "예)" stands alone in front, the lines under it start where its words start. */
function TipExamples({ lines, translationLang }: { lines: readonly ExampleBoxLineView[]; translationLang?: string }): ReactNode {
  const twoColumns = lines.some((line) => line.column === 2)
  return (
    <div data-columns={twoColumns ? 2 : undefined} className="b4-tips-examples">
      {lines.map((line) => {
        const mark = EXAMPLE_MARK.exec(line.text)
        return (
          <div key={line.lineId} data-column={line.column} className="b4-tips-line">
            <span className="b4-tips-mark">{mark?.[1] ?? ''}</span>
            <DialogueLine text={mark ? line.text.slice(mark[0].length) : line.text} explanationLang={line.explanationLang} translation={line.translation} translationLang={translationLang} />
          </div>
        )
      })}
    </div>
  )
}

function Lines({ lines, translationLang }: { lines: readonly ExampleBoxLineView[]; translationLang?: string }): ReactNode {
  return lines.map((line) => (
    <DialogueLine
      key={line.lineId}
      speaker={line.speaker}
      text={line.text}
      groupStart={line.groupStart}
      explanationLang={line.explanationLang}
      translation={line.translation}
      translationLang={translationLang}
    />
  ))
}

export const ExampleFrame: EbookCoreKit['ExampleFrame'] = ({ label, appearance, children }) => (
  <div data-b4-look={appearance} data-labelled={label ? '' : undefined} className="b4-box">
    {label ? <span className="b4-box-label">{renderInlineEmphasis(label)}</span> : null}
    <div className="b4-box-body">{children}</div>
  </div>
)

/** The book names a box only where it prints a name, so the default name of the reader is not drawn. */
export function ExampleBox({ appearance, explicitLabel, framedLines, hasCaptions, renderFramedBody, renderCaptions }: ExampleBoxCapabilityProps): ReactNode {
  const insideTip = useInsideTip()
  const { translationLang } = useHost()
  if (insideTip) return <TipExamples lines={framedLines} translationLang={translationLang} />
  if (appearance === 'grammar') {
    return (
      <div className="b4-grammar-examples">
        <Lines lines={framedLines} translationLang={translationLang} />
      </div>
    )
  }
  if (appearance === 'questions') {
    return (
      <div className="b4-questions">
        <Lines lines={framedLines} translationLang={translationLang} />
      </div>
    )
  }
  if (appearance === 'words' || appearance === 'words-framed') {
    return (
      <div data-b4-look={appearance} className="b4-box b4-word-lines">
        {framedLines.map((line) => (
          <div key={line.lineId}>
            <p lang={line.explanationLang} className="b4-word-line">
              {line.text.split(WORD_BREAK).map((word) => (
                <span key={word}>{renderInlineEmphasis(word)}</span>
              ))}
            </p>
            {line.translation ? <p lang={translationLang} className="b4-tr">{renderInlineEmphasis(line.translation)}</p> : null}
          </div>
        ))}
      </div>
    )
  }
  if (appearance === 'bins') return <BinList title={explicitLabel} lines={framedLines} translationLang={translationLang} />
  const columns = /^points-(\d)/.exec(appearance ?? '')?.[1]
  if (columns) {
    const list = (
      <ul data-b4-look={appearance} data-columns={columns} className="b4-points">
        {framedLines.map((line) => (
          <li key={line.lineId}>
            <span lang={line.explanationLang}>{renderInlineEmphasis(line.text)}</span>
            {line.translation ? <span lang={translationLang} className="b4-tr">{renderInlineEmphasis(line.translation)}</span> : null}
          </li>
        ))}
      </ul>
    )
    return explicitLabel ? (
      <div className="b4-points-named">
        <p className="b4-points-name">{renderInlineEmphasis(explicitLabel)}</p>
        {list}
      </div>
    ) : list
  }
  const plain = framedLines.every((line) => line.role === undefined && line.column === undefined)
  return (
    <>
      <ExampleFrame label={explicitLabel} appearance={appearance}>
        {plain ? <Lines lines={framedLines} translationLang={translationLang} /> : renderFramedBody()}
      </ExampleFrame>
      {hasCaptions ? <div className="b4-box-captions">{renderCaptions()}</div> : null}
    </>
  )
}

function Picture({ src, alt, assetId }: { src: string | null; alt: string; assetId?: string }): ReactNode {
  if (src) return <img src={src} alt={stripInlineEmphasis(alt)} data-asset={assetId} loading="lazy" className="b4-picture" />
  return (
    <div role="img" aria-label={stripInlineEmphasis(alt)} className="b4-picture-missing">
      {renderInlineEmphasis(alt)}
    </div>
  )
}

export const IllustrationFrame: EbookCoreKit['IllustrationFrame'] = ({ src, alt, caption, assetId }) => (
  <figure className="b4-figure">
    <Picture src={src} alt={alt} assetId={assetId} />
    {caption ? <figcaption>{renderInlineEmphasis(caption)}</figcaption> : null}
  </figure>
)

type GalleryItems = Parameters<NonNullable<EbookOptionalCapabilities['IllustrationGallery']>>[0]['items']
const MARKED = /^(.*?)\s*([○×])$/u

/** Pictures with a grey ring or cross over them, in one row under the situation they belong to. */
function MarkedPictures({ items }: { items: GalleryItems }): ReactNode {
  const cells = items.map((item) => {
    const found = MARKED.exec(item.captionParts?.source ?? item.caption ?? '')
    return { item, situation: found?.[1] ?? '', mark: found?.[2] }
  })
  const situations = [...new Set(cells.map((cell) => cell.situation))]
  return (
    <div className="b4-table b4-marked">
      <table>
        <thead>
          <tr>
            {situations.map((situation) => (
              <th key={situation} scope="colgroup" colSpan={cells.filter((cell) => cell.situation === situation).length}>{renderInlineEmphasis(situation)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {cells.map(({ item, mark }) => (
              <td key={item.itemId}>
                <span data-mark={mark} className="b4-mark">
                  <Picture src={item.src} alt={item.alt} />
                  <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="6">
                    {mark === '×' ? <path d="M8 8 92 92M92 8 8 92" /> : <circle cx="50" cy="50" r="46" />}
                  </svg>
                  <span className="sr-only">{mark}</span>
                </span>
                {item.captionParts?.translated ? <span className="b4-tr">{renderInlineEmphasis(item.captionParts.translated)}</span> : null}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

const SIZED = /^(row|pair|near|close|panel|named)-\d/u
const NUMBERED = /^(\(\d\))\s*/u

/** "mosaic-1x31-1x35-2x34": the strip of an opener in columns of this share of its width, each with so many pictures; "-top": the words stand over the picture. */
const STRIP = /^mosaic((?:-\d+x\d+)+)(-top)?$/u

function PictureStrip({ items, columns, top }: { items: GalleryItems; columns: string; top: boolean }): ReactNode {
  const { translationLang } = useHost()
  const sizes = columns.slice(1).split('-').map((column) => column.split('x').map(Number))
  const stacks = sizes.map(([count = 1, share = 1], at) => {
    const from = sizes.slice(0, at).reduce((sum, [before = 1]) => sum + before, 0)
    return { share, pictures: items.slice(from, from + count) }
  })
  const told = items.filter((item) => item.captionParts?.translated)
  return (
    <>
      <div data-words={top ? 'top' : undefined} className="b4-strip">
        {stacks.map((stack) => (
          <div key={stack.pictures[0]?.itemId} style={{ flexGrow: stack.share }} className="b4-strip-column">
            {stack.pictures.map((item) => (
              <figure key={item.itemId} className="b4-strip-figure">
                <Picture src={item.src} alt={item.alt} />
                {item.captionParts?.source ? <figcaption>{renderInlineEmphasis(item.captionParts.source)}</figcaption> : null}
              </figure>
            ))}
          </div>
        ))}
      </div>
      {told.length > 0 ? (
        <ul lang={translationLang} className="b4-strip-told">
          {told.map((item) => <li key={item.itemId} className="b4-tr">{renderInlineEmphasis(item.captionParts?.translated ?? '')}</li>)}
        </ul>
      ) : null}
    </>
  )
}

/** Pictures of a row, a panel, a strip or a grid of their own. */
export const IllustrationGallery: NonNullable<EbookOptionalCapabilities['IllustrationGallery']> = (props) => {
  const strip = STRIP.exec(props.appearance ?? '')
  if (strip?.[1]) return <PictureStrip items={props.items} columns={strip[1]} top={strip[2] !== undefined} />
  return props.appearance === 'marked' ? <MarkedPictures items={props.items} /> : <PictureRow {...props} />
}

/** "row-216x135-160x200", "pair-...", "panel-...": pictures side by side, each in its printed size. */
const PictureRow: NonNullable<EbookOptionalCapabilities['IllustrationGallery']> = ({ items, columns = 2, appearance }) => (
  <div data-b4-look={SIZED.exec(appearance ?? '')?.[1] ?? appearance} data-sized={SIZED.test(appearance ?? '') ? '' : undefined} data-columns={columns} data-count={items.length} className="b4-gallery">
    {items.map((item, idx) => (
      <figure key={item.itemId} style={sizesOf(appearance, SIZED.exec(appearance ?? '')?.[1] ?? 'row')[idx]} className="b4-figure">
        {NUMBERED.test(item.captionParts?.source ?? '') ? <span className="b4-figure-number">{NUMBERED.exec(item.captionParts?.source ?? '')?.[1]}</span> : null}
        <Picture src={item.src} alt={item.alt} />
        {item.captionParts?.source || item.captionParts?.translated ? (
          <figcaption>
            {item.captionParts.source ? <span>{renderInlineEmphasis(item.captionParts.source.replace(NUMBERED, ''))}</span> : null}
            {item.captionParts.translated ? <span className="b4-tr">{renderInlineEmphasis(item.captionParts.translated)}</span> : null}
          </figcaption>
        ) : null}
      </figure>
    ))}
  </div>
)

export const WordBank: NonNullable<EbookOptionalCapabilities['WordBank']> = ({ words }) => (
  <ul className="b4-words">
    {words.map((word) => (
      <li key={word}>{renderInlineEmphasis(word)}</li>
    ))}
  </ul>
)
