import type { ReactNode } from 'react'

export function SejongSheetFrameSvg({ className = '' }: { className?: string }): ReactNode {
  return (
    <div aria-hidden="true" className={`sj-sheet-frame-svg pointer-events-none absolute inset-0 ${className}`}>
      <span className="sj-sheet-frame-body" />
      <svg
        aria-hidden="true"
        viewBox="-1 -1 31 30"
        className="sj-sheet-fold-svg pointer-events-none absolute overflow-visible"
        fill="none"
      >
        <path d="M0.00 27.33L28.56 0.00" className="sj-sheet-card-path" strokeWidth="1.5" strokeLinecap="round" />
        <path
          d="M1.85 1.01L29.06 1.01L1.85 27.94Z"
          className="sj-fold-flap"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

export function SejongOpenerWhiteRuleSvg(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 246.61 23.14" className="sj-opener-white-rule-svg pointer-events-none hidden sm:block">
      <path d="M0.00 0.00L246.61 0.00L246.61 23.14L245.61 23.14L245.61 1.00L0.00 1.00L0.00 0.00Z" className="sj-opener-white-rule" />
    </svg>
  )
}

export function SejongOpenerCommaSvg(): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 148.66 198.20"
      className="sj-opener-comma-svg absolute inset-0 size-full"
      fill="currentColor"
    >
      <path d="M147.27 79.33C148.66 120.40 118.50 158.30 83.39 178.58C75.44 183.17 39.34 198.20 39.61 177.89C39.95 162.25 74.39 166.56 74.50 144.61C74.48 147.57 41.67 138.70 38.76 137.29C13.79 125.19 0.00 100.95 0.00 73.29C0.00 35.75 32.87 1.70 70.48 0.88C110.95 0.00 143.72 36.54 147.03 75.19C147.15 76.58 147.23 77.96 147.27 79.33Z" />
      <line x1="45.47" y1="48.90" x2="101.34" y2="48.90" stroke="var(--eb-badge-ink)" strokeWidth="2" />
    </svg>
  )
}

export function SejongPillTabSvg(): ReactNode {
  const pill =
    'M161.89 12.25C161.89 5.58 156.55 0.16 149.91 0.01L149.91 0.00L12.25 0.00C5.49 0.00 0.00 5.49 0.00 12.25C0.00 19.02 5.49 24.51 12.25 24.51L132.43 24.51L131.94 32.12L139.55 24.51L149.91 24.51L149.91 24.49C156.55 24.35 161.89 18.93 161.89 12.25Z'
  return (
    <span aria-hidden="true" className="sj-pill-tab-svg pointer-events-none absolute inset-0">
      <svg viewBox="-3.3 -0.8 16.3 37.8" className="sj-pill-tab-l" fill="none">
        <path d={pill} transform="translate(-2.52 4.16)" className="sj-pill-tab-shadow-path" strokeWidth="1.5" strokeLinejoin="miter" strokeMiterlimit="6" />
        <path d={pill} className="sj-pill-tab-face-path" strokeWidth="1.5" strokeLinejoin="miter" strokeMiterlimit="6" />
      </svg>
      <svg viewBox="0 -0.8 100 37.8" preserveAspectRatio="none" className="sj-pill-tab-m" fill="none">
        <rect x="-2" y="4.16" width="104" height="24.51" className="sj-pill-tab-shadow-fill" />
        <line x1="-2" y1="4.16" x2="102" y2="4.16" className="sj-pill-tab-shadow-path" strokeWidth="1.5" />
        <line x1="-2" y1="28.67" x2="102" y2="28.67" className="sj-pill-tab-shadow-path" strokeWidth="1.5" />
        <rect x="-2" y="0" width="104" height="24.51" className="sj-pill-tab-face-fill" />
        <line x1="-2" y1="0" x2="102" y2="0" className="sj-pill-tab-face-path" strokeWidth="1.5" />
        <line x1="-2" y1="24.51" x2="102" y2="24.51" className="sj-pill-tab-face-path" strokeWidth="1.5" />
      </svg>
      <svg viewBox="128.2 -0.8 35.0 39.8" className="sj-pill-tab-r" fill="none">
        <path d={pill} transform="translate(-2.52 4.16)" className="sj-pill-tab-shadow-path" strokeWidth="1.5" strokeLinejoin="miter" strokeMiterlimit="6" />
        <path d={pill} className="sj-pill-tab-face-path" strokeWidth="1.5" strokeLinejoin="miter" strokeMiterlimit="6" />
      </svg>
    </span>
  )
}

