import { useId, type ReactNode } from 'react'

export function HanjiTexture(): ReactNode {
  const filterId = useId()
  const patternId = useId()
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" preserveAspectRatio="none">
      <defs>
        <filter id={filterId} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045 0.045" numOctaves="4" seed="11" result="paper" />
          <feColorMatrix
            in="paper"
            type="matrix"
            values="0 0 0 0 0.2  0 0 0 0 0.22  0 0 0 0 0.28  0 0 0 0.16 0"
          />
        </filter>
        <pattern id={patternId} width="54" height="68" patternUnits="userSpaceOnUse">
          <path
            d="M12 8v16M7 14h10M24 10c4 3 4 11 0 14M34 8v18M30 16h8M44 10h6M47 7v17"
            fill="none"
            stroke="var(--tr-hanji-fiber)"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <path
            d="M8 40h9M13 36v18M26 38c3 4 3 10 0 14M37 37v16M33 44h9M46 39v13"
            fill="none"
            stroke="var(--tr-hanji-fiber)"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="var(--tr-hanji)" />
      <rect x="82%" width="18%" height="100%" fill={`url(#${patternId})`} opacity="0.28" />
      <rect width="100%" height="100%" filter={`url(#${filterId})`} />
    </svg>
  )
}

export function LatticeCorner({ className = '' }: { className?: string }): ReactNode {
  const patternId = useId()
  return (
    <svg aria-hidden="true" viewBox="0 0 120 120" className={`pointer-events-none ${className}`}>
      <defs>
        <pattern id={patternId} width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect x="0" y="0" width="24" height="24" fill="none" stroke="var(--tr-lattice)" strokeWidth="1.4" />
          <rect x="3" y="3" width="18" height="18" fill="none" stroke="var(--tr-lattice)" strokeWidth="0.7" opacity="0.7" />
          <circle cx="12" cy="12" r="3.4" fill="none" stroke="var(--tr-lattice)" strokeWidth="0.85" opacity="0.75" />
          <circle cx="12" cy="12" r="1.2" fill="var(--tr-lattice)" opacity="0.6" />
        </pattern>
      </defs>
      <path d="M0 0h120L0 120Z" fill={`url(#${patternId})`} opacity="0.82" />
      <path d="M0 120L120 0" fill="none" stroke="var(--tr-lattice)" strokeWidth="1.4" opacity="0.85" />
    </svg>
  )
}

export function PotIcon({ className = '', number, filled = false }: { className?: string; number?: number; filled?: boolean }): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 28" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15.5 4h5M18 4v2.2" />
      <path d="M7.5 9.5c0-2.1 4.7-3.3 10.5-3.3s10.5 1.2 10.5 3.3" fill={filled ? 'currentColor' : 'none'} />
      <path d="M6.5 9.5h23" />
      <path d="M8 9.5v10.5a4 4 0 0 0 4 4h12a4 4 0 0 0 4-4V9.5" fill={filled ? 'currentColor' : 'none'} />
      <path d="M8 13.5H4.2M28 13.5h3.8" strokeWidth="1.8" />
      {number !== undefined ? (
        <text x="18" y="20.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="currentColor" stroke="none">
          {number}
        </text>
      ) : null}
    </svg>
  )
}

export function ChapterTriangle({ label, className = '' }: { label: string; className?: string }): ReactNode {
  const positionClass = /\b(absolute|fixed|sticky|static)\b/.test(className) ? '' : 'relative'
  return (
    <span
      lang="en"
      className={`tr-chapter-triangle ${positionClass} inline-flex h-[48px] w-[124px] shrink-0 items-start justify-center pt-1 text-[13px] tracking-wide sm:h-[54px] sm:w-[144px] sm:pt-1.5 sm:text-[15.5px] ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 138 52" className="absolute inset-0 size-full">
        <path d="M0 0h138L69 52Z" fill="var(--eb-badge-bg)" />
      </svg>
      <span className="relative">{label}</span>
    </span>
  )
}

export function SpiralRings(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 420 26" className="tr-spiral-rings mx-auto h-6 w-full max-w-lg" preserveAspectRatio="xMidYMid meet">
      {Array.from({ length: 12 }, (_, idx) => {
        const x = 18 + idx * 34
        return (
          <g key={idx}>
            <circle cx={x + 5} cy="22" r="3" fill="currentColor" opacity="0.35" />
            <path
              d={`M${String(x)} 6 C${String(x)} 1, ${String(x + 9)} 1, ${String(x + 9)} 7 L${String(x + 6)} 22`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d={`M${String(x + 3.5)} 6 C${String(x + 3.5)} 2, ${String(x + 12)} 2, ${String(x + 12)} 8 L${String(x + 9)} 22`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.45"
            />
          </g>
        )
      })}
    </svg>
  )
}
