import { Contact, Disc, Edge, Face, Ring } from './still-life-parts'

export function SpotTicket() {
  return (
    <>
      <g transform="translate(3 7) rotate(-8 70 62)">
        <Face d="M20 42 H120 V56 A6 6 0 0 0 120 68 V84 H20 V68 A6 6 0 0 0 20 56Z" tone="shadow" opacity="0.14" />
      </g>
      <g transform="rotate(7 70 62) translate(0 -4)">
        <Face d="M20 42 H120 V56 A6 6 0 0 0 120 68 V84 H20 V68 A6 6 0 0 0 20 56Z" tone="brass" />
        <Face d="M20 42 H120 V49 H20Z" tone="brass-deep" />
      </g>
      <g transform="rotate(-8 70 62)">
        <Face d="M20 42 H120 V56 A6 6 0 0 0 120 68 V84 H20 V68 A6 6 0 0 0 20 56Z" tone="paper" />
        <Face d="M92 42 H120 V56 A6 6 0 0 0 120 68 V84 H92Z" tone="teal" />
        <Face d="M20 42 H92 V51 H20Z" tone="ink" />
        <Edge d="M26 46.5 H50" tone="paper" width={1.6} opacity="0.85" />
        <Edge d="M92 45 V82" tone="paper-bright" width={1.4} dash="0.1 4" />
        <Disc cx={33} cy={62} rx={3} tone="brick" />
        <Edge d="M39 62 H69" tone="ink" width={1.4} dash="3 3" />
        <Disc cx={75} cy={62} rx={3} tone="ink" />
        <Edge d="M30 71.5 H48 M62 71.5 H78" tone="ink" width={2.2} />
        <Edge d="M30 77 H42 M62 77 H72" tone="ink" width={1.4} opacity="0.5" />
        <Edge d="M100 51 V75 M106.4 51 V75 M112 55 V71" tone="paper-bright" width={1.5} />
        <Edge d="M103.2 51 V75 M109.4 51 V75" tone="paper-bright" width={0.8} />
      </g>
    </>
  )
}

export function SpotMap() {
  return (
    <>
      <Contact rx={48} cy={103} />
      <Face d="M20 37 L45 29 V91 L20 99Z M70 37 L95 29 V91 L70 99Z" tone="paper" />
      <Face d="M45 29 L70 37 V99 L45 91Z M95 29 L120 37 V99 L95 91Z" tone="paper-shade" />
      <Face d="M20 46 L45 38 V54 L20 60Z" tone="brass" opacity="0.65" />
      <Face d="M70 43 L95 35 V52 L70 58Z" tone="teal" opacity="0.85" />
      <Face d="M95 35 L108 39 V56 L95 52Z" tone="teal-deep" opacity="0.85" />
      <Face d="M20 78 L45 66 L70 76 L95 63 L120 71 V79 L95 71 L70 84 L45 74 L20 86Z" tone="glass" />
      <Face d="M45 66 L70 76 V84 L45 74Z M95 63 L120 71 V79 L95 71Z" tone="glass-deep" />
      <Edge d="M45 30 V91 M70 37.5 V98.5 M95 30 V91" tone="paper-deep" width={1} />
      <Edge d="M29 90 L45 80 L56 64 L70 62 L84 60 L98 52" tone="brick" width={2.2} dash="0.1 4.4" />
      <Disc cx={29} cy={90} rx={3} tone="ink" />
      <Disc cx={100} cy={57} rx={5} ry={1.8} tone="shadow" opacity="0.22" />
      <Face d="M100 57 C92 45 87.5 39 87.5 31 A12.5 12.5 0 0 1 112.5 31 C112.5 39 108 45 100 57Z" tone="brick" />
      <Face d="M100 18.5 A12.5 12.5 0 0 1 112.5 31 C112.5 39 108 45 100 57Z" tone="brick-deep" />
      <Disc cx={100} cy={31} rx={4.8} tone="paper-bright" />
    </>
  )
}

