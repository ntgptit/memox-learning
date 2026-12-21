export const TEXT_FORMAT = { bold: 1, italic: 2, underline: 8 } as const

export interface EditorNode {
  type: string
  text?: string
  format?: number | string
  children?: EditorNode[]
}

export interface EditorState {
  root: EditorNode
}

export interface Run {
  text: string
  format: number
}

const INLINE_ELEMENTS = new Set(['link', 'autolink'])

function textNode({ text, format }: Run) {
  return { type: 'text', version: 1, detail: 0, format, mode: 'normal', style: '', text }
}

export function linesToState(lines: readonly (readonly Run[])[]): EditorState {
  const paragraphs = lines.map((line) => ({
    type: 'paragraph',
    version: 1,
    direction: null,
    format: '',
    indent: 0,
    textFormat: 0,
    textStyle: '',
    children: line.filter((run) => run.text !== '').map(textNode),
  }))
  return { root: { type: 'root', version: 1, direction: null, format: '', indent: 0, children: paragraphs } as EditorNode }
}

function collectLines(nodes: readonly EditorNode[], lines: Run[][]): void {
  for (const node of nodes) {
    if (node.type === 'linebreak') lines.push([])
    else if (node.type === 'tab') lines[lines.length - 1]!.push({ text: '\t', format: 0 })
    else if (node.children !== undefined) collectLines(node.children, lines)
    else if (node.type === 'text' && node.text !== undefined) lines[lines.length - 1]!.push({ text: node.text, format: typeof node.format === 'number' ? node.format : 0 })
  }
}

function blockLines(block: EditorNode): Run[][] {
  const children = block.children ?? []
  const isBlock = (child: EditorNode) => child.children !== undefined && !INLINE_ELEMENTS.has(child.type)
  if (!children.some(isBlock)) {
    const lines: Run[][] = [[]]
    collectLines(children, lines)
    return lines
  }
  return children.flatMap((child) => {
    if (isBlock(child)) return blockLines(child)
    const lines: Run[][] = [[]]
    collectLines([child], lines)
    return lines
  })
}

export function stateToLines(state: EditorState): Run[][] {
  return (state.root.children ?? []).flatMap(blockLines)
}
