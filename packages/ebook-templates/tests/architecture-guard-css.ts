interface CssDecl {
  readonly prop: string
  readonly important: boolean
}

interface CssRule {
  readonly selector: string
  readonly props: readonly CssDecl[]
}

type Specificity = readonly [number, number, number]

/** Appended to the book root of every `.dark` selector: a reader on light paper inside a dark app must keep the light palette. Adds no specificity. */
export const LIGHT_PAPER_EXCLUSION = ':not(:where(.scheme-paper *, .scheme-sepia *))'

export function splitTopLevelSelectors(input: string): string[] {
  const out: string[] = []
  let cur = ''
  let depth = 0
  for (const ch of input) {
    if (ch === '(' || ch === '[') depth += 1
    else if (ch === ')' || ch === ']') depth -= 1
    if (ch === ',' && depth === 0) {
      if (cur.trim().length > 0) out.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  if (cur.trim().length > 0) out.push(cur.trim())
  return out
}

function compareSpec(a: Specificity, b: Specificity): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}

export function computeSelectorSpecificity(selector: string): Specificity {
  let a = 0
  let b = 0
  let c = 0
  let s = selector.replace(/:where\([^)]*\)/g, '')
  let prev = ''
  while (s !== prev) {
    prev = s
    s = s.replace(/:(?:is|not|has)\(([^()]*)\)/g, (_, inner: string) => {
      let best: Specificity = [0, 0, 0]
      for (const part of splitTopLevelSelectors(inner)) {
        const sp = computeSelectorSpecificity(part)
        if (compareSpec(sp, best) > 0) best = sp
      }
      a += best[0]
      b += best[1]
      c += best[2]
      return ''
    })
  }
  s = s.replace(/::[a-z-]+/gi, () => {
    c += 1
    return ''
  })
  s = s.replace(/#[a-z0-9_-]+/gi, () => {
    a += 1
    return ''
  })
  s = s.replace(/\[[^\]]+\]/g, () => {
    b += 1
    return ''
  })
  s = s.replace(/\.[a-z0-9_-]+/gi, () => {
    b += 1
    return ''
  })
  s = s.replace(/:[a-z-]+(?:\([^)]*\))?/gi, () => {
    b += 1
    return ''
  })
  s = s.replace(/[>+~*]/g, ' ')
  for (const tok of s.split(/\s+/)) {
    if (/^[a-z][a-z0-9-]*$/i.test(tok)) c += 1
  }
  return [a, b, c]
}

export function parseCssRules(css: string): CssRule[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules: CssRule[] = []

  const walk = (block: string) => {
    let pos = 0
    while (pos < block.length) {
      while (pos < block.length && /\s/.test(block[pos]!)) pos += 1
      if (pos >= block.length) break
      if (block[pos] === '@') {
        const semi = block.indexOf(';', pos)
        const brace = block.indexOf('{', pos)
        if (semi !== -1 && (brace === -1 || semi < brace)) {
          pos = semi + 1
          continue
        }
        if (brace === -1) break
        let depth = 1
        let j = brace + 1
        while (j < block.length && depth > 0) {
          if (block[j] === '{') depth += 1
          else if (block[j] === '}') depth -= 1
          j += 1
        }
        const header = block.slice(pos, brace).trim()
        if (!/^@keyframes\b/i.test(header)) {
          walk(block.slice(brace + 1, j - 1))
        }
        pos = j
        continue
      }
      const brace = block.indexOf('{', pos)
      if (brace === -1) break
      const selText = block.slice(pos, brace).trim()
      let depth = 1
      let j = brace + 1
      while (j < block.length && depth > 0) {
        if (block[j] === '{') depth += 1
        else if (block[j] === '}') depth -= 1
        j += 1
      }
      const body = block.slice(brace + 1, j - 1)
      const props: CssDecl[] = []
      for (const decl of body.split(';')) {
        const colon = decl.indexOf(':')
        if (colon === -1) continue
        const prop = decl.slice(0, colon).trim().toLowerCase()
        const val = decl.slice(colon + 1).trim()
        if (prop.length > 0 && !prop.startsWith('--')) {
          props.push({ prop, important: /!important\s*$/i.test(val) })
        }
      }
      if (props.length > 0) {
        for (const selector of splitTopLevelSelectors(selText)) {
          rules.push({ selector, props })
        }
      }
      pos = j
    }
  }

  walk(clean)
  return rules
}

function stripNotArgs(compound: string): string {
  return compound.replace(/:not\([^)]*\)/g, '')
}

function lastCompound(selector: string): string {
  const withoutPseudoEl = selector.replace(/::[a-z-]+$/i, '').trim()
  const parts = withoutPseudoEl.split(/[\s>+~]+/)
  return parts[parts.length - 1] ?? ''
}

