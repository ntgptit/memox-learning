import { Fragment, type CSSProperties, type ReactNode } from 'react'

import type { EbookOptionalCapabilities, ReadingPassageParagraphView } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { sizesOf } from './look.ts'
import { MailTools, PaperParts } from './paper.tsx'

const LIST_MARK = /^([\u2022\u00b7\u25a0\u25a1\u25a3\u25aa\u2605\u25cf]|\(\d+\)|[\u2460-\u2473](?= ))\s*/u
/** The hearts beside the title of an invitation have a colour of their own. */
const HEART = /(\u2665)/u
const COUNTED = /^\d+\. /u
/** "1) a name in bold - the words about it": the lines under it start further right. */
const NAMED = /^\*\*\d+\) /u
const SIGNED = /^[-\u2013][^-\u2013\s].*[-\u2013]$/u
/** The writer's name at the right end of the last line. */
const SIGNED_END = /\s+([-\u2013][^-\u2013\s]{1,8}[-\u2013])$/u
/** "[1] ___": a number in a square, then the line for the name of the paragraph. */
const SQUARED = /^\[(\d+)\]\s*/u
const WHOLE_BOLD = /^\*\*(?:(?!\*\*).)+\*\*$/su
const WHOLE_HAND = /^__(?:(?!__).)+__$/su

type Shape = 'squared' | 'heading' | 'list' | 'counted' | 'named' | 'signed' | 'said' | 'text'

function shapeOf(para: ReadingPassageParagraphView): Shape {
  if (para.speaker) return 'said'
  if (WHOLE_BOLD.test(para.text)) return 'heading'
  if (SQUARED.test(para.text)) return 'squared'
  if (LIST_MARK.test(para.text)) return 'list'
  if (COUNTED.test(para.text)) return 'counted'
  if (NAMED.test(para.text)) return 'named'
  if (SIGNED.test(para.text)) return 'signed'
  return 'text'
}

function Picture({ para, size }: { para?: ReadingPassageParagraphView; size?: CSSProperties }): ReactNode {
  return para?.pictureSrc ? <img src={para.pictureSrc} alt={para.pictureAlt ?? ''} style={size} className="b4-para-picture" /> : null
}

function Paragraph({ para, translationLang, bare = false, size }: { para: ReadingPassageParagraphView; translationLang?: string; bare?: boolean; size?: CSSProperties }): ReactNode {
  const shape = shapeOf(para)
  const named = shape === 'heading' ? para.text.slice(2, -2) : para.text
  const hand = WHOLE_HAND.test(named)
  const own = hand ? named.slice(2, -2) : named
  const squared = shape === 'squared' ? SQUARED.exec(own) : null
  const mark = shape === 'list' ? LIST_MARK.exec(own) : null
  const signed = shape === 'text' ? SIGNED_END.exec(own) : null
  return (
    <div data-paragraph={para.lineId} data-shape={shape} data-hand={hand ? '' : undefined} data-pictured={para.pictureSrc === undefined ? undefined : ''} className="b4-para">
      {para.marker ? <span data-paragraph-marker="" className="b4-para-number">{para.marker}</span> : null}
      {bare ? null : <Picture para={para} size={size} />}
      {para.speaker ? <span className="b4-para-name">{renderInlineEmphasis(para.speaker)}</span> : null}
      {mark ? <span className="b4-para-mark">{mark[1]}</span> : null}
      <p lang={para.explanationLang}>
        {squared ? <><span className="b4-para-square">{squared[1]}</span>{/_+$/.test(own) ? <span className="b4-para-rule" /> : null}</> : null}
        {renderInlineEmphasis(squared ? (/^_+$/.test(own.slice(squared[0].length)) ? '' : own.slice(squared[0].length)) : mark ? own.slice(mark[0].length) : signed ? own.slice(0, signed.index) : own)}
        {signed ? <span className="b4-para-signed"> {signed[1]}</span> : null}
        {para.audioCue}
      </p>
      {para.translation && para.translation !== para.text ? <p lang={translationLang} className="b4-tr">{renderInlineEmphasis(para.translation)}</p> : null}
    </div>
  )
}

