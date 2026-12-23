import { Contact, Disc, Edge, Face, Ring } from './still-life-parts'

const SPOKES = 'M-21 0 L21 0 M-19.4 -8 L19.4 8 M-14.8 -14.8 L14.8 14.8 M-8 -19.4 L8 19.4 M0 -21 L0 21 M8 -19.4 L-8 19.4 M14.8 -14.8 L-14.8 14.8 M19.4 -8 L-19.4 8'

function Wheel({ cx }: { cx: number }) {
  return (
    <g transform={`translate(${cx} 83)`}>
      <Edge d={SPOKES} tone="ink-soft" width={0.7} opacity="0.45" />
      <Ring cx={0} cy={0} r={21.5} tone="ink-deep" width={3.2} />
      <Ring cx={0} cy={0} r={19} tone="paper-deep" width={1.4} />
      <Disc cx={0} cy={0} rx={2.8} tone="ink" />
    </g>
  )
}

export function SpotNoodles() {
  return (
    <>
      <Contact rx={34} />
      <Face d="M30 30 L50 25 L55 54 L36 57Z" tone="ink-deep" />
      <Edge d="M34 34.5 L47 31.3" tone="ink-soft" width={1.2} opacity="0.5" />
      <Face d="M26 56 C26 80 44 101 58 101 H82 C96 101 114 80 114 56Z" tone="teal" />
      <Face d="M88 56 H114 C114 80 96 101 82 101 H74 C84 92 90 76 88 56Z" tone="teal-deep" />
      <Face d="M56 101 H84 V106 H56Z" tone="teal-deep" />
      <Edge d="M31.5 73 C46 84 94 84 108.5 73" tone="paper" width={1.8} opacity="0.8" />
      <Edge d="M35 79 C50 89 90 89 105 79" tone="paper" width={1} opacity="0.6" />
      <Disc cx={70} cy={56} rx={44} ry={13.5} tone="paper" />
      <Disc cx={70} cy={57} rx={40.5} ry={11.2} tone="brass-deep" />
      <Face d="M33 57 C38 47 54 44 70 45 C86 45 97 49 99 56 C90 66 44 67 33 57Z" tone="brass" />
      <Edge d="M38 57 C46 49 62 48 74 52 M43 61 C52 52 68 52 80 57 M52 63.5 C60 57 74 57 86 60 M50 49 C62 46 76 47 88 52" tone="brass-deep" width={1.3} />
      <Disc cx={56} cy={54} rx={11} ry={6.6} tone="paper-shade" />
      <Disc cx={56} cy={53} rx={11} ry={6.4} tone="paper-bright" />
      <Disc cx={57} cy={53} rx={5} ry={3} tone="brick" />
      <Disc cx={78} cy={60} rx={3.2} ry={1.7} tone="teal" />
      <Disc cx={86} cy={56.5} rx={3.2} ry={1.7} tone="teal" />
      <Disc cx={76} cy={53} rx={2.6} ry={1.4} tone="teal" />
      <Face d="M116 17 L119 19 L80 58 L78 56.4Z" tone="brick-deep" />
      <Face d="M123 25 L125.6 27.6 L84 62 L82.4 60Z" tone="brick" />
    </>
  )
}

