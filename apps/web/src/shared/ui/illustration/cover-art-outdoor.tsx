import { CREAM, Ground, LINE, SHINE } from './clay-spot'
import { useClayFill } from './use-clay-fill'

export function SpotCactus() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={36} />
      <rect x="40" y="44" width="14" height="28" rx="7" fill={fill('sea')} />
      <rect x="44" y="62" width="22" height="11" rx="5.5" fill={fill('sea')} />
      <rect x="86" y="34" width="14" height="26" rx="7" fill={fill('sea')} />
      <rect x="74" y="50" width="22" height="11" rx="5.5" fill={fill('sea')} />
      <rect x="58" y="25" width="24" height="56" rx="12" fill="var(--clay-sea-deep)" />
      <rect x="58" y="22" width="24" height="56" rx="12" fill={fill('sea')} />
      <rect x="62" y="30" width="4" height="34" rx="2" fill={SHINE} opacity="0.3" />
      <rect x="44" y="80" width="52" height="24" rx="9" fill="var(--clay-sub-deep)" />
      <rect x="44" y="76" width="52" height="24" rx="9" fill={fill('sub')} />
      <rect x="38" y="70" width="64" height="12" rx="6" fill={fill('sub')} />
      <rect x="44" y="72.5" width="40" height="2.5" rx="1.25" fill={SHINE} opacity="0.35" />
    </>
  )
}

export function SpotMountain() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={46} />
      <path d="M74 100 L97 58 L120 100 Z" fill="var(--clay-sea-deep)" transform="translate(0 4)" />
      <path d="M74 100 L97 58 L120 100 Z" fill={fill('sea')} />
      <path d="M26 100 L64 30 L102 100 Z" fill="var(--clay-1)" transform="translate(0 5)" />
      <path d="M26 100 L64 30 L102 100 Z" fill={fill('pri')} />
      <path d="M51 54 L64 30 L77 54 Z" fill={fill('paper')} />
      <circle cx="55" cy="53" r="5" fill={fill('paper')} />
      <circle cx="64" cy="54" r="5" fill={fill('paper')} />
      <circle cx="73" cy="53" r="5" fill={fill('paper')} />
      <rect x="40" y="70" width="20" height="3.5" rx="1.75" fill={SHINE} opacity="0.3" transform="rotate(-61 50 71.75)" />
      <rect x="91" y="76" width="12" height="3" rx="1.5" fill={SHINE} opacity="0.35" transform="rotate(-61 97 77.5)" />
    </>
  )
}

export function SpotLeaf() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={42} />
      <ellipse cx="96" cy="78" rx="16" ry="8" fill={fill('sub')} transform="rotate(-30 96 78)" />
      <path d="M34 94 A62 62 0 0 1 112 30 A62 62 0 0 1 34 94 Z" fill="var(--clay-sea-deep)" transform="translate(0 4)" />
      <path d="M34 94 A62 62 0 0 1 112 30 A62 62 0 0 1 34 94 Z" fill={fill('sea')} />
      <rect x="30" y="60" width="100" height="4" rx="2" fill="var(--clay-sea-deep)" opacity="0.55" transform="rotate(-39 73 62)" />
      <rect x="56" y="60" width="16" height="3" rx="1.5" fill="var(--clay-sea-deep)" opacity="0.45" transform="rotate(-80 64 61.5)" />
      <rect x="72" y="47" width="16" height="3" rx="1.5" fill="var(--clay-sea-deep)" opacity="0.45" transform="rotate(-80 80 48.5)" />
      <rect x="62" y="70" width="16" height="3" rx="1.5" fill="var(--clay-sea-deep)" opacity="0.45" transform="rotate(5 70 71.5)" />
      <rect x="78" y="57" width="16" height="3" rx="1.5" fill="var(--clay-sea-deep)" opacity="0.45" transform="rotate(5 86 58.5)" />
      <rect x="22" y="92" width="18" height="6" rx="3" fill="var(--clay-sea-deep)" transform="rotate(-39 31 95)" />
      <ellipse cx="54" cy="58" rx="8" ry="3.5" fill={SHINE} opacity="0.3" transform="rotate(-50 54 58)" />
    </>
  )
}

export function SpotRain() {
  const fill = useClayFill()
  const cloud = (
    <>
      <circle cx="52" cy="50" r="18" />
      <circle cx="78" cy="42" r="22" />
      <circle cx="98" cy="56" r="14" />
      <rect x="28" y="48" width="84" height="28" rx="14" />
    </>
  )
  return (
    <>
      <Ground rx={40} />
      <rect x="40" y="82" width="8" height="15" rx="4" fill={fill('sea')} />
      <rect x="58" y="88" width="8" height="15" rx="4" fill={fill('sea')} />
      <rect x="76" y="82" width="8" height="15" rx="4" fill={fill('sea')} />
      <rect x="94" y="88" width="8" height="15" rx="4" fill={fill('sea')} />
      <g fill="var(--clay-1)" transform="translate(0 5)">
        {cloud}
      </g>
      <g fill="var(--clay-2)">{cloud}</g>
      <ellipse cx="70" cy="30" rx="9" ry="4" fill={SHINE} opacity="0.3" transform="rotate(-20 70 30)" />
    </>
  )
}

export function SpotUmbrella() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={36} />
      <rect x="67" y="56" width="6" height="42" rx="3" fill="var(--clay-1)" />
      <rect x="54" y="92" width="19" height="7" rx="3.5" fill="var(--clay-1)" />
      <rect x="54" y="84" width="7" height="15" rx="3.5" fill="var(--clay-1)" />
      <path d="M24 64 A46 42 0 0 1 116 64 Z" fill="var(--clay-sub-deep)" transform="translate(0 5)" />
      <path d="M24 64 A46 42 0 0 1 116 64 Z" fill={fill('sub')} />
      <path d="M56 64 A14 42 0 0 1 84 64 Z" fill={fill('pop')} />
      <ellipse cx="42" cy="44" rx="10" ry="4" fill={SHINE} opacity="0.32" transform="rotate(-38 42 44)" />
      <circle cx="70" cy="21" r="4.5" fill={fill('pop')} />
      <rect x="24" y="62" width="92" height="4" rx="2" fill="var(--clay-sub-deep)" opacity="0.5" />
      <rect x="68" y="24" width="4" height="40" rx="2" fill="var(--clay-pop-deep)" opacity="0.35" />
    </>
  )
}

export function SpotBus() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={40} />
      <rect x="38" y="86" width="14" height="18" rx="5" fill="var(--clay-1)" />
      <rect x="88" y="86" width="14" height="18" rx="5" fill="var(--clay-1)" />
      <rect x="30" y="28" width="80" height="70" rx="16" fill="var(--clay-pop-deep)" />
      <rect x="30" y="22" width="80" height="70" rx="16" fill={fill('pop')} />
      <rect x="42" y="25" width="56" height="3" rx="1.5" fill={SHINE} opacity="0.45" />
      <rect x="52" y="30" width="36" height="7" rx="3.5" fill={fill('paper')} />
      <rect x="38" y="41" width="64" height="26" rx="8" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
      <rect x="44" y="44" width="26" height="2.5" rx="1.25" fill={SHINE} opacity="0.8" />
      <circle cx="46" cy="78" r="5.5" fill={CREAM} />
      <circle cx="94" cy="78" r="5.5" fill={CREAM} />
      <rect x="58" y="76" width="24" height="5" rx="2.5" fill="var(--clay-pop-deep)" />
      <rect x="34" y="86" width="72" height="8" rx="4" fill="var(--clay-1)" />
    </>
  )
}
