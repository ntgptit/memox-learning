import { CREAM, Ground, LINE, SHINE } from './clay-spot'
import { useClayFill } from './use-clay-fill'

export function SpotCoffee() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={42} />
      <ellipse cx="66" cy="99" rx="40" ry="7" fill="var(--clay-sea-deep)" />
      <ellipse cx="66" cy="96" rx="40" ry="7" fill={fill('sea')} />
      <rect x="36" y="92" width="22" height="2.5" rx="1.25" fill={SHINE} opacity="0.35" />
      <ellipse cx="94" cy="64" rx="15" ry="17" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
      <ellipse cx="97" cy="64" rx="6" ry="8" fill="var(--clay-paper-2)" />
      <rect x="38" y="46" width="56" height="48" rx="16" fill="var(--clay-paper-2)" />
      <rect x="38" y="40" width="56" height="48" rx="16" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
      <ellipse cx="66" cy="45" rx="22" ry="4.5" fill="var(--clay-sub-deep)" />
      <rect x="46" y="56" width="4" height="22" rx="2" fill={SHINE} opacity="0.75" />
    </>
  )
}

export function SpotApple() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={36} />
      <circle cx="56" cy="58" r="20" fill="var(--clay-sub-deep)" />
      <circle cx="84" cy="58" r="20" fill="var(--clay-sub-deep)" />
      <circle cx="70" cy="72" r="30" fill="var(--clay-sub-deep)" />
      <circle cx="56" cy="55" r="20" fill={fill('sub')} />
      <circle cx="84" cy="55" r="20" fill={fill('sub')} />
      <circle cx="70" cy="69" r="30" fill={fill('sub')} />
      <rect x="67" y="24" width="6" height="18" rx="3" fill="var(--clay-sub-deep)" />
      <ellipse cx="84" cy="30" rx="13" ry="6.5" fill="var(--clay-sea-deep)" transform="rotate(-24 84 30) translate(0 2.5)" />
      <ellipse cx="84" cy="30" rx="13" ry="6.5" fill={fill('sea')} transform="rotate(-24 84 30)" />
      <ellipse cx="52" cy="48" rx="7" ry="4" fill={SHINE} opacity="0.34" transform="rotate(-35 52 48)" />
    </>
  )
}

export function SpotRiceBall() {
  const fill = useClayFill()
  const top = <rect x="42" y="34" width="56" height="56" rx="16" transform="rotate(45 70 62)" />
  const base = <rect x="28" y="58" width="84" height="38" rx="17" />
  return (
    <>
      <Ground rx={44} />
      <ellipse cx="70" cy="100" rx="46" ry="7" fill="var(--clay-sub-deep)" />
      <ellipse cx="70" cy="97" rx="46" ry="7" fill={fill('sub')} />
      <g fill="var(--clay-paper-2)" transform="translate(0 4)">
        {top}
        {base}
      </g>
      <g fill={CREAM} stroke={LINE} strokeWidth="3">
        {top}
        {base}
      </g>
      <g fill={CREAM}>{top}</g>
      <rect x="28" y="58" width="84" height="38" rx="17" fill={fill('paper')} />
      <rect x="46" y="68" width="48" height="30" rx="7" fill={fill('sea')} />
      <rect x="51" y="71" width="26" height="3" rx="1.5" fill={SHINE} opacity="0.3" />
    </>
  )
}

export function SpotTeapot() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={42} />
      <rect x="22" y="56" width="32" height="11" rx="5.5" fill={fill('sea')} transform="rotate(-32 38 61.5)" />
      <rect x="94" y="50" width="16" height="8" rx="4" fill="var(--clay-sea-deep)" />
      <rect x="104" y="50" width="8" height="32" rx="4" fill="var(--clay-sea-deep)" />
      <rect x="94" y="74" width="16" height="8" rx="4" fill="var(--clay-sea-deep)" />
      <ellipse cx="70" cy="76" rx="34" ry="27" fill="var(--clay-sea-deep)" />
      <ellipse cx="70" cy="72" rx="34" ry="27" fill={fill('sea')} />
      <rect x="52" y="42" width="36" height="9" rx="4.5" fill="var(--clay-sea-deep)" />
      <circle cx="70" cy="38" r="6" fill={fill('pop')} />
      <ellipse cx="54" cy="58" rx="9" ry="4.5" fill={SHINE} opacity="0.34" transform="rotate(-30 54 58)" />
      <rect x="44" y="84" width="52" height="4" rx="2" fill="var(--clay-sea-deep)" opacity="0.35" />
    </>
  )
}

export function SpotBread() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={44} />
      <g fill="var(--clay-sub-deep)" transform="translate(0 6)">
        <ellipse cx="64" cy="58" rx="40" ry="24" />
        <rect x="24" y="58" width="80" height="34" rx="14" />
      </g>
      <ellipse cx="64" cy="58" rx="40" ry="24" fill={fill('sub')} />
      <rect x="24" y="58" width="80" height="34" rx="14" fill={fill('sub')} />
      <ellipse cx="42" cy="44" rx="9" ry="3.5" fill={SHINE} opacity="0.32" transform="rotate(-28 42 44)" />
      <rect x="36" y="54" width="16" height="5" rx="2.5" fill={CREAM} opacity="0.6" transform="rotate(-30 44 56.5)" />
      <rect x="56" y="45" width="16" height="5" rx="2.5" fill={CREAM} opacity="0.6" transform="rotate(-30 64 47.5)" />
      <rect x="76" y="50" width="16" height="5" rx="2.5" fill={CREAM} opacity="0.6" transform="rotate(-30 84 52.5)" />
      <rect x="88" y="62" width="30" height="38" rx="12" fill="var(--clay-sub-deep)" />
      <rect x="92" y="66" width="22" height="30" rx="9" fill={fill('paper')} />
    </>
  )
}
