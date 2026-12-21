export const SHADOW = 'var(--clay-shadow)'
export const SHINE = 'var(--clay-shine)'
export const LINE = 'var(--clay-line)'
export const INK = 'var(--clay-1)'
export const CREAM = 'var(--clay-cream)'

export function Ground({ rx }: { rx: number }) {
  return <ellipse className="ground-shadow" cx="70" cy="107" rx={rx} ry="7.5" fill={SHADOW} opacity="0.11" />
}
