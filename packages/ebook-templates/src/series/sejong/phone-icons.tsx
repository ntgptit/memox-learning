import type { ReactNode } from 'react'

export function SejongPhoneHandsetSvg(): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="-2.2 -1.0 92.0 115.0"
      className="sj-phone-handset-svg pointer-events-none absolute inset-0 size-full overflow-visible"
      fill="none"
    >
      <path
        transform="translate(-1.63 23.60)"
        d="M2.12 14.43L2.10 14.43C0.94 14.43 0.00 13.49 0.00 12.33L0.00 2.10C0.00 0.94 0.94 0.00 2.10 0.00L2.12 0.00L2.12 14.43Z"
        fill="var(--sj-phone-bezel)"
      />
      <path
        transform="translate(-1.63 42.78)"
        d="M2.12 14.43L2.10 14.43C0.94 14.43 0.00 13.49 0.00 12.33L0.00 2.10C0.00 0.94 0.94 0.00 2.10 0.00L2.12 0.00L2.12 14.43Z"
        fill="var(--sj-phone-bezel)"
      />
      <path
        transform="translate(87.11 23.60)"
        d="M0.02 14.43L0.00 14.43L0.00 0.00L0.02 0.00C1.18 0.00 2.12 0.94 2.12 2.10L2.12 12.33C2.12 13.49 1.18 14.43 0.02 14.43Z"
        fill="var(--sj-phone-bezel)"
      />
      <rect
        x="0"
        y="0"
        width="87.60"
        height="158.56"
        rx="10.5"
        ry="10.5"
        fill="var(--eb-paper)"
        stroke="var(--sj-phone-bezel)"
        strokeWidth="0.95"
      />
      <path
        transform="translate(34.12 6.24)"
        d="M18.72 1.59L0.63 1.59C0.28 1.59 0.00 1.30 0.00 0.96L0.00 0.63C0.00 0.28 0.28 0.00 0.63 0.00L18.72 0.00C19.07 0.00 19.35 0.28 19.35 0.63L19.35 0.96C19.35 1.30 19.07 1.59 18.72 1.59Z"
        fill="var(--sj-phone-bezel)"
      />
    </svg>
  )
}

export function SejongPhoneBubbleSvg({ kind }: { kind: 'q' | 'a' }): ReactNode {
  if (kind === 'q') {
    return (
      <svg aria-hidden="true" viewBox="0 0 117.08 12.12" className="sj-phone-bubble-svg sj-phone-bubble-tail-q pointer-events-none absolute" fill="none">
        <path d="M87.55 0.00L103.21 0.00L103.21 12.12Z" fill="var(--sj-phone-q)" />
      </svg>
    )
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 113.15 11.59" className="sj-phone-bubble-svg sj-phone-bubble-tail-a pointer-events-none absolute" fill="none">
      <path d="M13.40 0.00L28.54 0.00L13.40 11.59Z" fill="var(--sj-phone-a)" />
    </svg>
  )
}