function subjectTokens(compound: string): string[] {
  const positive = stripNotArgs(compound)
  const classes = [...positive.matchAll(/\.([a-z0-9_-]+)/gi)].map((m) => `.${m[1]}`)
  const attrs = [...positive.matchAll(/\[(data-[a-z0-9_-]+)/gi)].map((m) => `[${m[1]}]`)
  return [...classes, ...attrs]
}

function propFamily(prop: string): string {
  if (prop.startsWith('border-bottom')) return 'border-bottom'
  if (prop.startsWith('border-top')) return 'border-top'
  if (prop.startsWith('border-left')) return 'border-left'
  if (prop.startsWith('border-right')) return 'border-right'
  if (prop === 'border' || prop === 'border-color' || prop === 'border-width' || prop === 'border-style') return 'border'
  if (prop === 'background' || prop === 'background-color') return 'background'
  if (prop.startsWith('text-decoration')) return 'text-decoration'
  if (prop.startsWith('padding')) return 'padding'
  if (prop.startsWith('margin')) return 'margin'
  return prop
}

function propsOverlap(a: string, b: string): boolean {
  if (a === b) return true
  const fa = propFamily(a)
  const fb = propFamily(b)
  if (fa === fb) return true
  if ((fa === 'border' && fb.startsWith('border-')) || (fb === 'border' && fa.startsWith('border-'))) return true
  return false
}

function isMutuallyExclusiveSubject(bookCompound: string, coreCompound: string): boolean {
  const bookNots = [...bookCompound.matchAll(/:not\(([^)]+)\)/g)].map((m) => m[1]!.trim())
  for (const neg of bookNots) {
    if (coreCompound.includes(neg)) return true
    if (neg.startsWith('[') && neg.endsWith(']') && !neg.includes('=')) {
      const attrName = neg.slice(1, -1)
      if (coreCompound.includes(`[${attrName}=`)) return true
    }
  }
  const attrValues = (c: string) => {
    const map = new Map<string, string>()
    for (const m of stripNotArgs(c).matchAll(/\[(data-[a-z0-9_-]+)=["']([^"']+)["']\]/g)) {
      map.set(m[1]!, m[2]!)
    }
    return map
  }
  const bAttrs = attrValues(bookCompound)
  const cAttrs = attrValues(coreCompound)
  for (const [k, bv] of bAttrs) {
    const cv = cAttrs.get(k)
    if (cv !== undefined && cv !== bv) return true
  }
  return false
}

function isBookRootOnlySelector(selector: string): boolean {
  const trimmed = selector.trim()
  return /^(?:\.dark\s+)?(?:\[data-ebook-root\])?\[data-book[^\]]+\]$/.test(trimmed)
}

/** `lightSchemes`: the classes the app's own `dark:` variant leaves out (apps/web/src/index.css). */
export function checkDarkSelectorsSpareLightPaper(relPath: string, css: string, lightSchemes: readonly string[]): string[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const violations: string[] = []
  for (const match of clean.matchAll(/([^{};]+)\{/g)) {
    for (const selector of splitTopLevelSelectors(match[1]!.trim())) {
      if (/^@media\b.*prefers-color-scheme/.test(selector)) violations.push(`${relPath}: "${selector}" follows the device, not the app theme`)
      if (!/\.dark(?![\w-])/.test(selector)) continue
      const root = /\.dark\s+((?:\[data-(?:ebook-root|book)[^\]]*\]|\[data-chapter-accent[^\]]*\])+)(\S*(?: \*, \S+ \*\)\))?)/.exec(selector)
      const missing = lightSchemes.filter((scheme) => !(root?.[2] ?? '').includes(`.${scheme} *`))
      if (missing.length > 0) violations.push(`${relPath}: "${selector}" also applies inside .${missing.join(' and .')}; append ${LIGHT_PAPER_EXCLUSION} to the book root`)
    }
  }
  return violations
}

interface CoreRuleSubject {
  readonly rule: CssRule
  readonly subject: string
  readonly keys: readonly string[]
}

let coreSubjectsOf: { readonly css: string; readonly rules: readonly CoreRuleSubject[] } | null = null

/** The rules of Core a book rule can tie with, each with the subject it styles. Kept for the stylesheet read last: every book file is checked against the same one. */
function coreRuleSubjects(coreCss: string): readonly CoreRuleSubject[] {
  if (coreSubjectsOf?.css === coreCss) return coreSubjectsOf.rules
  const rules = parseCssRules(coreCss)
    .filter((rule) => !rule.selector.startsWith(':where(') && !rule.selector.includes('[data-study-guide'))
    .map((rule) => {
      const subject = lastCompound(rule.selector)
      return { rule, subject, keys: subjectTokens(subject) }
    })
  coreSubjectsOf = { css: coreCss, rules }
  return rules
}

export function checkBookCssCoreSpecificityTies(coreCss: string, bookRelPath: string, bookCss: string): string[] {
  const coreRules = coreRuleSubjects(coreCss)
  const bookRules = parseCssRules(bookCss.replaceAll(LIGHT_PAPER_EXCLUSION, ''))
  const violations: string[] = []

  for (const bookRule of bookRules) {
    const bookSpec = computeSelectorSpecificity(bookRule.selector)
    if (!isBookRootOnlySelector(bookRule.selector) && compareSpec(bookSpec, [0, 2, 0]) <= 0) {
      violations.push(
        `${bookRelPath}: selector "${bookRule.selector}" has specificity (${bookSpec.join(',')}) <= (0,2,0) and can tie Core [data-ebook-root] .eb-* rules`,
      )
      continue
    }

    const bookSubj = lastCompound(bookRule.selector)
    const bookKeys = subjectTokens(bookSubj)
    if (bookKeys.length === 0) continue

    for (const { rule: coreRule, subject: coreSubj, keys: coreKeys } of coreRules) {
      if (!bookKeys.some((k) => coreKeys.includes(k))) continue
      if (isMutuallyExclusiveSubject(bookSubj, coreSubj)) continue
      const overlapping = bookRule.props.filter((bp) =>
        coreRule.props.some((cp) => propsOverlap(bp.prop, cp.prop) && !bp.important && !cp.important),
      )
      if (overlapping.length === 0) continue
      const coreSpec = computeSelectorSpecificity(coreRule.selector)
      if (compareSpec(bookSpec, coreSpec) <= 0) {
        violations.push(
          `${bookRelPath}: "${bookRule.selector}" (${bookSpec.join(',')}) ties/loses to Core "${coreRule.selector}" (${coreSpec.join(',')}) on ${overlapping.map((x) => x.prop).join(', ')}`,
        )
      }
    }
  }

  return violations
}
