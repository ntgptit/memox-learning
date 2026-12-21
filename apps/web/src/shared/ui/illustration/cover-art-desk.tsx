import { CREAM, Ground, INK, LINE, SHINE } from './clay-spot'
import { useClayFill } from './use-clay-fill'

export function SpotBook() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={38} />
      <rect x="44" y="24" width="62" height="76" rx="8" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
      <rect x="82" y="92" width="8" height="12" rx="3" fill={fill('pop')} />
      <rect x="36" y="25" width="62" height="76" rx="10" fill="var(--clay-sea-deep)" />
      <rect x="36" y="20" width="62" height="76" rx="10" fill={fill('sea')} />
      <rect x="36" y="20" width="12" height="76" rx="6" fill="var(--clay-sea-deep)" opacity="0.45" />
      <rect x="54" y="23" width="36" height="3" rx="1.5" fill={SHINE} opacity="0.3" />
      <rect x="54" y="38" width="36" height="24" rx="6" fill={fill('paper')} />
      <rect x="60" y="45" width="22" height="5" rx="2.5" fill={fill('pop')} />
      <rect x="60" y="53" width="16" height="4" rx="2" fill={INK} opacity="0.3" />
      <rect x="54" y="76" width="30" height="4" rx="2" fill="var(--clay-sea-deep)" opacity="0.45" />
    </>
  )
}

export function SpotPencil() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={44} />
      <g transform="rotate(-4 70 74)">
        <rect x="26" y="68" width="18" height="24" rx="8" fill="var(--clay-sub-deep)" />
        <rect x="26" y="63" width="18" height="24" rx="8" fill={fill('sub')} />
        <rect x="38" y="68" width="64" height="24" rx="5" fill="var(--clay-pop-deep)" />
        <rect x="38" y="63" width="64" height="24" rx="5" fill={fill('pop')} />
        <rect x="38" y="71" width="64" height="6" rx="3" fill="var(--clay-pop-deep)" opacity="0.4" />
        <rect x="48" y="65.5" width="46" height="3" rx="1.5" fill={SHINE} opacity="0.4" />
        <rect x="36" y="62" width="10" height="26" rx="3" fill="var(--clay-paper-2)" />
        <path d="M100 63 L118 75 L100 87 Z" fill={fill('paper')} />
        <path d="M112 71 L118 75 L112 79 Z" fill={INK} />
      </g>
    </>
  )
}

export function SpotNotebook() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={40} />
      <g transform="rotate(3 70 64)">
        <rect x="34" y="34" width="72" height="68" rx="11" fill="var(--clay-sub-deep)" />
        <rect x="34" y="28" width="72" height="68" rx="11" fill={fill('sub')} />
        <rect x="44" y="34" width="52" height="3" rx="1.5" fill={SHINE} opacity="0.3" />
        <rect x="44" y="20" width="6" height="16" rx="3" fill="var(--clay-1)" />
        <rect x="60" y="20" width="6" height="16" rx="3" fill="var(--clay-1)" />
        <rect x="76" y="20" width="6" height="16" rx="3" fill="var(--clay-1)" />
        <rect x="92" y="20" width="6" height="16" rx="3" fill="var(--clay-1)" />
        <rect x="46" y="48" width="48" height="26" rx="6" fill={fill('paper')} />
        <rect x="52" y="55" width="30" height="5" rx="2.5" fill={INK} opacity="0.32" />
        <rect x="52" y="64" width="20" height="5" rx="2.5" fill={INK} opacity="0.2" />
        <rect x="88" y="28" width="8" height="68" rx="4" fill={fill('pop')} />
      </g>
    </>
  )
}

