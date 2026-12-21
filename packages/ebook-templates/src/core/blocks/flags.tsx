import type { ReactNode } from 'react'

export const SUPPORTED_FLAG_CODES = [
  'kr',
  'vn',
  'my',
  'jp',
  'us',
  'cn',
  'th',
  'au',
  'mn',
  'id',
  'ph',
  'in',
  'gb',
  'de',
  'fr',
  'ru',
] as const

export type SupportedFlagCode = (typeof SUPPORTED_FLAG_CODES)[number]

function renderFlagBody(code: string): ReactNode {
  switch (code) {
    case 'kr':
      return (
        <>
          <rect width="36" height="24" fill="#ffffff" />
          <circle cx="18" cy="12" r="5.2" fill="#0047a0" />
          <path d="M 12.8 12 A 5.2 5.2 0 0 1 23.2 12 A 2.6 2.6 0 0 0 18 12 A 2.6 2.6 0 0 1 12.8 12 Z" fill="#cd2e3a" />
          <g stroke="#111111" strokeWidth="1.2" strokeLinecap="butt">
            <line x1="6.5" y1="7.5" x2="10.5" y2="3.5" />
            <line x1="8" y1="9" x2="12" y2="5" />
            <line x1="9.5" y1="10.5" x2="13.5" y2="6.5" />
            <line x1="25.5" y1="3.5" x2="27.2" y2="5.2" />
            <line x1="28" y1="6" x2="29.5" y2="7.5" />
            <line x1="24" y1="5" x2="28" y2="9" />
            <line x1="22.5" y1="6.5" x2="24.2" y2="8.2" />
            <line x1="25" y1="9" x2="26.5" y2="10.5" />
            <line x1="6.5" y1="16.5" x2="10.5" y2="20.5" />
            <line x1="8" y1="15" x2="9.7" y2="16.7" />
            <line x1="10.3" y1="17.3" x2="12" y2="19" />
            <line x1="9.5" y1="13.5" x2="13.5" y2="17.5" />
            <line x1="25.5" y1="20.5" x2="27.2" y2="18.8" />
            <line x1="28" y1="18" x2="29.5" y2="16.5" />
            <line x1="24" y1="19" x2="25.7" y2="17.3" />
            <line x1="26.3" y1="16.7" x2="28" y2="15" />
            <line x1="22.5" y1="17.5" x2="24.2" y2="15.8" />
            <line x1="24.8" y1="15.2" x2="26.5" y2="13.5" />
          </g>
        </>
      )

    case 'vn':
      return (
        <>
          <rect width="36" height="24" fill="#da251d" />
          <polygon
            points="18,5.2 19.8,10.5 25.4,10.5 20.9,13.8 22.6,19.1 18,15.8 13.4,19.1 15.1,13.8 10.6,10.5 16.2,10.5"
            fill="#ffcd00"
          />
        </>
      )

    case 'my':
      return (
        <>
          <rect width="36" height="24" fill="#ffffff" />
          {[0, 2, 4, 6, 8, 10, 12].map((idx) => (
            <rect key={idx} x="0" y={idx * (24 / 14)} width="36" height={24 / 14} fill="#cc0001" />
          ))}
          <rect x="0" y="0" width="18" height="13.7" fill="#010066" />
          <circle cx="7.4" cy="6.85" r="4.1" fill="#ffcc00" />
          <circle cx="8.9" cy="6.85" r="3.4" fill="#010066" />
          <polygon
            points="12.5,4.1 13.1,6.0 15.1,6.0 13.5,7.2 14.1,9.1 12.5,7.9 10.9,9.1 11.5,7.2 9.9,6.0 11.9,6.0"
            fill="#ffcc00"
          />
        </>
      )

    case 'jp':
      return (
        <>
          <rect width="36" height="24" fill="#ffffff" />
          <circle cx="18" cy="12" r="6.6" fill="#bc002d" />
        </>
      )

    case 'us':
      return (
        <>
          <rect width="36" height="24" fill="#ffffff" />
          {[0, 2, 4, 6, 8, 10, 12].map((idx) => (
            <rect key={idx} x="0" y={idx * (24 / 13)} width="36" height={24 / 13} fill="#b22234" />
          ))}
          <rect x="0" y="0" width="16" height="12.9" fill="#3c3b6e" />
          <g fill="#ffffff">
            <circle cx="3" cy="2.6" r="0.85" />
            <circle cx="6.5" cy="2.6" r="0.85" />
            <circle cx="10" cy="2.6" r="0.85" />
            <circle cx="13.5" cy="2.6" r="0.85" />
            <circle cx="4.75" cy="5.4" r="0.85" />
            <circle cx="8.25" cy="5.4" r="0.85" />
            <circle cx="11.75" cy="5.4" r="0.85" />
            <circle cx="3" cy="8.2" r="0.85" />
            <circle cx="6.5" cy="8.2" r="0.85" />
            <circle cx="10" cy="8.2" r="0.85" />
            <circle cx="13.5" cy="8.2" r="0.85" />
            <circle cx="4.75" cy="10.8" r="0.85" />
            <circle cx="8.25" cy="10.8" r="0.85" />
            <circle cx="11.75" cy="10.8" r="0.85" />
          </g>
        </>
      )

    case 'cn':
      return (
        <>
          <rect width="36" height="24" fill="#de2910" />
          <polygon
            points="6.5,3.2 7.4,6.0 10.3,6.0 8.0,7.7 8.9,10.5 6.5,8.8 4.1,10.5 5.0,7.7 2.7,6.0 5.6,6.0"
            fill="#ffde00"
          />
          <g fill="#ffde00">
            <circle cx="12.5" cy="3.5" r="1.05" />
            <circle cx="14.5" cy="5.8" r="1.05" />
            <circle cx="14.5" cy="8.9" r="1.05" />
            <circle cx="12.5" cy="11.2" r="1.05" />
          </g>
        </>
      )

    case 'th':
      return (
        <>
          <rect width="36" height="24" fill="#a51931" />
          <rect x="0" y="4" width="36" height="16" fill="#ffffff" />
          <rect x="0" y="8" width="36" height="8" fill="#2d2a4a" />
        </>
      )

    case 'au':
      return (
        <>
          <rect width="36" height="24" fill="#00008b" />
          <g>
            <rect x="0" y="0" width="18" height="12" fill="#012169" />
            <path d="M 0 0 L 18 12 M 18 0 L 0 12" stroke="#ffffff" strokeWidth="2.4" />
            <path d="M 0 0 L 18 12 M 18 0 L 0 12" stroke="#c8102e" strokeWidth="1" />
            <path d="M 9 0 V 12 M 0 6 H 18" stroke="#ffffff" strokeWidth="3.6" />
            <path d="M 9 0 V 12 M 0 6 H 18" stroke="#c8102e" strokeWidth="2" />
          </g>
          <g fill="#ffffff">
            <circle cx="9" cy="17.8" r="2.1" />
            <circle cx="27" cy="6" r="1.2" />
            <circle cx="23.5" cy="11" r="1.15" />
            <circle cx="30.5" cy="10" r="1.15" />
            <circle cx="27.2" cy="18.2" r="1.35" />
            <circle cx="29.3" cy="14" r="0.85" />
          </g>
        </>
      )

    case 'mn':
      return (
        <>
          <rect width="36" height="24" fill="#da2032" />
          <rect x="12" y="0" width="12" height="24" fill="#0066b3" />
          <g fill="#ffd900">
            <circle cx="6" cy="8.2" r="1.6" />
            <rect x="4.1" y="10.6" width="3.8" height="1.2" />
            <rect x="4.5" y="12.5" width="3" height="3.2" rx="1.2" />
            <rect x="4.1" y="16.4" width="3.8" height="1.2" />
            <rect x="3" y="10.4" width="0.9" height="7.4" />
            <rect x="8.1" y="10.4" width="0.9" height="7.4" />
          </g>
        </>
      )

    case 'id':
      return (
        <>
          <rect width="36" height="12" fill="#ce1126" />
          <rect x="0" y="12" width="36" height="12" fill="#ffffff" />
        </>
      )

    case 'ph':
      return (
        <>
          <rect width="36" height="12" fill="#0038a8" />
          <rect x="0" y="12" width="36" height="12" fill="#ce1126" />
          <polygon points="0,0 16,12 0,24" fill="#ffffff" />
          <circle cx="5.8" cy="12" r="2.7" fill="#fcd116" />
          <circle cx="2.5" cy="4.2" r="1" fill="#fcd116" />
          <circle cx="2.5" cy="19.8" r="1" fill="#fcd116" />
          <circle cx="11.6" cy="12" r="1" fill="#fcd116" />
        </>
      )

    case 'in':
      return (
        <>
          <rect width="36" height="8" fill="#ff9933" />
          <rect x="0" y="8" width="36" height="8" fill="#ffffff" />
          <rect x="0" y="16" width="36" height="8" fill="#138808" />
          <circle cx="18" cy="12" r="2.9" fill="none" stroke="#000080" strokeWidth="1" />
          <circle cx="18" cy="12" r="0.8" fill="#000080" />
        </>
      )

    case 'gb':
      return (
        <>
          <rect width="36" height="24" fill="#012169" />
          <path d="M 0 0 L 36 24 M 36 0 L 0 24" stroke="#ffffff" strokeWidth="5" />
          <path d="M 0 0 L 36 24 M 36 0 L 0 24" stroke="#c8102e" strokeWidth="2.2" />
          <path d="M 18 0 V 24 M 0 12 H 36" stroke="#ffffff" strokeWidth="7" />
          <path d="M 18 0 V 24 M 0 12 H 36" stroke="#c8102e" strokeWidth="4" />
        </>
      )

    case 'de':
      return (
        <>
          <rect width="36" height="8" fill="#111111" />
          <rect x="0" y="8" width="36" height="8" fill="#dd0000" />
          <rect x="0" y="16" width="36" height="8" fill="#ffce00" />
        </>
      )

    case 'fr':
      return (
        <>
          <rect width="12" height="24" fill="#002395" />
          <rect x="12" y="0" width="12" height="24" fill="#ffffff" />
          <rect x="24" y="0" width="12" height="24" fill="#ed2939" />
        </>
      )

    case 'ru':
      return (
        <>
          <rect width="36" height="8" fill="#ffffff" />
          <rect x="0" y="8" width="36" height="8" fill="#0039a6" />
          <rect x="0" y="16" width="36" height="8" fill="#d52b1e" />
        </>
      )

    default:
      return (
        <>
          <rect width="36" height="24" fill="#e5e7eb" />
          <text
            x="18"
            y="12"
            fill="#1f2937"
            fontSize="9"
            fontWeight="700"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {code.toUpperCase().slice(0, 4)}
          </text>
        </>
      )
  }
}

export function EbookFlagSvg({
  code,
  label,
  className = 'h-5 w-7.5 shrink-0 rounded-[3px] border border-border/60',
}: {
  code: string
  label?: string
  className?: string
}): ReactNode {
  const normalized = code.trim().toLowerCase()
  return (
    <svg
      viewBox="0 0 36 24"
      data-flag-code={normalized}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
    >
      {renderFlagBody(normalized)}
    </svg>
  )
}