export function SpotCamera() {
  return (
    <>
      <Contact rx={46} />
      <Face d="M34 34 H50 V40 H34Z" tone="paper-deep" />
      <Edge d="M37.5 34 V40 M41.5 34 V40 M45.5 34 V40" tone="ink-deep" width={0.9} opacity="0.4" />
      <Face d="M90 36 H98 V40 H90Z" tone="brass" />
      <Face d="M56 33 H84 L87 40 H53Z" tone="paper-shade" />
      <Face d="M72 33 H84 L87 40 H72Z" tone="paper-deep" />
      <Face d="M26 40 H114 A4 4 0 0 1 118 44 V56 H22 V44 A4 4 0 0 1 26 40Z" tone="paper" />
      <Face d="M100 40 H114 A4 4 0 0 1 118 44 V56 H100Z" tone="paper-shade" />
      <Face d="M22 54 H118 V95 H22Z" tone="ink" />
      <Face d="M100 54 H118 V95 H100Z" tone="ink-deep" />
      <Face d="M22 95 H118 V100 A4 4 0 0 1 114 104 H26 A4 4 0 0 1 22 100Z" tone="paper-shade" />
      <Face d="M100 95 H118 V100 A4 4 0 0 1 114 104 H100Z" tone="paper-deep" />
      <Face d="M61.5 43.5h17a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1 -1.5 1.5h-17a1.5 1.5 0 0 1 -1.5 -1.5v-4a1.5 1.5 0 0 1 1.5 -1.5Z" tone="ink-deep" />
      <Face d="M62.8 45h5.4a0.8 0.8 0 0 1 0.8 0.8v2.4a0.8 0.8 0 0 1 -0.8 0.8h-5.4a0.8 0.8 0 0 1 -0.8 -0.8v-2.4a0.8 0.8 0 0 1 0.8 -0.8Z" tone="glass" />
      <Face d="M101.3 44h8.4a1.3 1.3 0 0 1 1.3 1.3v3.9a1.3 1.3 0 0 1 -1.3 1.3h-8.4a1.3 1.3 0 0 1 -1.3 -1.3v-3.9a1.3 1.3 0 0 1 1.3 -1.3Z" tone="ink-deep" />
      <Face d="M102.3 45.5h3.6a0.7 0.7 0 0 1 0.7 0.7v2.1a0.7 0.7 0 0 1 -0.7 0.7h-3.6a0.7 0.7 0 0 1 -0.7 -0.7v-2.1a0.7 0.7 0 0 1 0.7 -0.7Z" tone="glass" />
      <Disc cx={32} cy={47.5} rx={2.4} tone="brick" />
      <Disc cx={70} cy={76} rx={25} tone="ink-deep" />
      <Disc cx={70} cy={76} rx={22.6} tone="paper-shade" />
      <Face d="M70 53.4a22.6 22.6 0 0 1 0 45.2Z" tone="paper-deep" />
      <Disc cx={70} cy={76} rx={18.4} tone="ink-deep" />
      <Disc cx={70} cy={76} rx={15} tone="ink" />
      <Disc cx={70} cy={76} rx={11} tone="glass-deep" />
      <Disc cx={70} cy={76} rx={6} tone="ink-deep" />
      <Face d="M60 72 A11 11 0 0 1 72 65.2 L71 69 A7.2 7.2 0 0 0 63.6 73.4Z" tone="paper-bright" opacity="0.85" />
    </>
  )
}

export function SpotCompass() {
  return (
    <>
      <Contact rx={28} />
      <Ring cx={70} cy={17} r={6.5} tone="brass-deep" width={3} />
      <Face d="M65 23 H75 V33 H65Z" tone="brass" />
      <Face d="M70 23 H75 V33 H70Z" tone="brass-deep" />
      <Disc cx={70} cy={68} rx={37} tone="brass" />
      <Face d="M70 31a37 37 0 0 1 0 74Z" tone="brass-deep" />
      <Disc cx={70} cy={68} rx={31} tone="ink-deep" />
      <Disc cx={70} cy={68} rx={29} tone="paper-bright" />
      <Face d="M70 39a29 29 0 0 1 0 58Z" tone="paper" />
      <Edge d="M70 42 V48 M70 88 V94 M44 68 H50 M90 68 H96" tone="ink" width={2.2} />
      <Edge d="M51.6 49.6 L54.4 52.4 M88.4 49.6 L85.6 52.4 M51.6 86.4 L54.4 83.6 M88.4 86.4 L85.6 83.6" tone="ink" width={1.3} opacity="0.6" />
      <g transform="rotate(34 70 68)">
        <Face d="M70 45 L64.4 68 H70Z" tone="brick" />
        <Face d="M70 45 L75.6 68 H70Z" tone="brick-deep" />
        <Face d="M70 91 L64.4 68 H70Z" tone="ink-soft" />
        <Face d="M70 91 L75.6 68 H70Z" tone="ink" />
      </g>
      <Disc cx={70} cy={68} rx={3.6} tone="brass-deep" />
      <Disc cx={70} cy={68} rx={2} tone="brass" />
    </>
  )
}