export function SpotHouse() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={42} />
      <rect x="86" y="28" width="12" height="24" rx="4" fill="var(--clay-sub-deep)" />
      <rect x="36" y="58" width="68" height="46" rx="8" fill="var(--clay-paper-2)" />
      <rect x="36" y="54" width="68" height="46" rx="8" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
      <path d="M26 60 L70 24 L114 60 Z" fill="var(--clay-sub-deep)" transform="translate(0 5)" />
      <path d="M26 60 L70 24 L114 60 Z" fill={fill('sub')} />
      <rect x="44" y="47" width="22" height="3" rx="1.5" fill={SHINE} opacity="0.35" transform="rotate(-39 55 48.5)" />
      <rect x="58" y="72" width="22" height="28" rx="8" fill={fill('sea')} />
      <circle cx="74" cy="87" r="2.5" fill={CREAM} />
      <rect x="86" y="70" width="12" height="12" rx="3" fill={fill('sea')} />
      <rect x="42" y="70" width="12" height="12" rx="3" fill={fill('sea')} />
    </>
  )
}

export function SpotLamp() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={40} />
      <rect x="34" y="96" width="56" height="10" rx="5" fill="var(--clay-sea-deep)" />
      <rect x="34" y="92" width="56" height="10" rx="5" fill={fill('sea')} />
      <rect x="40" y="70" width="36" height="9" rx="4.5" fill={fill('sea')} transform="rotate(-72 58 74.5)" />
      <rect x="54" y="44" width="40" height="9" rx="4.5" fill={fill('sea')} transform="rotate(-28 74 48.5)" />
      <circle cx="56" cy="56" r="6.5" fill="var(--clay-sea-deep)" />
      <circle cx="98" cy="62" r="9" fill={fill('paper')} />
      <path d="M72 60 A26 22 0 0 1 124 60 Z" fill="var(--clay-pop-deep)" transform="rotate(18 98 52) translate(0 4)" />
      <path d="M72 60 A26 22 0 0 1 124 60 Z" fill={fill('pop')} transform="rotate(18 98 52)" />
      <ellipse cx="90" cy="38" rx="7" ry="3" fill={SHINE} opacity="0.4" transform="rotate(-10 90 38)" />
      <rect x="40" y="94" width="26" height="2.5" rx="1.25" fill={SHINE} opacity="0.35" />
    </>
  )
}

export function SpotKey() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={44} />
      <g transform="rotate(-4 70 76)">
        <rect x="26" y="32" width="24" height="30" rx="6" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" transform="rotate(-10 38 47)" />
        <rect x="31" y="40" width="14" height="5" rx="2.5" fill={fill('sea')} transform="rotate(-10 38 47)" />
        <rect x="58" y="74" width="58" height="13" rx="6.5" fill="var(--clay-pop-deep)" />
        <rect x="58" y="70" width="58" height="13" rx="6.5" fill={fill('pop')} />
        <rect x="88" y="76" width="9" height="18" rx="3" fill={fill('pop')} />
        <rect x="103" y="76" width="9" height="14" rx="3" fill={fill('pop')} />
        <circle cx="46" cy="79.5" r="23" fill="var(--clay-pop-deep)" />
        <circle cx="46" cy="76" r="23" fill={fill('pop')} />
        <circle cx="46" cy="76" r="9" fill="var(--clay-pop-deep)" />
        <ellipse cx="36" cy="62" rx="7" ry="3.5" fill={SHINE} opacity="0.45" transform="rotate(-35 36 62)" />
      </g>
    </>
  )
}

export function SpotClock() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={36} />
      <circle cx="70" cy="70.5" r="34" fill="var(--clay-1)" />
      <circle cx="70" cy="67" r="34" fill={fill('pri')} />
      <ellipse cx="52" cy="42" rx="8" ry="4" fill={SHINE} opacity="0.32" transform="rotate(-38 52 42)" />
      <circle cx="70" cy="67" r="26" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
      <rect x="68" y="44" width="4" height="7" rx="2" fill={INK} opacity="0.35" />
      <rect x="68" y="83" width="4" height="7" rx="2" fill={INK} opacity="0.35" />
      <rect x="47" y="65" width="7" height="4" rx="2" fill={INK} opacity="0.35" />
      <rect x="86" y="65" width="7" height="4" rx="2" fill={INK} opacity="0.35" />
      <rect x="67.5" y="50" width="5" height="19" rx="2.5" fill={INK} />
      <rect x="67.5" y="64.5" width="20" height="5" rx="2.5" fill={INK} transform="rotate(25 70 67)" />
      <circle cx="70" cy="67" r="4.5" fill={fill('pop')} />
    </>
  )
}
