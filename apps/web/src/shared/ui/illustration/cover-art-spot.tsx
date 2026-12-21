import { Ground, LINE, SHINE } from './clay-spot'
import { useClayFill } from './use-clay-fill'

export function SpotNoodles() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={42} />
      <rect x="78" y="22" width="7" height="46" rx="3.5" fill={fill('sub')} transform="rotate(16 81.5 45)" />
      <rect x="88" y="24" width="7" height="44" rx="3.5" fill={fill('sub')} transform="rotate(24 91.5 46)" />
      <rect x="50" y="40" width="38" height="9" rx="4.5" fill={fill('pop')} />
      <rect x="38" y="46" width="52" height="9" rx="4.5" fill={fill('pop')} />
      <rect x="46" y="52" width="58" height="9" rx="4.5" fill={fill('pop')} />
      <rect x="34" y="58" width="64" height="9" rx="4.5" fill={fill('pop')} />
      <ellipse cx="60" cy="42" rx="10" ry="7" fill={fill('paper')} />
      <circle cx="60" cy="42" r="4" fill={fill('pop')} />
      <rect x="56" y="93" width="28" height="10" rx="5" fill="var(--clay-sea-deep)" />
      <path d="M30 66 A40 32 0 0 0 110 66 Z" fill="var(--clay-sea-deep)" transform="translate(0 6)" />
      <path d="M30 66 A40 32 0 0 0 110 66 Z" fill={fill('sea')} />
      <rect x="38" y="69" width="44" height="3.5" rx="1.75" fill={SHINE} opacity="0.3" />
    </>
  )
}

export function SpotSuitcase() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={42} />
      <circle cx="46" cy="99" r="5" fill="var(--clay-sub-deep)" />
      <circle cx="94" cy="99" r="5" fill="var(--clay-sub-deep)" />
      <rect x="57" y="22" width="26" height="8" rx="4" fill={fill('pop')} />
      <rect x="57" y="22" width="7" height="18" rx="3.5" fill={fill('pop')} />
      <rect x="76" y="22" width="7" height="18" rx="3.5" fill={fill('pop')} />
      <rect x="32" y="42" width="76" height="56" rx="14" fill="var(--clay-sub-deep)" />
      <rect x="32" y="36" width="76" height="56" rx="14" fill={fill('sub')} />
      <rect x="42" y="39" width="56" height="3.5" rx="1.75" fill={SHINE} opacity="0.3" />
      <rect x="50" y="36" width="6" height="56" rx="3" fill="var(--clay-sub-deep)" opacity="0.45" />
      <rect x="84" y="36" width="6" height="56" rx="3" fill="var(--clay-sub-deep)" opacity="0.45" />
      <g className="float-card" transform="rotate(8 104 66)">
        <rect x="94" y="54" width="20" height="26" rx="5" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
        <rect x="99" y="62" width="10" height="4" rx="2" fill={fill('pop')} />
      </g>
    </>
  )
}

export function SpotPlane() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={40} />
      <g transform="rotate(-4 70 60)">
        <rect x="28" y="58" width="42" height="16" rx="8" fill="var(--clay-pop-deep)" transform="rotate(-22 49 62)" />
        <rect x="70" y="58" width="42" height="16" rx="8" fill="var(--clay-pop-deep)" transform="rotate(22 91 62)" />
        <rect x="28" y="54" width="42" height="16" rx="8" fill={fill('pop')} transform="rotate(-22 49 62)" />
        <rect x="70" y="54" width="42" height="16" rx="8" fill={fill('pop')} transform="rotate(22 91 62)" />
        <rect x="48" y="88" width="22" height="10" rx="5" fill={fill('pop')} transform="rotate(-18 59 93)" />
        <rect x="70" y="88" width="22" height="10" rx="5" fill={fill('pop')} transform="rotate(18 81 93)" />
        <rect x="60" y="20" width="20" height="84" rx="10" fill="var(--clay-1)" />
        <rect x="60" y="15" width="20" height="84" rx="10" fill={fill('pri')} />
        <rect x="63" y="34" width="3.5" height="44" rx="1.75" fill={SHINE} opacity="0.3" />
        <ellipse cx="70" cy="28" rx="5.5" ry="7" fill={fill('paper')} />
      </g>
    </>
  )
}

