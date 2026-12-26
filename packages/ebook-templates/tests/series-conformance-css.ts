export const GROUPING_AT_RULES = new Set(['@media', '@supports', '@container', '@layer'])

interface CssDeclaration {
  readonly prop: string
  readonly value: string
}

interface CssBlock {
  readonly selector: string
  readonly declarations: readonly CssDeclaration[]
}

interface ParsedCss {
  readonly blocks: readonly CssBlock[]
  readonly atRules: readonly string[]
}

export function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

function matchingBrace(text: string, open: number): number {
  let depth = 1
  let quote = ''
  for (let i = open + 1; i < text.length; i += 1) {
    const ch = text[i]!
    if (quote !== '') {
      if (ch === quote) quote = ''
      continue
    }
    if (ch === '"' || ch === "'") quote = ch
    else if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return text.length
}

function nestedSelector(parent: string, header: string): string {
  if (parent === '') return header
  return header.includes('&') ? header.replaceAll('&', parent) : `${parent} ${header}`
}

/** Declarations (custom properties included) of every rule, with nested rules and grouping at-rules opened. */
export function parseCss(css: string): ParsedCss {
  const blocks: CssBlock[] = []
  const atRules: string[] = []

  const walk = (text: string, selector: string) => {
    const declarations: CssDeclaration[] = []
    let chunk = ''
    let quote = ''
    let parens = 0
    const endDeclaration = () => {
      const colon = chunk.indexOf(':')
      if (colon > 0) declarations.push({ prop: chunk.slice(0, colon).trim(), value: chunk.slice(colon + 1).trim() })
      chunk = ''
    }
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i]!
      if (quote !== '') {
        chunk += ch
        if (ch === quote) quote = ''
        continue
      }
      if (ch === '"' || ch === "'") quote = ch
      else if (ch === '(') parens += 1
      else if (ch === ')') parens -= 1
      if (parens > 0 || (ch !== ';' && ch !== '{')) {
        chunk += ch
        continue
      }
      const header = chunk.trim()
      if (ch === ';') {
        if (header.startsWith('@')) atRules.push(header.split(/\s/)[0]!)
        else endDeclaration()
        chunk = ''
        continue
      }
      const close = matchingBrace(text, i)
      const body = text.slice(i + 1, close)
      chunk = ''
      i = close
      if (!header.startsWith('@')) {
        walk(body, nestedSelector(selector, header))
        continue
      }
      const name = header.split(/[\s(]/)[0]!
      atRules.push(name)
      if (GROUPING_AT_RULES.has(name)) walk(body, selector)
    }
    endDeclaration()
    if (selector !== '') blocks.push({ selector, declarations })
  }

  walk(stripCssComments(css), '')
  return { blocks, atRules }
}