export function SejongGrammarArrowSvg({ className = '' }: { className?: string }): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 4.65 9.29" className={`sj-grammar-arrow-svg pointer-events-none ${className}`} fill="none">
      <path d="M0.00 9.29L4.65 4.65L0.00 0.00L0.00 9.29Z" fill="var(--sj-coral-pill)" />
    </svg>
  )
}

export function SejongRibbonFoldSvg(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 10.49 12.61" className="sj-practice-fold-svg pointer-events-none block size-full" fill="none">
      <path d="M0.00 2.12L10.49 12.61L10.49 0.00L0.00 2.12Z" fill="var(--sj-ribbon-fold)" />
    </svg>
  )
}

export function SejongSpeakBubbleSvg(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 16.7 14.6" className="sj-speak-bubble-svg pointer-events-none shrink-0 overflow-visible" fill="none">
      <path
        d="M5.4 11.4C3.5 11.4 2.0 10.5 1.8 9.2C0.8 8.6 0.4 7.3 0.7 6.0C1.0 4.8 1.9 4.0 3.0 3.9C3.4 2.0 5.3 0.8 7.6 0.8C9.2 0.8 10.6 1.5 11.4 2.6C12.2 2.2 13.2 2.2 14.1 2.7C15.4 3.4 16.1 4.8 15.9 6.3C16.3 7.2 16.2 8.4 15.5 9.3C14.7 10.3 13.4 10.8 12.0 10.6C11.2 11.4 9.8 11.8 8.3 11.6L5.9 14.3L6.4 11.5C6.1 11.5 5.7 11.4 5.4 11.4Z"
        fill="#fcf2db"
        stroke="#231f20"
        strokeWidth="0.64"
        strokeLinejoin="round"
      />
      <text x="8.4" y="7.8" textAnchor="middle" fill="#231f20" fontSize="3.45" fontWeight="700" fontFamily="'NanumBarunGothic', sans-serif">
        ㄱㄴㄷ··
      </text>
    </svg>
  )
}

export function SejongMagnifierIconSvg(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="-0.5 -0.5 28.47 31.86" className="sj-glossary-magnifier shrink-0 overflow-visible" fill="none">
      <path
        d="M27.47 13.74C27.47 9.95 25.93 6.51 23.45 4.02C20.97 1.54 17.53 0.00 13.74 0.00C9.94 0.00 6.51 1.54 4.02 4.02C1.54 6.51 0.00 9.95 0.00 13.74L0.00 13.88L0.00 13.93C0.00 14.98 0.16 17.52 1.45 20.63C2.73 23.74 5.14 27.42 9.60 30.72C9.78 30.86 10.03 30.86 10.23 30.73C10.39 30.62 10.48 30.43 10.46 30.23L10.47 30.23L10.47 27.07C11.52 27.33 12.61 27.47 13.74 27.47C17.53 27.47 20.97 25.93 23.45 23.45C25.93 20.97 27.47 17.53 27.47 13.74Z"
        fill="var(--eb-accent)"
      />
      <path
        transform="translate(16.60 16.64)"
        d="M1.27 0.00L1.27 0.00L1.27 0.00C1.36 0.09 1.15 0.44 0.80 0.79C0.44 1.15 0.09 1.36 0.00 1.27L3.50 5.40L3.50 5.41C3.85 5.76 4.56 5.62 5.09 5.09C5.62 4.56 5.76 3.85 5.41 3.50L5.41 3.50L1.27 0.00Z"
        fill="#ffffff"
      />
      <path
        transform="translate(4.92 4.96)"
        d="M9.90 12.45L9.93 12.48C10.37 12.92 11.30 12.70 12.00 12.00C12.70 11.30 12.91 10.37 12.48 9.93L12.45 9.90C13.74 7.52 13.38 4.47 11.36 2.46C8.91 0.00 4.91 0.00 2.46 2.46C0.00 4.91 0.00 8.91 2.46 11.36C4.47 13.38 7.52 13.74 9.90 12.45M3.41 10.41C1.48 8.48 1.48 5.34 3.41 3.41C5.34 1.48 8.48 1.48 10.41 3.41C12.34 5.34 12.34 8.47 10.41 10.41C8.47 12.34 5.34 12.34 3.41 10.41Z"
        fill="#ffffff"
      />
      <path
        transform="translate(9.56 7.54)"
        d="M0.00 1.23C0.86 0.39 2.09 0.00 3.29 0.32C4.48 0.64 5.35 1.59 5.67 2.76C5.08 2.08 4.15 1.51 3.05 1.21C1.94 0.92 0.86 0.95 0.00 1.23Z"
        fill="#ffffff"
      />
    </svg>
  )
}