export function SpotLaptop() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={46} />
      <rect x="34" y="27" width="72" height="52" rx="11" fill="var(--clay-1)" />
      <rect x="34" y="21" width="72" height="52" rx="11" fill={fill('pri')} />
      <rect x="44" y="23.5" width="52" height="3" rx="1.5" fill={SHINE} opacity="0.26" />
      <rect x="41" y="29" width="58" height="37" rx="7" fill={fill('paper')} />
      <rect x="48" y="36" width="26" height="7" rx="3.5" fill={fill('pop')} />
      <rect x="48" y="48" width="36" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.32" />
      <rect x="48" y="56" width="22" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.2" />
      <rect x="24" y="82" width="92" height="16" rx="8" fill="var(--clay-1)" />
      <rect x="24" y="76" width="92" height="16" rx="8" fill={fill('top')} />
      <rect x="32" y="78.5" width="56" height="3" rx="1.5" fill={SHINE} opacity="0.3" />
      <rect x="60" y="76" width="20" height="4" rx="2" fill="var(--clay-1)" opacity="0.3" />
    </>
  )
}

export function SpotTree() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={38} />
      <rect x="62" y="68" width="16" height="36" rx="6" fill="var(--clay-sub-deep)" />
      <rect x="62" y="64" width="16" height="36" rx="6" fill={fill('sub')} />
      <circle cx="50" cy="61" r="18" fill="var(--clay-sea-deep)" />
      <circle cx="90" cy="61" r="18" fill="var(--clay-sea-deep)" />
      <circle cx="70" cy="49" r="25" fill="var(--clay-sea-deep)" />
      <circle cx="50" cy="58" r="18" fill={fill('sea')} />
      <circle cx="90" cy="58" r="18" fill={fill('sea')} />
      <circle cx="70" cy="46" r="25" fill={fill('sea')} />
      <ellipse cx="60" cy="33" rx="7" ry="4" fill={SHINE} opacity="0.3" transform="rotate(-30 60 33)" />
      <circle cx="84" cy="56" r="5" fill={fill('pop')} />
      <circle cx="56" cy="64" r="4.5" fill={fill('pop')} />
    </>
  )
}

export function SpotBicycle() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={46} />
      <circle cx="44" cy="88" r="17" fill="var(--clay-1)" />
      <circle cx="96" cy="88" r="17" fill="var(--clay-1)" />
      <circle cx="44" cy="85" r="17" fill={fill('pri')} />
      <circle cx="96" cy="85" r="17" fill={fill('pri')} />
      <circle cx="44" cy="85" r="8" fill={fill('paper')} />
      <circle cx="96" cy="85" r="8" fill={fill('paper')} />
      <rect x="44" y="79.5" width="26" height="8" rx="4" fill={fill('sea')} transform="rotate(-7 57 83.5)" />
      <rect x="48" y="62" width="34" height="8" rx="4" fill={fill('sea')} transform="rotate(73 65 66)" />
      <rect x="65" y="67" width="29" height="8" rx="4" fill={fill('sea')} transform="rotate(131 79.5 71)" />
      <rect x="68" y="58.5" width="46" height="8" rx="4" fill={fill('sea')} transform="rotate(77.5 91 62.5)" />
      <rect x="61" y="52.5" width="30" height="9" rx="4.5" fill={fill('sea')} transform="rotate(-4 76 57)" />
      <rect x="66" y="54.5" width="18" height="2.5" rx="1.25" fill={SHINE} opacity="0.35" transform="rotate(-4 76 57)" />
      <circle cx="70" cy="82" r="7" fill={fill('pri')} />
      <rect x="46" y="42" width="26" height="8" rx="4" fill={fill('pri')} />
      <rect x="76" y="34" width="22" height="8" rx="4" fill={fill('pri')} />
    </>
  )
}
