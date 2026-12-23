import type { ReactNode } from 'react'

import {
  hasFastInlineSyntax,
  parseInlineNodes,
  stripInlineEmphasis,
  type InlineNode,
} from '../schema/inline-text.ts'
import { BlankPunctuationSwitch, InlineTextRun } from './inline-text-run.tsx'

export { stripInlineEmphasis }

const OPEN_PAREN_END = /([(\uFF08])$/
const CLOSE_PAREN_START = /^([)\uFF09][.,\u3002\uFF0C]?)/
/** Signs that belong to the blank they touch: quotes that open before it, and the punctuation right after it. */
const OPENING_AT_END = /[\u2018\u201C\u300C\u300E\u3008\u300A]+$/
const CLOSING_AT_START = /^[.,?!:;)\]'"\u2019\u201D\u2026\u3001\u3002\uFF0C\uFF1F\uFF01\uFF09\u300D\u300F\u3009\u300B]+/
/** Signs a kit may want to set apart from the words around them: a star, or the dash of a grammar form. */
const TEXT_RUN_SIGN = /★|[–~](?=[가-힣ㄱ-ㅎㅏ-ㅣ/(])|(?<![^\s/(·])-(?=[가-힣ㄱ-ㅎㅏ-ㅣ(])/

function renderTextRun(text: string, key: string): ReactNode {
  return TEXT_RUN_SIGN.test(text) ? <InlineTextRun key={key} text={text} /> : text
}

function renderBlankNode(node: Extract<InlineNode, { kind: 'blank' }>, key: string, bare = false): ReactNode {
  return (
    <span
      key={key}
      data-inline-blank={node.label ?? ''}
      data-inline-blank-bare={bare ? 'true' : undefined}
      className="eb-inline-blank"
    >
      {node.label ?? '\u00A0'}
    </span>
  )
}

/** An unstyled span around a blank and the signs that touch it, so a kit can keep them on one line. */
function boundBlank(key: string, opening: string, blank: ReactNode, closing: string): ReactNode {
  if (opening === '' && closing === '') return blank
  return (
    <span key={`${key}-bound`} data-inline-blank-bound="">
      {opening}
      {blank}
      {closing}
    </span>
  )
}

/** `bound`: the kit binds the signs around a blank; the text after one blank is then read again, as it may open the next. */
function renderNodes(source: readonly InlineNode[], prefix: string, bound: boolean): ReactNode[] {
  const signs = (pattern: RegExp, text: string) => (bound ? (pattern.exec(text)?.[0] ?? '') : '')
  const nodes = [...source]
  const out: ReactNode[] = []
  let idx = 0
  let opening = ''
  while (idx < nodes.length) {
    const node = nodes[idx]!
    const key = `${prefix}-${String(idx)}`

    if (node.kind === 'text') {
      const next = nodes[idx + 1]
      const openMatch = next?.kind === 'blank' ? OPEN_PAREN_END.exec(node.text) : null
      if (openMatch && next?.kind === 'blank') {
        const head = node.text.slice(0, node.text.length - openMatch[1]!.length)
        const headQuote = signs(OPENING_AT_END, head)
        const before = head.slice(0, head.length - headQuote.length)
        if (before.length > 0) out.push(renderTextRun(before, key))
        const afterNode = nodes[idx + 2]
        const closeMatch = afterNode?.kind === 'text' ? CLOSE_PAREN_START.exec(afterNode.text) : null
        const closeText = closeMatch?.[1] ?? ''
        const afterClose = closeMatch && afterNode?.kind === 'text' ? afterNode.text.slice(closeText.length) : ''
        const tail = signs(CLOSING_AT_START, afterClose)
        const wrapped = (
          <span key={`${key}-blank-wrap`} data-inline-blank-wrap="" className="inline-flex items-baseline whitespace-nowrap">
            {openMatch[1]}
            {renderBlankNode(next, `${prefix}-${String(idx + 1)}`)}
            {closeText}
          </span>
        )
        out.push(boundBlank(key, headQuote, wrapped, tail))
        if (closeMatch && afterNode?.kind === 'text') {
          const rest = afterClose.slice(tail.length)
          if (bound) {
            nodes[idx + 2] = { kind: 'text', text: rest }
            idx += 2
            continue
          }
          if (rest.length > 0) out.push(renderTextRun(rest, `${key}-rest`))
          idx += 3
        } else {
          idx += 2
        }
        continue
      }
      opening = next?.kind === 'blank' ? signs(OPENING_AT_END, node.text) : ''
      const text = node.text.slice(0, node.text.length - opening.length)
      if (text.length > 0) out.push(renderTextRun(text, key))
      idx += 1
      continue
    }

    switch (node.kind) {
      case 'bold':
        out.push(
          <strong key={key} className="eb-text-bold font-bold">
            {renderNodes(node.children, key, bound)}
          </strong>,
        )
        break
      case 'underline':
        out.push(
          <u key={key} className="eb-text-underline">
            {renderNodes(node.children, key, bound)}
          </u>,
        )
        break
      case 'evidence':
        out.push(
          <mark key={key} data-evidence={node.tone} className="eb-ev-mark">
            {renderNodes(node.children, key, bound)}
          </mark>,
        )
        break
      case 'badge':
        out.push(
          <span key={key} data-evidence-badge={node.tone} aria-hidden="true" className="eb-ev-badge">
            {node.letter}
          </span>,
        )
        break
      case 'anchor':
        out.push(
          <span key={key} data-evidence-anchor={`inline:${node.anchorId}`}>
            {renderNodes(node.children, key, bound)}
          </span>,
        )
        break
      case 'blank': {
        const afterNode = nodes[idx + 1]
        const closeMatch = afterNode?.kind === 'text' ? CLOSE_PAREN_START.exec(afterNode.text) : null
        const quote = opening
        opening = ''
        if (closeMatch && afterNode?.kind === 'text') {
          const closeText = closeMatch[1] ?? ''
          const afterClose = afterNode.text.slice(closeText.length)
          const tail = signs(CLOSING_AT_START, afterClose)
          const wrapped = (
            <span key={`${key}-blank-wrap`} data-inline-blank-wrap="" className="inline-flex items-baseline whitespace-nowrap">
              {renderBlankNode(node, key, true)}
              {closeText}
            </span>
          )
          out.push(boundBlank(key, quote, wrapped, tail))
          const rest = afterClose.slice(tail.length)
          if (bound) {
            nodes[idx + 1] = { kind: 'text', text: rest }
            idx += 1
            continue
          }
          if (rest.length > 0) out.push(renderTextRun(rest, `${key}-rest`))
          idx += 2
          continue
        }
        const tail = afterNode?.kind === 'text' ? signs(CLOSING_AT_START, afterNode.text) : ''
        if (tail !== '' && afterNode?.kind === 'text') nodes[idx + 1] = { kind: 'text', text: afterNode.text.slice(tail.length) }
        out.push(boundBlank(key, quote, renderBlankNode(node, key, true), tail))
        break
      }
    }
    idx += 1
  }
  return out
}

function containsBlank(node: InlineNode): boolean {
  return node.kind === 'blank' || ('children' in node && node.children.some(containsBlank))
}

function renderTree(nodes: readonly InlineNode[], prefix: string): ReactNode {
  if (!nodes.some(containsBlank)) return renderNodes(nodes, prefix, false)
  return <BlankPunctuationSwitch key={prefix} free={() => renderNodes(nodes, prefix, false)} bound={() => renderNodes(nodes, prefix, true)} />
}

export function renderInlineEmphasis(text: string | undefined): ReactNode {
  if (text === undefined) return null
  if (!hasFastInlineSyntax(text)) return renderTextRun(text, 't')
  return renderTree(parseInlineNodes(text), 'n')
}

function containsUnderline(node: InlineNode): boolean {
  return node.kind === 'underline' || ('children' in node && node.children.some(containsUnderline))
}

export function hasInlineUnderline(text: string): boolean {
  return hasFastInlineSyntax(text) && parseInlineNodes(text).some(containsUnderline)
}

export function renderInlineEmphasisWithTargetLabel(text: string, label: ReactNode): ReactNode {
  const nodes = parseInlineNodes(text)
  const targetIdx = nodes.findLastIndex(containsUnderline)
  if (targetIdx < 0) return renderInlineEmphasis(text)
  return (
    <>
      {renderTree(nodes.slice(0, targetIdx), 'n')}
      {label}
      {renderTree(nodes.slice(targetIdx), 'm')}
    </>
  )
}
