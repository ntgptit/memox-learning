export type StillLifeTone =
  | 'ink-deep'
  | 'ink'
  | 'ink-soft'
  | 'stone'
  | 'paper-bright'
  | 'paper'
  | 'paper-shade'
  | 'paper-deep'
  | 'brass'
  | 'brass-deep'
  | 'brick'
  | 'brick-deep'
  | 'teal'
  | 'teal-deep'
  | 'glass'
  | 'glass-deep'
  | 'shadow'

const colour = (tone: StillLifeTone) => `var(--still-${tone})`

export function Contact({ rx, cy = 106 }: { rx: number; cy?: number }) {
  return <ellipse cx="70" cy={cy} rx={rx} ry="3.2" fill={colour('shadow')} opacity="0.14" />
}

export function Face({ d, tone, opacity }: { d: string; tone: StillLifeTone; opacity?: string }) {
  return <path d={d} fill={colour(tone)} opacity={opacity} />
}

export function Edge({ d, tone, width, opacity, dash }: { d: string; tone: StillLifeTone; width: number; opacity?: string; dash?: string }) {
  return <path d={d} fill="none" stroke={colour(tone)} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} opacity={opacity} />
}

export function Disc({ cx, cy, rx, ry = rx, tone, opacity }: { cx: number; cy: number; rx: number; ry?: number; tone: StillLifeTone; opacity?: string }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={colour(tone)} opacity={opacity} />
}

export function Ring({ cx, cy, r, tone, width }: { cx: number; cy: number; r: number; tone: StillLifeTone; width: number }) {
  return <circle cx={cx} cy={cy} r={r} fill="none" stroke={colour(tone)} strokeWidth={width} />
}
