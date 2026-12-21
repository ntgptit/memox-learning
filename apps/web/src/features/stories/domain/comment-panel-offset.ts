export interface CommentPanelPlacement {
  anchorTop: number
  panelHeight: number
  columnHeight: number
  viewTop: number
  viewBottom: number
}

export function commentPanelOffset({ anchorTop, panelHeight, columnHeight, viewTop, viewBottom }: CommentPanelPlacement): number {
  const onScreen = Math.max(Math.min(anchorTop, viewBottom - panelHeight), viewTop)
  const lastInColumn = Math.max(columnHeight - panelHeight, 0)
  return Math.max(Math.min(onScreen, lastInColumn), 0)
}
