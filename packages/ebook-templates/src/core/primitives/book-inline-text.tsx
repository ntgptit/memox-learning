import type { ReactNode } from 'react'

import {
  hasFastInlineSyntax,
  parseInlineNodes,
  stripInlineEmphasis,
  type InlineNode,
} from '../schema/inline-text.ts'

export { stripInlineEmphasis }

const OPEN_PAREN_END = /([(\uFF08])$/
const CLOSE_PAREN_START = /^([)\uFF09][.,\u3002\uFF0C]?)/

const ENDING_START = /(?<![^\s/(\u00B7])([-\u2013][\uAC00-\uD7A3\u3131-\u3163(][^\s/,]{0,7})/gu

function keepEndingsWhole(text: string, key: string): ReactNode[] {
  return text
    .split(ENDING_START)
    .map((part, idx) =>
      idx % 2 === 1 ? (
        <span key={`${key}-ending-${String(idx)}`} className="whitespace-nowrap">
          {part}
        </span>
      ) : (
        part
      ),
    )
    .filter((part) => part !== '')
}

function renderBlankNode(node: Extract<InlineNode, { kind: 'blank' }>, key: string): ReactNode {
  return (
    <span key={key} data-inline-blank={node.label ?? ''} className="eb-inline-blank">
      {node.label ?? '\u00A0'}
    </span>
  )
}

function renderNodes(nodes: readonly InlineNode[], prefix: string): ReactNode[] {
  const out: ReactNode[] = []
  let idx = 0
  while (idx < nodes.length) {
    const node = nodes[idx]!
    const key = `${prefix}-${String(idx)}`

    if (node.kind === 'text') {
      const next = nodes[idx + 1]
      const openMatch = next?.kind === 'blank' ? OPEN_PAREN_END.exec(node.text) : null
      if (openMatch && next?.kind === 'blank') {
        const before = node.text.slice(0, node.text.length - openMatch[1]!.length)
        if (before.length > 0) out.push(...keepEndingsWhole(before, key))
        const afterNode = nodes[idx + 2]
        const closeMatch = afterNode?.kind === 'text' ? CLOSE_PAREN_START.exec(afterNode.text) : null
        const closeText = closeMatch?.[1] ?? ''
        out.push(
          <span key={`${key}-blank-wrap`} data-inline-blank-wrap="" className="inline-flex items-baseline whitespace-nowrap">
            {openMatch[1]}
            {renderBlankNode(next, `${prefix}-${String(idx + 1)}`)}
            {closeText}
          </span>,
        )
        if (closeMatch && afterNode?.kind === 'text') {
          const rest = afterNode.text.slice(closeText.length)
          if (rest.length > 0) out.push(...keepEndingsWhole(rest, `${key}-rest`))
          idx += 3
        } else {
          idx += 2
        }
        continue
      }
      out.push(...keepEndingsWhole(node.text, key))
      idx += 1
      continue
    }

    switch (node.kind) {
      case 'bold':
        out.push(
          <strong key={key} className="eb-text-bold font-bold">
            {renderNodes(node.children, key)}
          </strong>,
        )
        break
      case 'underline':
        out.push(
          <u key={key} className="eb-text-underline">
            {renderNodes(node.children, key)}
          </u>,
        )
        break
      case 'evidence':
        out.push(
          <mark key={key} data-evidence={node.tone} className="eb-ev-mark">
            {renderNodes(node.children, key)}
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
            {renderNodes(node.children, key)}
          </span>,
        )
        break
      case 'blank': {
        const afterNode = nodes[idx + 1]
        const closeMatch = afterNode?.kind === 'text' ? CLOSE_PAREN_START.exec(afterNode.text) : null
        if (closeMatch && afterNode?.kind === 'text') {
          const closeText = closeMatch[1] ?? ''
          out.push(
            <span key={`${key}-blank-wrap`} data-inline-blank-wrap="" className="inline-flex items-baseline whitespace-nowrap">
              {renderBlankNode(node, key)}
              {closeText}
            </span>,
          )
          const rest = afterNode.text.slice(closeText.length)
          if (rest.length > 0) out.push(...keepEndingsWhole(rest, `${key}-rest`))
          idx += 2
          continue
        }
        out.push(renderBlankNode(node, key))
        break
      }
    }
    idx += 1
  }
  return out
}

export function renderInlineEmphasis(text: string | undefined): ReactNode {
  if (text === undefined) return null
  if (!hasFastInlineSyntax(text)) {
    const parts = keepEndingsWhole(text, 'n')
    return parts.some((part) => typeof part !== 'string') ? parts : text
  }
  return renderNodes(parseInlineNodes(text), 'n')
}
