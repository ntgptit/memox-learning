export interface ScreenContractOptions {
  allowMultiplePrimaryIn?: string
}

const BLUEPRINT_SLOT_CHILDREN = [
  '[data-slot="stage-page-body"] > *',
  '[data-part="focusmain"] > *',
  '[data-slot="admin-page-shell"] > *',
  '[data-slot="workbench-main"] > *',
  '[data-slot="workbench-nav"] > *',
  '[data-slot="workbench-preview"] > *',
].join(', ')

const OUTER_MARGIN_TOKEN = /^-?m(?:[txybrlse])?-(?:\d+(?:\.\d+)?|px|auto)$/

function baseTokens(element: Element): string[] {
  const raw = (element.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
  return raw.map((token) => (token.split(':').at(-1) ?? token).replace(/^!|!$/g, ''))
}

function rawTokens(element: Element): string[] {
  return (element.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
}

function describeNode(element: Element): string {
  const tag = element.tagName.toLowerCase()
  const slot = element.getAttribute('data-slot')
  const part = element.getAttribute('data-part')
  const text = (element.getAttribute('aria-label') ?? element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 32)
  return `<${tag}${slot ? ` data-slot="${slot}"` : ''}${part ? ` data-part="${part}"` : ''}>${text ? ` "${text}"` : ''}`
}

function insidePreviewFrame(element: Element, root: HTMLElement): boolean {
  for (let node: Element | null = element; node !== null && node !== root; node = node.parentElement) {
    if (node.hasAttribute('data-preview-frame')) return true
  }
  return false
}

function isInactiveSubtree(element: Element, root: HTMLElement): boolean {
  for (let node: Element | null = element; node !== null && node !== root; node = node.parentElement) {
    if (node.hasAttribute('data-preview-frame')) return true
    if (node.hasAttribute('hidden')) return true
    if (node.getAttribute('aria-hidden') === 'true') return true
    if (node.hasAttribute('inert') && node.getAttribute('inert') !== 'false') return true
    const raw = rawTokens(node)
    if (raw.includes('opacity-0') || raw.includes('invisible') || raw.includes('sr-only')) return true
  }
  return false
}

function isFlexOrGrid(tokens: readonly string[]): boolean {
  return tokens.includes('flex') || tokens.includes('inline-flex') || tokens.includes('grid') || tokens.includes('inline-grid')
}

function isHorizontalFlexOrGrid(element: Element): boolean {
  const raw = rawTokens(element)
  const bases = baseTokens(element)
  if (bases.includes('grid') || bases.includes('inline-grid')) return true
  if (!bases.includes('flex') && !bases.includes('inline-flex')) return false
  if (!raw.includes('flex-col')) return true
  return raw.some((token) => token.endsWith(':flex-row'))
}

const HIDES_AT_LARGE_TYPE = /^(?:[\w-]+:)*large-type:(?:[\w-]+:)*hidden$/

function isPlacedByBrowser(element: Element): boolean {
  const bases = baseTokens(element)
  if (bases.includes('absolute') || bases.includes('fixed') || bases.includes('sr-only') || element.hasAttribute('hidden')) return false
  return !bases.some((token) => /^row-start-\d+$/.test(token))
}

export function findScreenContractViolations(container: HTMLElement, options: ScreenContractOptions = {}): string[] {
  const violations: string[] = []

  for (const surface of container.querySelectorAll('[data-surface="raised"]')) {
    for (let parent = surface.parentElement; parent !== null && parent !== container; parent = parent.parentElement) {
      if (parent.hasAttribute('data-preview-frame')) break
      if (parent.getAttribute('data-surface') === 'raised') {
        violations.push(`nested-raised-surface: ${describeNode(surface)} is nested inside raised ${describeNode(parent)}`)
        break
      }
    }
  }

  const featureRoots = new Set<Element>(
    container.querySelectorAll(`${BLUEPRINT_SLOT_CHILDREN}, [data-feature-root]`),
  )
  for (const rootEl of featureRoots) {
    if (insidePreviewFrame(rootEl, container)) continue
    const badMargins = rawTokens(rootEl).filter((token) => {
      const base = (token.split(':').at(-1) ?? token).replace(/^!|!$/g, '')
      return OUTER_MARGIN_TOKEN.test(base)
    })
    if (badMargins.length > 0) {
      violations.push(`feature-root-margin: ${describeNode(rootEl)} carries outer margin (${badMargins.join(', ')})`)
    }
  }

  const primaryButtons: Element[] = []
  for (const candidate of container.querySelectorAll('button, a, [role="button"], [data-slot="button"], [data-primary-action]')) {
    if (isInactiveSubtree(candidate, container)) continue
    if (options.allowMultiplePrimaryIn !== undefined && candidate.closest(options.allowMultiplePrimaryIn) !== null) continue
    const bases = baseTokens(candidate)
    const isPrimary =
      candidate.hasAttribute('data-primary-action') ||
      bases.includes('shadow-primary') ||
      bases.includes('shadow-primary-lg')
    if (isPrimary) primaryButtons.push(candidate)
  }
  if (primaryButtons.length > 1) {
    violations.push(
      `single-primary-button: expected at most 1 active primary button, found ${primaryButtons.length} (${primaryButtons.map(describeNode).join(', ')})`,
    )
  }

  for (const freeName of container.querySelectorAll('[data-free-name]')) {
    if (insidePreviewFrame(freeName, container)) continue
    const ownBases = baseTokens(freeName)
    const selfClamped =
      ownBases.includes('truncate') ||
      ownBases.some((token) => /^line-clamp-\d+$/.test(token))
    if (selfClamped) continue

    let nearestLayout: Element | null = null
    let horizontalChild: Element | null = null
    let prev: Element = freeName
    for (let parent = freeName.parentElement; parent !== null && parent !== container; parent = parent.parentElement) {
      const parentBases = baseTokens(parent)
      if (isFlexOrGrid(parentBases)) {
        if (nearestLayout === null) nearestLayout = parent
        if (isHorizontalFlexOrGrid(parent)) {
          horizontalChild = prev
          break
        }
      }
      prev = parent
    }

    if (nearestLayout === null) continue

    const boundary = horizontalChild ?? nearestLayout
    let hasMinW0 = false
    for (let node: Element | null = freeName; node !== null; node = node.parentElement) {
      const bases = baseTokens(node)
      if (bases.includes('min-w-0') || bases.includes('truncate') || bases.includes('overflow-hidden')) {
        hasMinW0 = true
        break
      }
      if (node === boundary) break
    }
    if (!hasMinW0) {
      violations.push(
        `free-name-overflow-guard: ${describeNode(freeName)} inside flex/grid lacks truncate, line-clamp-*, or min-w-0 on its flex/grid item chain`,
      )
    }
  }

  const reflowingGrids = new Set<Element>()
  for (const cell of container.querySelectorAll('[class*="large-type:"]')) {
    const grid = cell.parentElement
    if (grid === null || reflowingGrids.has(grid)) continue
    if (!rawTokens(cell).some((token) => HIDES_AT_LARGE_TYPE.test(token))) continue
    const gridBases = baseTokens(grid)
    if (!gridBases.includes('grid') && !gridBases.includes('inline-grid')) continue
    const auto = [...grid.children].filter((child) => child !== cell && isPlacedByBrowser(child))
    if (auto.length < 2) continue
    reflowingGrids.add(grid)
    violations.push(
      `hidden-cell-reflow: ${describeNode(cell)} hides at the large text size, so ${auto.map(describeNode).join(', ')} move into its cell; give them row-start-*`,
    )
  }

  return violations
}

export function assertScreenContracts(container: HTMLElement, options?: ScreenContractOptions): void {
  const violations = findScreenContractViolations(container, options)
  if (violations.length > 0) {
    throw new Error(`Screen DOM contract violation(s):\n  - ${violations.join('\n  - ')}`)
  }
}