export function SejongGlossaryRuleSvg(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 341.48 20.4" className="sj-glossary-rule-svg pointer-events-none absolute top-0 left-0 size-full overflow-visible" fill="none">
      <path d="M0.00 0.00L341.48 0.00L341.48 20.4" stroke="var(--eb-accent)" strokeWidth="0.58" />
    </svg>
  )
}

export function SejongTapeSvg(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 51.55 25.41" className="sj-photo-tape pointer-events-none" fill="none">
      <path
        transform="translate(0.96 0)"
        d="M3.90 0.00L5.09 1.12L5.07 1.24L3.41 1.33L4.60 2.45L4.58 2.57L2.92 2.67L4.12 3.79L4.09 3.90L2.43 4.00L3.63 5.12L3.61 5.24L1.95 5.34L3.14 6.46L3.12 6.57L1.46 6.67L2.65 7.79L2.63 7.91L0.97 8.00L2.17 9.12L2.14 9.24L0.49 9.34L1.68 10.46L1.66 10.57L0.00 10.67L1.19 11.79L1.19 11.81L50.08 18.25L50.10 18.25L48.87 17.11L48.91 17.00L50.59 16.91L3.90 0.00Z"
        fill="var(--sj-tape)"
      />
      <path
        transform="translate(0 11.81)"
        d="M2.14 0.00L2.13 0.10L0.47 0.19L1.66 1.31L1.64 1.43L0.00 1.53L25.39 10.72L47.22 13.60L46.90 13.31L46.94 13.20L48.62 13.11L47.39 11.97L47.43 11.86L49.11 11.77L47.88 10.64L47.91 10.53L49.59 10.44L48.36 9.30L48.40 9.19L50.08 9.10L48.85 7.97L48.89 7.86L50.57 7.77L49.34 6.64L49.37 6.53L51.04 6.44L2.14 0.00Z"
        fill="var(--sj-tape)"
      />
    </svg>
  )
}

function starPath(cx: number, cy: number, r: number): string {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const q = i % 2 ? r * 0.381966 : r
    const a = ((-90 + i * 36) * Math.PI) / 180
    pts.push(`${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`)
  }
  return `M${pts.join('L')}Z`
}

function Trigram({ cx, cy, deg, solid }: { cx: number; cy: number; deg: number; solid: readonly boolean[] }): ReactNode {
  return (
    <g fill="#151615" transform={`translate(${String(cx)} ${String(cy)}) rotate(${String(deg)})`}>
      {solid.map((s, i) => {
        const y = -40 + i * 30
        return s ? (
          <rect key={i} x="-60" y={y} width="120" height="20" />
        ) : (
          <g key={i}>
            <rect x="-60" y={y} width="55" height="20" />
            <rect x="5" y={y} width="55" height="20" />
          </g>
        )
      })}
    </g>
  )
}

export function SejongPrintedFlagSvg({ code }: { code: string }): ReactNode {
  const norm = code.toLowerCase()
  if (norm === 'kr') {
    return (
      <svg aria-hidden="true" data-flag-code="kr" viewBox="0 0 710 461" preserveAspectRatio="none" className="sj-printed-flag block size-full">
        <rect width="710" height="461" fill="#ffffff" />
        <g transform="translate(355 230) rotate(33.7)">
          <circle r="120" fill="#2452a3" />
          <path fill="#ee3431" d="M-120 0A120 120 0 0 1 120 0A60 60 0 0 0 0 0A60 60 0 0 1-120 0Z" />
        </g>
        <Trigram cx={172.5} cy={108.5} deg={-56.3} solid={[true, true, true]} />
        <Trigram cx={537.5} cy={108.5} deg={56.3} solid={[false, true, false]} />
        <Trigram cx={172.5} cy={352} deg={56.3} solid={[true, false, true]} />
        <Trigram cx={537.5} cy={352} deg={-56.3} solid={[false, false, false]} />
      </svg>
    )
  }
  if (norm === 'us') {
    const stars: ReactNode[] = []
    for (let r = 0; r < 9; r++) {
      const cols = r % 2 ? 5 : 6
      for (let c = 0; c < cols; c++) {
        stars.push(<path key={`${String(r)}-${String(c)}`} fill="#ffffff" d={starPath((r % 2 ? 66 : 37) + 58.5 * c, 24 + 25 * r, 14.3)} />)
      }
    }
    return (
      <svg aria-hidden="true" data-flag-code="us" viewBox="0 0 710 461" preserveAspectRatio="none" className="sj-printed-flag block size-full">
        <rect width="710" height="461" fill="#ffffff" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x="0" y={i * 70.92} width="710" height="35.46" fill="#d92e30" />
        ))}
        <rect width="360" height="248.3" fill="#2c4b9e" />
        {stars}
      </svg>
    )
  }
  return null
}