export function SpotBackpack() {
  return (
    <>
      <Contact rx={40} />
      <Edge d="M60 22 V14 H80 V22" tone="brass-deep" width={3.6} />
      <Face d="M102 60 H111 V94 A3 3 0 0 1 108 97 H102Z" tone="teal-deep" />
      <Face d="M103.5 54 H109.5 V60 H103.5Z" tone="paper-deep" />
      <Face d="M36 46 C36 27 50 19 70 19 C90 19 104 27 104 46 V99 A5 5 0 0 1 99 104 H41 A5 5 0 0 1 36 99Z" tone="ink" />
      <Face d="M86 21.4 C97.5 25 104 33 104 46 V99 A5 5 0 0 1 99 104 H86Z" tone="ink-deep" />
      <Edge d="M45 62 V47 C45 34 55 28 70 28 C85 28 95 34 95 47 V62" tone="ink-soft" width={1.6} />
      <Edge d="M95 58 V64" tone="brass" width={2.6} />
      <Face d="M48 66h44a4 4 0 0 1 4 4v24a4 4 0 0 1 -4 4h-44a4 4 0 0 1 -4 -4v-24a4 4 0 0 1 4 -4Z" tone="ink-soft" />
      <Face d="M86 66 H92 A4 4 0 0 1 96 70 V94 A4 4 0 0 1 92 98 H86Z" tone="ink" />
      <Edge d="M48 73 H92" tone="ink-deep" width={1.6} />
      <Edge d="M54 73 V78" tone="brass" width={2.6} />
      <Face d="M61.5 40h17a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1 -1.5 1.5h-17a1.5 1.5 0 0 1 -1.5 -1.5v-10a1.5 1.5 0 0 1 1.5 -1.5Z" tone="brass-deep" />
      <Edge d="M64 45 H76 M64 48.6 H71" tone="paper" width={1.3} opacity="0.85" />
      <Face d="M52 88 H58 V104 H52Z M82 88 H88 V104 H82Z" tone="brass-deep" />
      <Face d="M51 86 H59 V91 H51Z M81 86 H89 V91 H81Z" tone="brass" />
    </>
  )
}

export function SpotGlobe() {
  return (
    <>
      <Contact rx={34} />
      <Face d="M66.5 88 H73.5 V99 H66.5Z" tone="brass-deep" />
      <Face d="M48 97 H92 L97 105.5 H43Z" tone="ink" />
      <Face d="M76 97 H92 L97 105.5 H79Z" tone="ink-deep" />
      <Disc cx={70} cy={52} rx={31} tone="glass" />
      <Face d="M80 22.7 A31 31 0 0 1 64 82.4 C92 78 98 44 80 22.7Z" tone="glass-deep" />
      <Face d="M58 42 C56 36 62 31 69 31 C76 24 90 28 96 37 C98.6 43 97 50 92.6 48 C88 46.4 87 52 83 48.6 C78 45 74 45 70 46 C65 47 60 47 58 42Z" tone="teal" />
      <Face d="M64 50 C70 47.4 79 48 83 52.4 C87 54.4 85 58.6 82 61 C81 69 77 76 73 76 C70 71.6 71 65 68 62 C63 60.6 60 54 64 50Z" tone="teal" />
      <Face d="M43 54 C49 53 53 59 51 66 C49 73 46 73 45 69 C42 64 41 58 43 54Z" tone="teal" />
      <Face d="M88 66 C93 62.6 97 65 95 69 C92 73 87 71.4 88 66Z" tone="teal-deep" />
      <Edge d="M41.5 40 C56 45 84 45 98.5 40 M40.5 62 C56 67 84 67 99.5 62" tone="paper-bright" width={0.9} opacity="0.45" />
      <Edge d="M56 17.6 A36.5 36.5 0 1 0 101 71" tone="brass" width={3.4} />
      <Edge d="M59 22.8 L55.4 15.6 M98.2 68.4 L104.4 73" tone="brass-deep" width={3} />
    </>
  )
}
