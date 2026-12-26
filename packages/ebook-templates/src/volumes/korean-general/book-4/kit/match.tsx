import { useState, type ReactNode } from 'react'

import { useHost } from '../../../../core/kit/context.tsx'
import type { EbookOptionalCapabilities } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { translationKey, type EbookBlock } from '../../../../core/schema/index.ts'
import { widthsOf } from './look.ts'
import { useDrawnLines, type MatchLink } from './match-lines.tsx'

type MatchBlock = Extract<EbookBlock, { kind: 'exercise-match' }>
type LeftItem = MatchBlock['payload']['leftItems'][number]
type RightOption = MatchBlock['payload']['rightOptions'][number]

/** One printed entry. In a chain of three columns the middle entry ends one line and starts the next. */
interface Node {
  readonly key: string
  readonly column: number
  readonly item?: LeftItem
  readonly option?: RightOption
}

const MARK = /^([\u24d0-\u24e9\u2460-\u2473])\s*/u

/** The columns of the book: a group whose items repeat the options of the group before it continues the chain. */
function columnsOf({ payload }: MatchBlock): readonly (readonly Node[])[] {
  const stages = payload.groups ?? [{ itemIds: payload.leftItems.map((item) => item.itemId), optionIds: payload.rightOptions.map((option) => option.optionId) }]
  const itemOf = (id: string) => payload.leftItems.find((item) => item.itemId === id)
  const columns: Node[][] = [(stages[0]?.itemIds ?? []).map((id) => ({ key: id, column: 0, item: itemOf(id) }))]
  stages.forEach((stage, idx) => {
    const next = (stages[idx + 1]?.itemIds ?? []).map(itemOf)
    columns.push(
      stage.optionIds.map((id) => {
        const option = payload.rightOptions.find((entry) => entry.optionId === id)
        return { key: id, column: idx + 1, option, item: next.find((item) => item?.label === option?.label) }
      }),
    )
  })
  return columns
}

function Label({ node, number }: { node: Node; number?: string }): ReactNode {
  const host = useHost()
  const entry = node.option ?? node.item
  if (!entry) return null
  const mark = MARK.exec(entry.label)
  const src = entry.assetId ? host.resolveMediaUrl(entry.assetId) : null
  const meaning = node.option || !node.item || node.item.labelHidden ? undefined : host.showTranslation ? host.translations[translationKey.item(node.item.itemId)] : undefined
  return (
    <>
      {/^\d$/.test(entry.label) ? null : number ?? mark?.[1] ? <span className="b4-match-number">{number ?? mark?.[1]}</span> : null}
      {src ? <img src={src} alt={stripInlineEmphasis(entry.alt ?? entry.label)} className="b4-match-picture" /> : null}
      <span className={entry.labelHidden && src ? 'sr-only' : /^\d$/.test(entry.label) ? 'b4-para-square' : 'b4-match-text'}>
        {renderInlineEmphasis(mark ? entry.label.slice(mark[0].length) : entry.label)}
        {meaning ? <span lang={host.translationLang} className="b4-tr">{renderInlineEmphasis(meaning)}</span> : null}
      </span>
    </>
  )
}

