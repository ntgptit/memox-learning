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
const GRAMMAR_FORM_RE = /((?:★)?[–~](?:\([^)\s]{1,5}\))?[가-힣ㄱ-ㅎㅏ-ㅣ/]{1,10}(?:\([^)\s]{1,4}\))?)/g

function renderStarPrefixed(text: string, keyPrefix: string): ReactNode {
  if (!text.includes('★')) return text
  const pieces = text.split(/(★)/g)
  return pieces.map((piece, i) =>
    piece === '★' ? (
      <sup key={`${keyPrefix}-st-${String(i)}`} className="eb-star-mark">
        ★
      </sup>
    ) : (
      piece
    ),
  )
}

function renderGrammarSafeText(text: string, keyPrefix: string): ReactNode {
  if (!text.includes('–') && !text.includes('~')) return renderStarPrefixed(text, keyPrefix)
  const parts = text.split(GRAMMAR_FORM_RE)
  if (parts.length <= 1) return renderStarPrefixed(text, keyPrefix)
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <span key={`${keyPrefix}-gf-${String(idx)}`} data-grammar-form="true" className="whitespace-nowrap">
        {renderStarPrefixed(part, `${keyPrefix}-gf-${String(idx)}`)}
      </span>
    ) : (
      renderStarPrefixed(part, `${keyPrefix}-tx-${String(idx)}`)
    ),
  )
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
        if (before.length > 0) out.push(before)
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
          if (rest.length > 0) out.push(rest)
          idx += 3
        } else {
          idx += 2
        }
        continue
      }
      out.push(renderGrammarSafeText(node.text, key))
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
              {renderBlankNode(node, key, true)}
              {closeText}
            </span>,
          )
          const rest = afterNode.text.slice(closeText.length)
          if (rest.length > 0) out.push(rest)
          idx += 2
          continue
        }
        out.push(renderBlankNode(node, key, true))
        break
      }
    }
    idx += 1
  }
  return out
}

export function renderInlineEmphasis(text: string | undefined): ReactNode {
  if (text === undefined) return null
  if (!hasFastInlineSyntax(text)) return renderGrammarSafeText(text, 't')
  return renderNodes(parseInlineNodes(text), 'n')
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
      {renderNodes(nodes.slice(0, targetIdx), 'n')}
      {label}
      {renderNodes(nodes.slice(targetIdx), 'm')}
    </>
  )
}