export function SejongPhoneMicSvg(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 27.2 27.2" className="sj-phone-mic-svg size-full" fill="none">
      <path
        transform="translate(9.35 12.70)"
        d="M0.00 0.00L0.00 2.30C0.00 4.67 1.92 6.59 4.28 6.59C6.65 6.59 8.57 4.67 8.57 2.30L8.57 0.00L0.00 0.00Z"
        fill="#fbb468"
      />
      <path
        transform="translate(9.35 3.69)"
        d="M8.57 4.28C8.57 1.92 6.65 0.00 4.28 0.00C1.92 0.00 0.00 1.92 0.00 4.28L0.00 8.38L8.57 8.38L8.57 4.28Z"
        fill="#2e435f"
      />
      <path transform="translate(9.35 9.03)" d="M2.25 0.34C2.25 0.15 2.10 0.00 1.91 0.00L0.00 0.00L0.00 0.68L1.91 0.68C2.10 0.68 2.25 0.52 2.25 0.34Z" fill="#e8e8e9" />
      <path transform="translate(9.35 7.53)" d="M2.25 0.34C2.25 0.15 2.10 0.00 1.91 0.00L0.02 0.00C0.01 0.15 0.00 0.29 0.00 0.44L0.00 0.68L1.91 0.68C2.10 0.68 2.25 0.52 2.25 0.34Z" fill="#e8e8e9" />
      <path transform="translate(9.54 6.02)" d="M2.06 0.34C2.06 0.15 1.91 0.00 1.72 0.00L0.28 0.00C0.17 0.22 0.07 0.44 0.00 0.68L1.72 0.68C1.91 0.68 2.06 0.52 2.06 0.34Z" fill="#e8e8e9" />
      <path transform="translate(15.85 9.03)" d="M0.00 0.34C0.00 0.52 0.15 0.68 0.34 0.68L2.06 0.68L2.06 0.00L0.34 0.00C0.15 0.00 0.00 0.15 0.00 0.34Z" fill="#e8e8e9" />
      <path transform="translate(15.85 7.53)" d="M0.00 0.34C0.00 0.52 0.15 0.68 0.34 0.68L2.06 0.68L2.06 0.44C2.06 0.29 2.05 0.15 2.04 0.00L0.34 0.00C0.15 0.00 0.00 0.15 0.00 0.34Z" fill="#e8e8e9" />
      <path transform="translate(15.85 6.02)" d="M0.00 0.34C0.00 0.52 0.15 0.68 0.34 0.68L1.87 0.68C1.79 0.44 1.70 0.22 1.59 0.00L0.34 0.00C0.15 0.00 0.00 0.15 0.00 0.34Z" fill="#e8e8e9" />
      <path transform="translate(7.35 11.99)" d="M0.00 0.00H12.56V1.43H0.00Z" fill="#ea6e63" />
      <path
        transform="translate(7.08 11.50)"
        d="M12.98 0.48L12.17 0.48L12.17 0.00L11.31 0.00L11.31 3.58C11.31 6.21 9.17 8.35 6.54 8.35C3.92 8.35 1.78 6.21 1.78 3.58L1.78 0.00L0.92 0.00L0.92 0.48L0.00 0.48L0.00 1.91L0.92 1.91L0.92 3.58C0.92 6.44 3.07 8.80 5.83 9.15L5.83 10.28L2.62 10.28C2.37 10.28 2.17 10.48 2.17 10.73L2.17 11.90L5.83 11.90L5.83 11.91L7.16 11.91L7.16 11.90L10.89 11.90L10.89 10.73C10.89 10.48 10.69 10.28 10.45 10.28L7.16 10.28L7.16 9.17C9.97 8.87 12.17 6.48 12.17 3.58L12.17 1.91L12.98 1.91L12.98 0.48Z"
        fill="#2e435f"
      />
    </svg>
  )
}

export function SejongPhoneStatusIconsSvg(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="42 2.5 36 9" className="sj-phone-status-svg block size-full" fill="none">
      <rect x="44" y="8.0" width="1.4" height="2.0" rx="0.3" fill="#ffffff" />
      <rect x="46.2" y="6.8" width="1.4" height="3.2" rx="0.3" fill="#ffffff" />
      <rect x="48.4" y="5.4" width="1.4" height="4.6" rx="0.3" fill="#ffffff" />
      <rect x="50.6" y="3.8" width="1.4" height="6.2" rx="0.3" fill="#ffffff" />
      <path d="M54.2 4.6a5.4 5.4 0 0 1 7.6 0M55.4 6.2a3.6 3.6 0 0 1 5.2 0M56.6 7.8a1.9 1.9 0 0 1 2.8 0" stroke="#ffffff" strokeWidth="0.75" strokeLinecap="round" />
      <circle cx="58.0" cy="9.4" r="0.65" fill="#ffffff" />
      <rect x="64.5" y="4.2" width="9.2" height="5.0" rx="1.0" stroke="#ffffff" strokeWidth="0.75" />
      <rect x="65.7" y="5.3" width="3.5" height="2.8" rx="0.4" fill="#ffffff" />
      <rect x="74.2" y="5.6" width="1.1" height="2.2" rx="0.3" fill="#ffffff" />
    </svg>
  )
}

export function SejongPhoneSearchIconSvg(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 6.75 7.43" className="sj-phone-search-svg block size-full" fill="none">
      <path
        d="M6.60 6.76L4.99 4.98C5.52 4.45 5.85 3.73 5.85 2.92C5.85 1.31 4.53 0.00 2.92 0.00C1.31 0.00 0.00 1.31 0.00 2.92C0.00 4.53 1.31 5.85 2.92 5.85C3.44 5.85 3.93 5.71 4.35 5.47L6.00 7.30C6.08 7.39 6.19 7.43 6.30 7.43C6.40 7.43 6.49 7.40 6.57 7.33C6.73 7.18 6.75 6.93 6.60 6.76M0.80 2.92C0.80 1.75 1.75 0.80 2.92 0.80C4.09 0.80 5.04 1.75 5.04 2.92C5.04 4.09 4.09 5.04 2.92 5.04C1.75 5.04 0.80 4.09 0.80 2.92Z"
        fill="#ffffff"
      />
    </svg>
  )
}