export function SpotSuitcase() {
  return (
    <>
      <Contact rx={48} />
      <Edge d="M57 42 V33 H83 V42" tone="ink-deep" width={4.4} />
      <Face d="M27 41h86a5 5 0 0 1 5 5v53a5 5 0 0 1 -5 5h-86a5 5 0 0 1 -5 -5v-53a5 5 0 0 1 5 -5Z" tone="brick" />
      <Face d="M98 41 H113 A5 5 0 0 1 118 46 V99 A5 5 0 0 1 113 104 H98Z" tone="brick-deep" />
      <Edge d="M22 57 H118" tone="brick-deep" width={1.6} />
      <Edge d="M26 60.5 H98" tone="paper" width={0.9} opacity="0.35" />
      <Face d="M22 52 V46 A5 5 0 0 1 27 41 H33Z M22 93 V99 A5 5 0 0 0 27 104 H33Z" tone="ink" />
      <Face d="M118 52 V46 A5 5 0 0 0 113 41 H107Z M118 93 V99 A5 5 0 0 1 113 104 H107Z" tone="ink-deep" />
      <Face d="M41 41 H48 V104 H41Z" tone="ink" />
      <Face d="M92 41 H99 V104 H92Z" tone="ink-deep" />
      <Face d="M39.5 66 H49.5 V74 H39.5Z M90.5 66 H100.5 V74 H90.5Z" tone="brass" />
      <Face d="M42.5 68.5 H46.5 V71.5 H42.5Z M93.5 68.5 H97.5 V71.5 H93.5Z" tone="ink-deep" />
      <Face d="M63 53 H77 V62 H63Z" tone="brass" />
      <Face d="M71 53 H77 V62 H71Z" tone="brass-deep" />
      <Disc cx={70} cy={58} rx={1.3} tone="ink-deep" />
      <Edge d="M62 36 C58 46 60 60 60 72" tone="paper-deep" width={1.2} />
      <g transform="rotate(-7 60 82)">
        <Face d="M54 76 L57 72 H63 L66 76 V93 H54Z" tone="paper" />
        <Disc cx={60} cy={75.6} rx={1.2} tone="ink" />
        <Edge d="M57 81.5 H63 M57 85.5 H61" tone="ink" width={1.2} opacity="0.6" />
      </g>
    </>
  )
}

export function SpotPlane() {
  return (
    <>
      <g transform="translate(5 7) rotate(42 70 60)">
        <Face d="M64 46 L16 76 V84 L64 71Z M76 46 L124 76 V84 L76 71Z M66 90 L47 102 V107.5 L67 103Z M74 90 L93 102 V107.5 L73 103Z M70 8 C75.5 13 77.5 23 77.5 34 V84 L73 110 H67 L62.5 84 V34 C62.5 23 64.5 13 70 8Z" tone="shadow" opacity="0.14" />
      </g>
      <g transform="rotate(42 70 60)">
        <Face d="M64 46 L16 76 V84 L64 71Z M66 90 L47 102 V107.5 L67 103Z" tone="glass" />
        <Face d="M76 46 L124 76 V84 L76 71Z M74 90 L93 102 V107.5 L73 103Z" tone="glass-deep" />
        <Face d="M41 57 h6.5 v10 l-6.5 4Z" tone="ink" />
        <Face d="M92.5 57 h6.5 v14 l-6.5 -4Z" tone="ink-deep" />
        <Face d="M70 8 C75.5 13 77.5 23 77.5 34 V84 L73 110 H67 L62.5 84 V34 C62.5 23 64.5 13 70 8Z" tone="ink-soft" />
        <Face d="M70 8 C75.5 13 77.5 23 77.5 34 V84 L73 110 H70Z" tone="ink" />
        <Face d="M65 22.5 C67 19.5 73 19.5 75 22.5 L74.3 26.5 C71.5 25 68.5 25 65.7 26.5Z" tone="paper-bright" />
        <Face d="M68.8 86 H71.2 L70.8 112 H69.2Z" tone="brass" />
        <Edge d="M20 78.5 L60 57 M120 78.5 L80 57" tone="paper-bright" width={1} opacity="0.6" />
      </g>
    </>
  )
}