/** "yellow-photos-156x208-202x120": the paper, then the printed size of the picture beside each paragraph that has one. */
const SIZED_PAPER = /^([a-z]+)-(photos-.+)$/u

/** "grey-22-28": the grey box, then the space over and beside its words on the scan; "-25": letters closer by thousandths. */
const GREY_SPACE = /^grey-(\d+)-(\d+)(?:-(\d+))?$/u

/** Lines said by named people one after the other share one frame. */
function groups(paragraphs: readonly ReadingPassageParagraphView[]): readonly (readonly ReadingPassageParagraphView[])[] {
  const found: ReadingPassageParagraphView[][] = []
  for (const para of paragraphs) {
    const last = found.at(-1)
    if (para.speaker && last?.[0]?.speaker) last.push(para)
    else found.push([para])
  }
  return found
}

/** A text to read on the paper the book prints it on: grey box, coloured memo, mail window, card. */
export const ReadingPassage: NonNullable<EbookOptionalCapabilities['ReadingPassage']> = ({ appearance, title, titleLang, titleTranslation, translationLang, audioCue, columns, paragraphs }) => {
  const framed = appearance === 'window' || appearance === 'mail'
  const beside = appearance === 'yellow-story'
  const top = framed ? paragraphs.filter((para, idx) => para.speaker !== undefined && paragraphs.slice(0, idx).every((other) => other.speaker !== undefined)) : []
  const rest = paragraphs.slice(top.length)
  const sizes = sizesOf(appearance, 'photos')
  const space = GREY_SPACE.exec(appearance ?? '')
  const pictured = paragraphs.filter((para) => para.pictureSrc !== undefined)
  const paper = SIZED_PAPER.exec(appearance ?? '')
  const own = sizesOf(paper?.[2], 'photos')
  const heading = title || audioCue ? (
    <div className={beside ? 'b4-text-head b4-text-beside' : 'b4-text-head'}>
      {title ? <h3 lang={titleLang} data-free-name="">{title.split(HEART).map((part, idx) => (idx % 2 === 1 ? <span key={idx} className="b4-heart">{part}</span> : <Fragment key={idx}>{renderInlineEmphasis(part)}</Fragment>))}</h3> : null}
      {audioCue}
      {titleTranslation ? <p lang={translationLang} className="b4-tr">{renderInlineEmphasis(titleTranslation)}</p> : null}
      {beside ? <Picture para={paragraphs[0]} /> : null}
    </div>
  ) : null
  return (
    <article data-b4-look={sizes.length > 0 ? 'photos' : space ? 'grey' : (paper?.[1] ?? appearance)} style={space ? ({ '--b4-over': space[1], '--b4-side': space[2], '--b4-close': space[3] ?? '0' } as CSSProperties) : undefined} data-columns={columns} data-numbered={paragraphs[0]?.marker ? '' : undefined} className="b4-text">
      <PaperParts look={appearance} />
      {framed ? (
        <div className="b4-text-top">
          {heading}
          {top.map((para) => <Paragraph key={para.lineId} para={para} translationLang={translationLang} />)}
          {appearance === 'mail' ? <MailTools /> : null}
        </div>
      ) : heading}
      <div className="b4-text-body">
        {sizes.length > 0 ? pictured.map((para, idx) => <Picture key={para.lineId} para={para} size={sizes[idx]} />) : null}
        {groups(rest).map((group) => {
          const drawn = group.map((para) => <Paragraph key={para.lineId} para={para} translationLang={translationLang} bare={beside || sizes.length > 0} size={own[pictured.indexOf(para)]} />)
          return group[0]?.speaker ? <div key={group[0].lineId} className="b4-para-talk">{drawn}</div> : drawn
        })}
      </div>
    </article>
  )
}
