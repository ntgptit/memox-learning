import { CREAM, Ground, INK, LINE, SHINE } from './clay-spot'
import { useClayFill } from './use-clay-fill'

export function SpotTicket() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={44} />
      <g transform="rotate(-4 70 66)">
        <rect x="24" y="46" width="92" height="50" rx="10" fill="var(--clay-paper-2)" />
        <rect x="24" y="41" width="92" height="50" rx="10" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
        <rect x="94" y="41" width="22" height="50" rx="10" fill={fill('sea')} />
        <rect x="94" y="41" width="10" height="50" fill={fill('sea')} />
        <rect x="32" y="44" width="54" height="2.5" rx="1.25" fill={SHINE} opacity="0.75" />
        <circle cx="94" cy="50" r="2.2" fill="var(--clay-paper-2)" />
        <circle cx="94" cy="61" r="2.2" fill="var(--clay-paper-2)" />
        <circle cx="94" cy="72" r="2.2" fill="var(--clay-paper-2)" />
        <circle cx="94" cy="83" r="2.2" fill="var(--clay-paper-2)" />
        <rect x="34" y="54" width="34" height="8" rx="4" fill={fill('pop')} />
        <rect x="34" y="68" width="46" height="5" rx="2.5" fill={INK} opacity="0.3" />
        <rect x="34" y="78" width="28" height="5" rx="2.5" fill={INK} opacity="0.2" />
      </g>
    </>
  )
}

export function SpotMap() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={44} />
      <rect x="26" y="37" width="30" height="60" rx="6" fill="var(--clay-paper-2)" />
      <rect x="84" y="37" width="30" height="60" rx="6" fill="var(--clay-paper-2)" />
      <rect x="55" y="43" width="30" height="60" rx="4" fill="var(--clay-sea-deep)" />
      <rect x="26" y="32" width="30" height="60" rx="6" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
      <rect x="84" y="32" width="30" height="60" rx="6" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
      <rect x="55" y="38" width="30" height="60" rx="4" fill={fill('sea')} />
      <rect x="31" y="35" width="20" height="2.5" rx="1.25" fill={SHINE} opacity="0.75" />
      <circle cx="38" cy="82" r="3.5" fill="var(--clay-sub-deep)" />
      <circle cx="56" cy="74" r="3.5" fill="var(--clay-sub-deep)" />
      <circle cx="74" cy="68" r="3.5" fill="var(--clay-sub-deep)" />
      <circle cx="90" cy="62" r="3.5" fill="var(--clay-sub-deep)" />
      <rect x="94" y="51" width="11" height="11" rx="2.5" fill="var(--clay-sub-deep)" transform="rotate(45 99.5 56.5)" />
      <circle cx="99.5" cy="48" r="10" fill={fill('sub')} />
      <circle cx="99.5" cy="48" r="4" fill={CREAM} />
    </>
  )
}

export function SpotCamera() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={44} />
      <rect x="40" y="30" width="32" height="18" rx="7" fill={fill('pri')} />
      <rect x="86" y="32" width="18" height="8" rx="4" fill={fill('paper')} />
      <rect x="24" y="44" width="92" height="56" rx="15" fill="var(--clay-1)" />
      <rect x="24" y="38" width="92" height="56" rx="15" fill={fill('pri')} />
      <rect x="34" y="41" width="66" height="3.5" rx="1.75" fill={SHINE} opacity="0.26" />
      <circle cx="70" cy="68" r="22" fill={fill('paper')} />
      <circle cx="70" cy="68" r="15" fill={fill('sea')} />
      <circle cx="64" cy="62" r="4" fill={SHINE} opacity="0.5" />
      <rect x="96" y="50" width="12" height="8" rx="4" fill={CREAM} opacity="0.8" />
      <rect x="30" y="54" width="10" height="30" rx="5" fill="var(--clay-1)" opacity="0.3" />
    </>
  )
}

export function SpotCompass() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={36} />
      <rect x="62" y="26" width="16" height="14" rx="6" fill="var(--clay-pop-deep)" />
      <circle cx="70" cy="72.5" r="32" fill="var(--clay-pop-deep)" />
      <circle cx="70" cy="69" r="32" fill={fill('pop')} />
      <circle cx="70" cy="69" r="24" fill={fill('paper')} stroke={LINE} strokeWidth="1.5" />
      <ellipse cx="56" cy="46" rx="7" ry="3.5" fill={SHINE} opacity="0.4" transform="rotate(-35 56 46)" />
      <rect x="68" y="49" width="4" height="6" rx="2" fill={INK} opacity="0.35" />
      <rect x="68" y="83" width="4" height="6" rx="2" fill={INK} opacity="0.35" />
      <rect x="50" y="67" width="6" height="4" rx="2" fill={INK} opacity="0.35" />
      <rect x="84" y="67" width="6" height="4" rx="2" fill={INK} opacity="0.35" />
      <rect x="66" y="49" width="8" height="21" rx="4" fill={fill('sub')} transform="rotate(35 70 69)" />
      <rect x="66" y="68" width="8" height="21" rx="4" fill={INK} opacity="0.3" transform="rotate(35 70 69)" />
      <circle cx="70" cy="69" r="4" fill={fill('pop')} />
    </>
  )
}

export function SpotBackpack() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={40} />
      <rect x="56" y="20" width="28" height="8" rx="4" fill="var(--clay-1)" />
      <rect x="56" y="20" width="7" height="18" rx="3.5" fill="var(--clay-1)" />
      <rect x="77" y="20" width="7" height="18" rx="3.5" fill="var(--clay-1)" />
      <rect x="32" y="36" width="76" height="66" rx="22" fill="var(--clay-1)" />
      <rect x="32" y="30" width="76" height="66" rx="22" fill={fill('pri')} />
      <rect x="46" y="33" width="44" height="3.5" rx="1.75" fill={SHINE} opacity="0.26" />
      <rect x="44" y="62" width="52" height="30" rx="11" fill={fill('top')} />
      <rect x="44" y="62" width="52" height="9" rx="4.5" fill="var(--clay-1)" opacity="0.3" />
      <rect x="64" y="66" width="12" height="10" rx="3" fill={fill('pop')} />
      <rect x="50" y="78" width="22" height="2.5" rx="1.25" fill={SHINE} opacity="0.35" />
    </>
  )
}

export function SpotGlobe() {
  const fill = useClayFill()
  return (
    <>
      <Ground rx={36} />
      <rect x="46" y="98" width="48" height="8" rx="4" fill="var(--clay-1)" />
      <rect x="46" y="93" width="48" height="10" rx="5" fill={fill('pri')} />
      <rect x="66" y="80" width="8" height="16" rx="3" fill={fill('pri')} />
      <circle cx="70" cy="54.5" r="31" fill="var(--clay-sea-deep)" />
      <circle cx="70" cy="51" r="31" fill={fill('sea')} />
      <ellipse cx="58" cy="44" rx="14" ry="9" fill={fill('pop')} transform="rotate(-20 58 44)" />
      <ellipse cx="84" cy="64" rx="11" ry="13" fill={fill('pop')} />
      <ellipse cx="64" cy="70" rx="6" ry="4" fill={fill('pop')} />
      <ellipse cx="54" cy="32" rx="8" ry="4" fill={SHINE} opacity="0.4" transform="rotate(-30 54 32)" />
      <rect x="66" y="16" width="8" height="8" rx="4" fill={fill('pri')} />
    </>
  )
}