export function SpotLaptop() {
  return (
    <>
      <Contact rx={54} cy={104} />
      <Face d="M33.5 24h73a3.5 3.5 0 0 1 3.5 3.5v49a3.5 3.5 0 0 1 -3.5 3.5h-73a3.5 3.5 0 0 1 -3.5 -3.5v-49a3.5 3.5 0 0 1 3.5 -3.5Z" tone="ink-deep" />
      <Face d="M33.5 28 H106.5 V75 H33.5Z" tone="paper" />
      <Face d="M33.5 28 H50 V75 H33.5Z" tone="ink-soft" />
      <Edge d="M37.5 35 H46 M37.5 41 H44 M37.5 47 H45" tone="paper-bright" width={1.6} opacity="0.75" />
      <Edge d="M56 36 H78" tone="ink" width={2.6} />
      <Edge d="M56 42.5 H92" tone="ink" width={1.4} opacity="0.45" />
      <Face d="M56 49 H77 V69 H56Z" tone="glass" />
      <Face d="M56 69 L64 58 L69 63.5 L73 59.5 L77 64 V69Z" tone="teal" />
      <Face d="M81 49 H101 V57 H81Z" tone="brass" />
      <Edge d="M82 62 H100 M82 67 H94" tone="ink" width={1.4} opacity="0.45" />
      <Face d="M30 80 H110 L124 98 H16Z" tone="paper-shade" />
      <Face d="M35.6 83 H104.4 L110.8 91 H29.2Z" tone="ink" />
      <Edge d="M33.4 85.8 H106.6 M31.2 88.4 H108.8" tone="paper-shade" width={0.8} opacity="0.7" />
      <Face d="M58 92.6 H82 L83.4 96.4 H56.6Z" tone="paper-deep" />
      <Face d="M16 98 H124 L121.5 102.6 H18.5Z" tone="paper-deep" />
    </>
  )
}

export function SpotTree() {
  return (
    <>
      <Contact rx={40} />
      <Face d="M40 72 C26 71 21 56 32 49 C28 36 41 26 52 30 C58 14 84 13 90 28 C103 25 113 36 108 48 C119 54 115 70 102 71 C96 79 82 78 77 73 C70 79 59 78 54 73 C49 77 43 76 40 72Z" tone="teal" />
      <Face d="M108 48 C119 54 115 70 102 71 C96 79 82 78 77 73 C70 79 59 78 54 73 C76 73 98 62 98 32 C107 33 111 40 108 48Z" tone="teal-deep" />
      <Edge d="M38 52 C41 48 46 48 49 51 M57 36 C61 32 67 32 70 35 M54 59 C58 55 63 55 66 58 M78 45 C82 41 87 41 90 44" tone="paper" width={1.4} opacity="0.45" />
      <Face d="M63 105.5 C66.4 96 67 84 65.6 76 L55 62 L57.4 60.4 L67.6 69 L69.4 54 H72.4 L73.6 70 L84 59 L86.2 61 L77 76 C75.8 86 77 97 80.6 105.5Z" tone="brick-deep" />
      <Face d="M72.4 54 L73.6 70 L84 59 L86.2 61 L77 76 C75.8 86 77 97 80.6 105.5 H73 C71 92 71 72 71.4 54Z" tone="ink-deep" opacity="0.35" />
    </>
  )
}

export function SpotBicycle() {
  return (
    <>
      <Contact rx={56} cy={107} />
      <Wheel cx={34} />
      <Wheel cx={106} />
      <Edge d="M65 84 L34 83 L57 53" tone="brick-deep" width={2.8} />
      <Edge d="M93 52 C96 62 100 74 106 83" tone="brick-deep" width={3} />
      <Edge d="M56 47 L65 84 L94 55 M58 53.5 L91.5 47" tone="brick" width={4} />
      <Edge d="M90.5 42 L94 56" tone="brick-deep" width={4.6} />
      <Edge d="M54 41 L56.5 49 M89.5 36 L91 43" tone="paper-deep" width={2.8} />
      <Face d="M42 37.5 C48 35.5 58 37.5 65 38.5 C66.5 39.5 65.5 41.5 63.5 41.5 C57 41.5 55 43.5 50 43.5 C45 43.5 40.5 41 42 37.5Z" tone="ink-deep" />
      <Edge d="M88 35.5 L99 34 C106 34 107 44 100 45.5 L96 46" tone="ink-deep" width={3} />
      <Edge d="M65 77.5 L34 80.2 M65 90.5 L34 85.8" tone="ink" width={1.1} opacity="0.8" />
      <Disc cx={65} cy={84} rx={7} tone="brass-deep" />
      <Disc cx={65} cy={84} rx={5} tone="brass" />
      <Disc cx={65} cy={84} rx={2} tone="ink-deep" />
      <Edge d="M65 84 L72 96" tone="ink-deep" width={2.4} />
      <Edge d="M68.5 96.5 H76" tone="ink-deep" width={2.8} />
    </>
  )
}
