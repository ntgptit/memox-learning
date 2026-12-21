export type InlineEvidenceTone = 'default' | 'a' | 'b' | 'c'

export type InlineNode =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; children: InlineNode[] }
  | { kind: 'underline'; children: InlineNode[] }
  | { kind: 'evidence'; tone: InlineEvidenceTone; children: InlineNode[] }
  | { kind: 'badge'; tone: 'a' | 'b' | 'c'; letter: 'A' | 'B' | 'C' }
  | { kind: 'anchor'; anchorId: string; children: InlineNode[] }
  | { kind: 'blank'; label?: string }

const MAX_INLINE_DEPTH = 16
const FAST_SCAN_RE = /__|(\*\*)|==|\[\[|\{\{blank(?::|\}\})|@[ABC]|[🅐🅑🅒]/u
const ANCHOR_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/
const BLANK_LABEL_RE = /^[^{}\r\n]{1,12}$/
const PREV_WORD_OR_EMAIL_RE = /[\p{L}\p{N}._%+-]/u
const ALNUM_CHAR_RE = /[A-Za-z0-9]/
const ASCII_LETTER_RE = /[A-Za-z]/

const UNICODE_BADGE_MAP: Readonly<Record<string, { tone: 'a' | 'b' | 'c'; letter: 'A' | 'B' | 'C' }>> = {
  '🅐': { tone: 'a', letter: 'A' },
  '🅑': { tone: 'b', letter: 'B' },
  '🅒': { tone: 'c', letter: 'C' },
}

interface ScanTables {
  anchorCloseByOpen: Map<number, number>
  pairPositions: Record<'**' | '__' | '==', number[]>
}

function buildScanTables(text: string): ScanTables {
  const anchorCloseByOpen = new Map<number, number>()
  const openStack: number[] = []
  const pairPositions: Record<'**' | '__' | '==', number[]> = {
    '**': [],
    __: [],
    '==': [],
  }

  let idx = 0
  while (idx < text.length - 1) {
    const ch = text[idx]!
    const next = text[idx + 1]
    if (ch === '[' && next === '[') {
      openStack.push(idx)
      idx += 2
      continue
    }
    if (ch === ']' && next === ']') {
      const openIdx = openStack.pop()
      if (openIdx !== undefined) {
        anchorCloseByOpen.set(openIdx, idx)
      }
      idx += 2
      continue
    }
    if ((ch === '*' && next === '*') || (ch === '_' && next === '_') || (ch === '=' && next === '=')) {
      const prev = idx > 0 ? text[idx - 1] : undefined
      const after = text[idx + 2]
      if (prev !== ch && after !== ch) {
        const delim = (ch + ch) as '**' | '__' | '=='
        pairPositions[delim].push(idx)
        idx += 2
        continue
      }
    }
    idx += 1
  }

  return { anchorCloseByOpen, pairPositions }
}

function findNextPairPosition(positions: readonly number[], minIndex: number, maxIndex: number): number {
  let lo = 0
  let hi = positions.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (positions[mid]! < minIndex) lo = mid + 1
    else hi = mid
  }
  const found = positions[lo]
  return found !== undefined && found < maxIndex ? found : -1
}

function parseSlice(text: string, start: number, end: number, depth: number, tables: ScanTables): InlineNode[] {
  if (start >= end) return []
  if (depth >= MAX_INLINE_DEPTH) {
    return [{ kind: 'text', text: text.slice(start, end) }]
  }

  const nodes: InlineNode[] = []
  let buffer = ''
  let idx = start

  const flush = () => {
    if (buffer.length > 0) {
      nodes.push({ kind: 'text', text: buffer })
      buffer = ''
    }
  }

  while (idx < end) {
    const ch = text[idx]!
    const next = idx + 1 < end ? text[idx + 1] : undefined

    if ((ch === '*' && next === '*') || (ch === '_' && next === '_') || (ch === '=' && next === '=')) {
      const prev = idx > 0 ? text[idx - 1] : undefined
      const after = idx + 2 < end ? text[idx + 2] : undefined
      if (prev !== ch && after !== ch) {
        const delim = (ch + ch) as '**' | '__' | '=='
        const closeIdx = findNextPairPosition(tables.pairPositions[delim], idx + 2, end - 1)
        if (closeIdx > idx + 2) {
          flush()
          if (delim === '**') {
            nodes.push({ kind: 'bold', children: parseSlice(text, idx + 2, closeIdx, depth + 1, tables) })
          } else if (delim === '__') {
            nodes.push({ kind: 'underline', children: parseSlice(text, idx + 2, closeIdx, depth + 1, tables) })
          } else {
            const first = text[idx + 2]
            const colon = idx + 3 < closeIdx ? text[idx + 3] : undefined
            const hasTonePrefix =
              closeIdx - (idx + 2) > 2 && colon === ':' && (first === 'a' || first === 'b' || first === 'c')
            const tone: InlineEvidenceTone = hasTonePrefix ? (first as 'a' | 'b' | 'c') : 'default'
            const contentStart = hasTonePrefix ? idx + 4 : idx + 2
            nodes.push({ kind: 'evidence', tone, children: parseSlice(text, contentStart, closeIdx, depth + 1, tables) })
          }
          idx = closeIdx + 2
          continue
        }
      }
    }

    if (ch === '[' && next === '[') {
      const closeIdx = tables.anchorCloseByOpen.get(idx)
      if (closeIdx !== undefined && closeIdx < end) {
        const maxPipe = Math.min(closeIdx, idx + 123)
        let pipeIdx = -1
        for (let p = idx + 2; p < maxPipe; p += 1) {
          if (text[p] === '|') {
            pipeIdx = p
            break
          }
        }
        if (pipeIdx > idx + 2) {
          const candidateId = text.slice(idx + 2, pipeIdx)
          const contentStart = pipeIdx + 1
          if (ANCHOR_ID_RE.test(candidateId) && closeIdx > contentStart) {
            const children = parseSlice(text, contentStart, closeIdx, depth + 1, tables)
            const hasVisibleContent =
              stripNodes(children).text.trim().length > 0 || children.some((child) => child.kind === 'blank')
            if (hasVisibleContent) {
              flush()
              nodes.push({ kind: 'anchor', anchorId: candidateId, children })
              idx = closeIdx + 2
              continue
            }
          }
        }
      }
    }

    if (ch === '{' && next === '{' && text.startsWith('{{blank', idx)) {
      const maxClose = Math.min(end - 1, idx + 23)
      let closeIdx = -1
      for (let c = idx + 7; c < maxClose; c += 1) {
        if (text[c] === '}' && text[c + 1] === '}') {
          closeIdx = c
          break
        }
      }
      if (closeIdx !== -1 && closeIdx + 2 <= end) {
        if (closeIdx === idx + 7) {
          flush()
          nodes.push({ kind: 'blank' })
          idx = closeIdx + 2
          continue
        }
        if (text[idx + 7] === ':') {
          const label = text.slice(idx + 8, closeIdx).trim()
          if (BLANK_LABEL_RE.test(label)) {
            flush()
            nodes.push({ kind: 'blank', label })
            idx = closeIdx + 2
            continue
          }
        }
      }
    }

    if (ch === '@' && (next === 'A' || next === 'B' || next === 'C')) {
      const prev = idx > 0 ? text[idx - 1] : undefined
      const after = idx + 2 < end ? text[idx + 2] : undefined
      const afterTwo = idx + 3 < end ? text[idx + 3] : undefined
      const prevBlocked = prev !== undefined && PREV_WORD_OR_EMAIL_RE.test(prev)
      const afterBlocked =
        after !== undefined && (ALNUM_CHAR_RE.test(after) || (after === '.' && afterTwo !== undefined && ASCII_LETTER_RE.test(afterTwo)))
      if (!prevBlocked && !afterBlocked) {
        flush()
        const tone = next.toLowerCase() as 'a' | 'b' | 'c'
        nodes.push({ kind: 'badge', tone, letter: next })
        idx += 2
        continue
      }
    }

    const codePoint = text.codePointAt(idx)
    if (codePoint !== undefined && codePoint > 0xffff) {
      const pair = String.fromCodePoint(codePoint)
      const unicodeBadge = UNICODE_BADGE_MAP[pair]
      if (unicodeBadge !== undefined) {
        flush()
        nodes.push({ kind: 'badge', tone: unicodeBadge.tone, letter: unicodeBadge.letter })
        idx += 2
        continue
      }
      buffer += pair
      idx += 2
      continue
    }

    buffer += ch
    idx += 1
  }

  flush()
  return nodes
}

export function parseInlineNodes(text: string): InlineNode[] {
  if (!FAST_SCAN_RE.test(text)) {
    return text.length > 0 ? [{ kind: 'text', text }] : []
  }
  const tables = buildScanTables(text)
  return parseSlice(text, 0, text.length, 0, tables)
}

function stripNodes(nodes: readonly InlineNode[]): { text: string; removedBadge: boolean } {
  let out = ''
  let removedBadge = false
  let justRemovedBadge = false

  for (const node of nodes) {
    if (node.kind === 'badge') {
      removedBadge = true
      justRemovedBadge = true
      continue
    }
    if (node.kind === 'blank') {
      out += node.label ? ` ${node.label} ` : '   '
      justRemovedBadge = false
      continue
    }
    if (node.kind === 'text') {
      let chunk = node.text
      if (justRemovedBadge && chunk.startsWith(' ')) {
        if (out.length === 0 || out.endsWith(' ')) {
          chunk = chunk.replace(/^ +/, '')
        }
      }
      out += chunk
      justRemovedBadge = false
      continue
    }
    const inner = stripNodes(node.children)
    if (inner.removedBadge) removedBadge = true
    let chunk = inner.text
    if (justRemovedBadge && chunk.startsWith(' ') && (out.length === 0 || out.endsWith(' '))) {
      chunk = chunk.replace(/^ +/, '')
    }
    out += chunk
    justRemovedBadge = false
  }
  return { text: out, removedBadge }
}

export function stripInlineEmphasis(text: string): string
export function stripInlineEmphasis(text: string | undefined): string | undefined
export function stripInlineEmphasis(text: string | undefined): string | undefined {
  if (text === undefined || !FAST_SCAN_RE.test(text)) return text
  return stripNodes(parseInlineNodes(text)).text
}

function collectAnchorsFromNodes(nodes: readonly InlineNode[], out: string[]): void {
  for (const node of nodes) {
    if (node.kind === 'anchor') {
      out.push(node.anchorId)
      collectAnchorsFromNodes(node.children, out)
    } else if ('children' in node) {
      collectAnchorsFromNodes(node.children, out)
    }
  }
}

export function extractInlineAnchorIds(text: string | undefined): string[] {
  if (text === undefined || !text.includes('[[')) return []
  const ids: string[] = []
  collectAnchorsFromNodes(parseInlineNodes(text), ids)
  return ids
}

function nodesHaveEvidenceMarkup(nodes: readonly InlineNode[]): boolean {
  for (const node of nodes) {
    if (node.kind === 'evidence' || node.kind === 'badge') return true
    if ('children' in node && nodesHaveEvidenceMarkup(node.children)) return true
  }
  return false
}

export function textHasEvidenceMarkup(text: string | undefined): boolean {
  if (text === undefined || !FAST_SCAN_RE.test(text)) return false
  return nodesHaveEvidenceMarkup(parseInlineNodes(text))
}

export function hasFastInlineSyntax(text: string): boolean {
  return FAST_SCAN_RE.test(text)
}