/** Two or three columns with dots; a tap on one entry and one on the next column draws the line. */
/** "flip": the pictures with their numbers stand at the left, several sentences belong to each of them. */
export const ExerciseMatch: NonNullable<EbookOptionalCapabilities['ExerciseMatch']> = ({ block, answersByItem, statusOf, lockedOf, isAnswerRevealed, onMatch }) => {
  const host = useHost()
  const [active, setActive] = useState<Node | null>(null)
  const [told, setTold] = useState('')
  const columns = columnsOf(block)
  const flipped = block.appearance === 'flip'
  const shown = flipped ? [...columns].reverse() : columns
  const { pairs } = block.payload
  const nodes = columns.flat()
  const answerOf = (item: LeftItem): string | null => {
    if (item.given === true) return pairs.find((pair) => pair.itemId === item.itemId)?.optionId ?? null
    const answer = answersByItem[item.itemId]
    return answer?.kind === 'match' ? answer.optionId : null
  }
  const links = nodes.flatMap(({ key, item }): MatchLink[] => {
    if (!item) return []
    const chosen = answerOf(item)
    const status = item.given === true ? undefined : statusOf(item.itemId)
    const found: MatchLink[] = chosen === null ? [] : [{ key: `${key}>${chosen}`, from: `${key}>`, to: `>${chosen}`, kind: item.given === true ? 'given' : status === 'correct' ? 'correct' : status === 'incorrect' ? 'incorrect' : 'chosen' }]
    const right = item.given !== true && isAnswerRevealed(item.itemId) ? pairs.find((pair) => pair.itemId === item.itemId)?.optionId : undefined
    if (right !== undefined && right !== chosen) found.push({ key: `${key}=${right}`, from: `${key}>`, to: `>${right}`, kind: 'answer' })
    return found
  })
  const { board, dot, lines } = useDrawnLines(links)
  const nameOf = (node: Node) => stripInlineEmphasis((node.option ?? node.item)?.label ?? '')
  const open = (node: Node) => node.item !== undefined && node.item.given !== true && !lockedOf(node.item.itemId)

  const pick = (node: Node) => {
    if (active === null || Math.abs(active.column - node.column) !== 1) {
      setActive(active?.key === node.key ? null : node)
      return
    }
    const [from, to] = active.column < node.column ? [active, node] : [node, active]
    if (from.item && to.option && open(from)) {
      const same = answerOf(from.item) === to.option.optionId
      onMatch(from.item.itemId, same ? null : to.option.optionId)
      setTold(host.t(same ? 'ebook.match.unpairedAnnouncement' : 'ebook.match.pairedAnnouncement', { left: nameOf(from), right: nameOf(to) }))
    }
    setActive(null)
  }

  const tall = Math.max(...columns.map((column) => column.length))
  const even = columns.every((column) => column.length === tall)
  return (
    <div ref={board} data-columns={columns.length} data-even={even ? '' : undefined} data-flipped={flipped ? '' : undefined} className="b4-match" data-widths={widthsOf(block.appearance) ? '' : undefined} style={{ '--b4-rows': tall, ...widthsOf(block.appearance) } as React.CSSProperties}>
      <svg aria-hidden="true" className="b4-match-lines">
        {lines.map((line) => <line key={line.key} data-line={line.kind} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />)}
      </svg>
      {shown.map((column, at) => (
        <ul key={at} data-column={at + 1} className="b4-match-column">
          {column.map((node, idx) => {
            const first = node.column === 0 ? node.item : undefined
            const counted = column.slice(0, idx + 1).filter((other) => other.column === 0 && other.item && other.item.given !== true).length
            const number = flipped ? (node.option ? `(${String(idx + 1)})` : undefined) : first ? (first.sourceLabel ?? (first.given === true ? '' : `(${String(counted)})`)) : undefined
            const status = node.item && node.item.given !== true ? statusOf(node.item.itemId) : undefined
            const chosen = node.item ? answerOf(node.item) : null
            const partner = chosen === null ? undefined : nodes.find((other) => other.key === chosen)
            const starts = at < columns.length - 1
            const idle = first?.given === true || (first !== undefined && lockedOf(first.itemId))
            return (
              <li key={node.key} data-given={first?.given === true ? '' : undefined}>
                {at > 0 ? <span ref={dot(flipped ? `${node.key}>` : `>${node.key}`)} aria-hidden="true" className="b4-match-dot" /> : null}
                <button type="button" disabled={idle} aria-pressed={active?.key === node.key} data-grade-status={status} onClick={() => pick(node)} className="b4-match-entry">
                  <Label node={node} number={number} />
                  {partner ? <span className="sr-only">: {nameOf(partner)}</span> : null}
                  {status === 'correct' || status === 'incorrect' ? <span className="sr-only">, {host.t(`ebook.grade.${status}`)}</span> : null}
                </button>
                {starts ? <span ref={dot(flipped ? `>${node.key}` : `${node.key}>`)} aria-hidden="true" className="b4-match-dot" /> : null}
              </li>
            )
          })}
        </ul>
      ))}
      <div role="status" aria-live="polite" className="sr-only">{told}</div>
    </div>
  )
}
