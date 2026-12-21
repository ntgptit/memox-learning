import type { ReactNode } from 'react'

export type AdBannerMotif = 'facets' | 'bokeh' | 'botanical' | 'ribbon' | 'rings' | 'pinned'

const AD_MOTIFS = ['facets', 'bokeh', 'botanical', 'ribbon', 'rings'] as const
const PINNED_LINE_START = /^\s*[•·◎▪▣]/

export function selectAdBannerMotif(
  blockId: string,
  lines?: readonly { text: string }[],
): AdBannerMotif {
  if (lines !== undefined && lines.length > 0 && lines.some((line) => PINNED_LINE_START.test(line.text))) {
    return 'pinned'
  }
  let hash = 0
  for (let i = 0; i < blockId.length; i += 1) {
    hash = (hash * 31 + blockId.charCodeAt(i)) >>> 0
  }
  return AD_MOTIFS[hash % AD_MOTIFS.length]!
}

export function AdBannerBackdrop({ motif }: { motif: AdBannerMotif }): ReactNode {
  if (motif === 'pinned') {
    return (
      <div aria-hidden="true" className="eb-ad-motif pointer-events-none absolute inset-x-0 top-0 flex justify-between px-8 sm:px-14">
        <svg viewBox="0 0 28 24" className="h-5 w-6 opacity-55">
          <rect x="12" y="0" width="4" height="10" rx="1" fill="currentColor" opacity="0.5" />
          <path d="M5 10 H23 L25 22 H3 Z" fill="currentColor" opacity="0.85" />
          <circle cx="14" cy="16" r="2.2" fill="var(--eb-paper)" />
        </svg>
        <svg viewBox="0 0 28 24" className="h-5 w-6 opacity-55">
          <rect x="12" y="0" width="4" height="10" rx="1" fill="currentColor" opacity="0.5" />
          <path d="M5 10 H23 L25 22 H3 Z" fill="currentColor" opacity="0.85" />
          <circle cx="14" cy="16" r="2.2" fill="var(--eb-paper)" />
        </svg>
      </div>
    )
  }

  if (motif === 'facets') {
    return (
      <>
        <svg aria-hidden="true" viewBox="0 0 150 140" preserveAspectRatio="xMinYMid slice" className="eb-ad-motif pointer-events-none absolute inset-y-0 left-0 h-full w-28 sm:w-36">
          <polygon points="0,0 92,0 44,58 0,46" fill="currentColor" opacity="0.14" />
          <polygon points="92,0 138,24 72,74 44,58" fill="currentColor" opacity="0.08" />
          <polygon points="0,46 44,58 28,140 0,140" fill="currentColor" opacity="0.18" />
          <polygon points="44,58 106,96 28,140" fill="currentColor" opacity="0.11" />
          <polygon points="72,74 142,140 28,140" fill="currentColor" opacity="0.06" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 150 140" preserveAspectRatio="xMaxYMid slice" className="eb-ad-motif pointer-events-none absolute inset-y-0 right-0 h-full w-28 sm:w-36">
          <polygon points="150,0 64,0 108,52 150,38" fill="currentColor" opacity="0.11" />
          <polygon points="150,38 108,52 122,140 150,140" fill="currentColor" opacity="0.16" />
          <polygon points="108,52 46,102 122,140" fill="currentColor" opacity="0.08" />
        </svg>
      </>
    )
  }

  if (motif === 'bokeh') {
    return (
      <>
        <svg aria-hidden="true" viewBox="0 0 180 140" preserveAspectRatio="xMinYMid slice" className="eb-ad-motif pointer-events-none absolute inset-y-0 left-0 h-full w-32 sm:w-44">
          <polygon points="0,0 66,0 120,140 52,140" fill="currentColor" opacity="0.07" />
          <polygon points="24,0 50,0 104,140 80,140" fill="currentColor" opacity="0.06" />
          <circle cx="34" cy="36" r="24" fill="currentColor" opacity="0.13" />
          <circle cx="72" cy="96" r="18" fill="currentColor" opacity="0.1" />
          <circle cx="22" cy="108" r="11" fill="currentColor" opacity="0.16" />
          <circle cx="94" cy="32" r="9" fill="currentColor" opacity="0.12" />
          <circle cx="52" cy="64" r="5" fill="currentColor" opacity="0.2" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 180 140" preserveAspectRatio="xMaxYMid slice" className="eb-ad-motif pointer-events-none absolute inset-y-0 right-0 h-full w-32 sm:w-44">
          <polygon points="180,0 122,0 68,140 128,140" fill="currentColor" opacity="0.07" />
          <circle cx="144" cy="46" r="22" fill="currentColor" opacity="0.12" />
          <circle cx="116" cy="104" r="15" fill="currentColor" opacity="0.11" />
          <circle cx="158" cy="108" r="10" fill="currentColor" opacity="0.16" />
          <circle cx="96" cy="36" r="7" fill="currentColor" opacity="0.13" />
        </svg>
      </>
    )
  }

  if (motif === 'botanical') {
    return (
      <>
        <svg aria-hidden="true" viewBox="0 0 120 140" preserveAspectRatio="xMinYMid slice" className="eb-ad-motif pointer-events-none absolute inset-y-0 left-0 h-full w-24 sm:w-32">
          <path d="M10 132 C22 96 34 62 56 18" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.24" />
          <path d="M24 94 C6 86 4 70 18 68 C26 76 26 86 24 94 Z" fill="currentColor" opacity="0.15" />
          <path d="M32 72 C50 66 58 76 48 86 C38 86 34 78 32 72 Z" fill="currentColor" opacity="0.13" />
          <path d="M38 56 C20 48 18 32 32 30 C40 38 40 48 38 56 Z" fill="currentColor" opacity="0.16" />
          <path d="M46 38 C64 32 72 42 62 52 C52 52 48 44 46 38 Z" fill="currentColor" opacity="0.12" />
          <path d="M54 20 C48 8 60 2 68 12 C66 20 58 22 54 20 Z" fill="currentColor" opacity="0.15" />
          <circle cx="76" cy="108" r="3" fill="currentColor" opacity="0.16" />
          <circle cx="84" cy="24" r="2.5" fill="currentColor" opacity="0.14" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 120 140" preserveAspectRatio="xMaxYMid slice" className="eb-ad-motif pointer-events-none absolute inset-y-0 right-0 h-full w-24 sm:w-32">
          <path d="M110 132 C98 96 86 62 64 18" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.24" />
          <path d="M96 94 C114 86 116 70 102 68 C94 76 94 86 96 94 Z" fill="currentColor" opacity="0.15" />
          <path d="M88 72 C70 66 62 76 72 86 C82 86 86 78 88 72 Z" fill="currentColor" opacity="0.13" />
          <path d="M82 56 C100 48 102 32 88 30 C80 38 80 48 82 56 Z" fill="currentColor" opacity="0.16" />
          <path d="M74 38 C56 32 48 42 58 52 C68 52 72 44 74 38 Z" fill="currentColor" opacity="0.12" />
          <path d="M66 20 C72 8 60 2 52 12 C54 20 62 22 66 20 Z" fill="currentColor" opacity="0.15" />
        </svg>
      </>
    )
  }

  if (motif === 'ribbon') {
    return (
      <>
        <svg aria-hidden="true" viewBox="0 0 180 140" preserveAspectRatio="xMinYMid slice" className="eb-ad-motif pointer-events-none absolute inset-y-0 left-0 h-full w-32 sm:w-44">
          <path d="M0 0 H74 C44 48 34 92 78 140 H0 Z" fill="currentColor" opacity="0.1" />
          <path d="M0 24 C56 44 72 84 128 140 H86 C42 94 28 60 0 46 Z" fill="currentColor" opacity="0.14" />
          <path d="M0 84 C36 94 56 112 82 140 H44 C26 122 14 108 0 102 Z" fill="currentColor" opacity="0.12" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 180 140" preserveAspectRatio="xMaxYMid slice" className="eb-ad-motif pointer-events-none absolute inset-y-0 right-0 h-full w-32 sm:w-44">
          <path d="M180 140 H106 C136 92 146 48 102 0 H180 Z" fill="currentColor" opacity="0.09" />
          <path d="M180 116 C124 96 108 56 52 0 H94 C138 46 152 80 180 94 Z" fill="currentColor" opacity="0.13" />
        </svg>
      </>
    )
  }

  return (
    <>
      <svg aria-hidden="true" viewBox="0 0 160 140" preserveAspectRatio="xMinYMid slice" className="eb-ad-motif pointer-events-none absolute inset-y-0 left-0 h-full w-28 sm:w-36">
        <circle cx="26" cy="30" r="34" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.2" />
        <circle cx="26" cy="30" r="20" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.15" />
        <circle cx="62" cy="112" r="24" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.18" />
        <circle cx="74" cy="46" r="4.5" fill="currentColor" opacity="0.2" />
        <circle cx="18" cy="96" r="6" fill="currentColor" opacity="0.14" />
        <circle cx="92" cy="90" r="3" fill="currentColor" opacity="0.18" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 160 140" preserveAspectRatio="xMaxYMid slice" className="eb-ad-motif pointer-events-none absolute inset-y-0 right-0 h-full w-28 sm:w-36">
        <circle cx="134" cy="108" r="36" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.2" />
        <circle cx="134" cy="108" r="22" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.15" />
        <circle cx="96" cy="28" r="18" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.16" />
        <circle cx="84" cy="94" r="4" fill="currentColor" opacity="0.18" />
        <circle cx="142" cy="42" r="5.5" fill="currentColor" opacity="0.14" />
      </svg>
    </>
  )
}

export function NoticePosterOrnament(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 72" preserveAspectRatio="xMaxYMin slice" className="eb-ad-motif pointer-events-none absolute top-0 right-0 h-16 w-28">
      <polygon points="120,0 44,0 92,42 120,28" fill="currentColor" opacity="0.1" />
      <polygon points="120,28 92,42 120,72" fill="currentColor" opacity="0.14" />
      <circle cx="74" cy="18" r="3.5" fill="currentColor" opacity="0.18" />
    </svg>
  )
}
