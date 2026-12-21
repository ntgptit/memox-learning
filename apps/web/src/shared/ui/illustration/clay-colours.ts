export type ClayTone = 'pri' | 'top' | 'paper' | 'pop' | 'sub' | 'sea'

export const GRADIENTS: readonly { tone: ClayTone; from: string; to: string; x2: string }[] = [
  { tone: 'pri', from: '--clay-2', to: '--clay-1', x2: '0.2' },
  { tone: 'top', from: '--clay-3', to: '--clay-2', x2: '0' },
  { tone: 'paper', from: '--clay-cream', to: '--clay-paper-2', x2: '0' },
  { tone: 'pop', from: '--clay-pop', to: '--clay-pop-deep', x2: '0.2' },
  { tone: 'sub', from: '--clay-sub', to: '--clay-sub-deep', x2: '0.2' },
  { tone: 'sea', from: '--clay-sea', to: '--clay-sea-deep', x2: '0.2' },
]
