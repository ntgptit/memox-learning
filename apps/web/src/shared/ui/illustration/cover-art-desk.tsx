import { Contact, Disc, Edge, Face, Ring } from './still-life-parts'

export function SpotHouse() {
  return (
    <>
      <Contact rx={50} />
      <Face d="M88 20 H99 V44 H88Z" tone="brick-deep" />
      <Face d="M86.5 17.5 H100.5 V22 H86.5Z" tone="paper-deep" />
      <Face d="M28 58 L50 34 L72 58 V104 H28Z" tone="paper" />
      <Face d="M72 58 H114 V104 H72Z" tone="paper-shade" />
      <Face d="M28 99 H72 V105 H28Z" tone="paper-deep" />
      <Face d="M72 99 H114 V105 H72Z" tone="stone" />
      <Face d="M50 28 H95 L120 62 H75Z" tone="brick" />
      <Edge d="M57 38.5 H102.5 M64.5 50 H111" tone="brick-deep" width={1.3} opacity="0.75" />
      <Face d="M50 28 L22 61 L26.5 64.5 L50 37 L71 62 H75.5Z" tone="brick-deep" />
      <Face d="M42 76 H58 V104 H42Z" tone="teal-deep" />
      <Face d="M44.5 78.5 H55.5 V104 H44.5Z" tone="teal" />
      <Disc cx={53} cy={92} rx={1.3} tone="brass" />
      <Disc cx={50} cy={56} rx={5.6} tone="paper-deep" />
      <Disc cx={50} cy={56} rx={4} tone="glass-deep" />
      <Face d="M79 71 h12 v16 h-12Z M97 71 h12 v16 h-12Z" tone="paper-bright" />
      <Face d="M80.5 72.5 h9 v13 h-9Z M98.5 72.5 h9 v13 h-9Z" tone="glass" />
      <Face d="M85 72.5 h4.5 v13 h-4.5Z M103 72.5 h4.5 v13 h-4.5Z" tone="glass-deep" />
      <Edge d="M85 72.5 v13 M80.5 79 h9 M103 72.5 v13 M98.5 79 h9" tone="paper-bright" width={1.2} />
      <Face d="M78 87 h14 v2.4 h-14Z M96 87 h14 v2.4 h-14Z" tone="paper-deep" />
    </>
  )
}

export function SpotBook() {
  return (
    <>
      <Contact rx={38} cy={105} />
      <Face d="M34 25 L47 17 V105 L34 100Z" tone="teal-deep" />
      <Face d="M47 17 L106 25 V101 L47 105Z" tone="teal" />
      <Face d="M47 17 L51 17.5 V104.7 L47 105Z" tone="teal-deep" opacity="0.55" />
      <Face d="M34 35 L47 28.5 V32 L34 38Z M34 87.5 L47 91 V94.5 L34 90.6Z" tone="brass" />
      <Edge d="M58 26.5 L99 31.5 V94 L58 96.8Z" tone="brass" width={1.3} />
      <Face d="M64 38 L93 41 V61 L64 60Z" tone="paper-bright" />
      <Edge d="M69 46 L84 47.4" tone="ink" width={2.2} />
      <Edge d="M69 53 L79 53.7" tone="ink" width={1.5} opacity="0.55" />
      <Edge d="M72 80 L85 79.6" tone="brass" width={1.6} />
      <Face d="M88 23 L95 23.9 V52 L91.5 47.6 L88 51.2Z" tone="brick" />
      <Face d="M91.5 23.4 L95 23.9 V52 L91.5 47.6Z" tone="brick-deep" />
    </>
  )
}

export function SpotNotebook() {
  return (
    <>
      <Contact rx={42} />
      <Face d="M42 22h62a4 4 0 0 1 4 4v76a4 4 0 0 1 -4 4h-62a4 4 0 0 1 -4 -4v-76a4 4 0 0 1 4 -4Z" tone="paper-shade" />
      <Edge d="M108 30 V101" tone="paper-deep" width={1.2} />
      <Face d="M38 19h62a4 4 0 0 1 4 4v76a4 4 0 0 1 -4 4h-62a4 4 0 0 1 -4 -4v-76a4 4 0 0 1 4 -4Z" tone="brick" />
      <Face d="M88 19 H100 A4 4 0 0 1 104 23 V99 A4 4 0 0 1 100 103 H88Z" tone="brick-deep" />
      <Face d="M45.5 42h33a1.5 1.5 0 0 1 1.5 1.5v19a1.5 1.5 0 0 1 -1.5 1.5h-33a1.5 1.5 0 0 1 -1.5 -1.5v-19a1.5 1.5 0 0 1 1.5 -1.5Z" tone="paper-bright" />
      <Edge d="M50 50 H72" tone="ink" width={2.2} />
      <Edge d="M50 57 H64" tone="ink" width={1.5} opacity="0.55" />
      <Face d="M91 19 H95 V103 H91Z" tone="ink-deep" />
      <Disc cx={44} cy={26.5} rx={2.2} tone="ink-deep" />
      <Disc cx={54} cy={26.5} rx={2.2} tone="ink-deep" />
      <Disc cx={64} cy={26.5} rx={2.2} tone="ink-deep" />
      <Disc cx={74} cy={26.5} rx={2.2} tone="ink-deep" />
      <Disc cx={84} cy={26.5} rx={2.2} tone="ink-deep" />
      <Edge d="M44 26.5 V14.5 M54 26.5 V14.5 M64 26.5 V14.5 M74 26.5 V14.5 M84 26.5 V14.5" tone="paper-deep" width={2.6} />
      <Edge d="M44.8 26 V15 M54.8 26 V15 M64.8 26 V15 M74.8 26 V15 M84.8 26 V15" tone="ink-soft" width={0.9} opacity="0.7" />
    </>
  )
}

export function SpotPencil() {
  return (
    <>
      <Edge d="M31 100 C46 108 58 95 74 102 C88 108 98 99 114 103" tone="ink" width={2} />
      <g transform="translate(4 6) rotate(-45 70 60)">
        <Face d="M12 60 L32 50 H126 V70 H32Z" tone="shadow" opacity="0.13" />
      </g>
      <g transform="rotate(-45 70 60)">
        <Face d="M12 60 L32 50 V70Z" tone="paper-shade" />
        <Face d="M12 60 L32 60 V70Z" tone="paper-deep" />
        <Face d="M12 60 L19 56.5 V63.5Z" tone="ink-deep" />
        <Face d="M32 50 H106 V56.5 H32 C29.5 55 29.5 51.5 32 50Z" tone="brass" />
        <Face d="M32 56.5 H106 V63.5 H32 C28.6 61.5 28.6 58.5 32 56.5Z" tone="brass" />
        <Face d="M32 63.5 H106 V70 H32 C29.5 68.5 29.5 65 32 63.5Z" tone="brass-deep" />
        <Edge d="M33 56.5 H106" tone="paper-bright" width={1.2} opacity="0.55" />
        <Edge d="M84 60 H98" tone="ink-deep" width={1.6} opacity="0.7" />
        <Face d="M106 49.5 H116 V70.5 H106Z" tone="paper-shade" />
        <Face d="M106 62 H116 V70.5 H106Z" tone="paper-deep" />
        <Edge d="M109.4 49.5 V70.5 M112.8 49.5 V70.5" tone="ink-deep" width={0.9} opacity="0.45" />
        <Face d="M116 50.5 H123 A4 4 0 0 1 127 54.5 V65.5 A4 4 0 0 1 123 69.5 H116Z" tone="brick" />
        <Face d="M116 62 H127 V65.5 A4 4 0 0 1 123 69.5 H116Z" tone="brick-deep" />
      </g>
    </>
  )
}

export function SpotLamp() {
  return (
    <>
      <Contact rx={50} />
      <Face d="M66 60 H110 L124 105 H52Z" tone="brass" opacity="0.2" />
      <Face d="M76 99 H114 V105.5 H76Z" tone="brick" />
      <Face d="M79 100.6 H114 V103.8 H79Z" tone="paper" />
      <Face d="M80 93 H110 V99 H80Z" tone="teal" />
      <Face d="M80 94.6 H107 V97.6 H80Z" tone="paper" />
      <Face d="M24 101 A3 3 0 0 1 27 98 H61 A3 3 0 0 1 64 101 V105.5 H24Z" tone="ink" />
      <Face d="M50 98 H61 A3 3 0 0 1 64 101 V105.5 H50Z" tone="ink-deep" />
      <Edge d="M44 97 L34 60 M48.4 97 L38.4 60" tone="ink" width={2.2} />
      <Edge d="M35 57 L80 28 M37.6 61 L83 32" tone="ink" width={2.2} />
      <Disc cx={36.4} cy={59.4} rx={5.4} tone="brass-deep" />
      <Disc cx={36.4} cy={59.4} rx={3} tone="brass" />
      <Face d="M80 21 H96 V31 H80Z" tone="brass-deep" />
      <Face d="M80 30 H96 L114 60 H62Z" tone="teal" />
      <Face d="M88 30 H96 L114 60 H88Z" tone="teal-deep" />
      <Disc cx={88} cy={60} rx={26} ry={4.4} tone="brass-deep" />
      <Disc cx={88} cy={60.4} rx={22.6} ry={3.2} tone="paper-bright" />
    </>
  )
}

export function SpotClock() {
  return (
    <>
      <Contact rx={34} />
      <Edge d="M47 96 L40 105 M93 96 L100 105" tone="brass-deep" width={4.4} />
      <Face d="M63 20 H77 V29 H63Z" tone="brass" />
      <Face d="M70 20 H77 V29 H70Z" tone="brass-deep" />
      <Disc cx={70} cy={65} rx={38} tone="ink" />
      <Face d="M70 27a38 38 0 0 1 0 76Z" tone="ink-deep" />
      <Disc cx={70} cy={65} rx={32.4} tone="brass-deep" />
      <Disc cx={70} cy={65} rx={31} tone="paper-bright" />
      <Face d="M70 34a31 31 0 0 1 0 62Z" tone="paper" />
      <Edge d="M70 38 V44 M70 86 V92 M43 65 H49 M91 65 H97" tone="ink" width={2.6} />
      <Edge d="M56.5 41.6 L58.2 44.6 M83.5 41.6 L81.8 44.6 M46.6 51.5 L49.6 53.2 M93.4 51.5 L90.4 53.2 M46.6 78.5 L49.6 76.8 M93.4 78.5 L90.4 76.8 M56.5 88.4 L58.2 85.4 M83.5 88.4 L81.8 85.4" tone="ink" width={1.3} opacity="0.6" />
      <Edge d="M70 65 L57 55" tone="ink-deep" width={3.6} />
      <Edge d="M70 65 L84.5 48" tone="ink-deep" width={2.6} />
      <Edge d="M66.4 58 L79 82.6" tone="brick" width={1.3} />
      <Disc cx={70} cy={65} rx={3} tone="brick" />
    </>
  )
}

export function SpotKey() {
  return (
    <>
      <g transform="translate(4 6) rotate(-38 70 60)" opacity="0.14">
        <Face d="M58 56 H118 V64 H58Z M99 63 H116 V80 H110 V73 H105 V80 H99Z" tone="shadow" />
        <Ring cx={36} cy={60} r={16} tone="shadow" width={7} />
      </g>
      <g transform="rotate(-38 70 60)">
        <Face d="M99 62 H116 V80 H110 V73 H105 V80 H99Z" tone="brass-deep" />
        <Face d="M56 56 H117 A4 4 0 0 1 117 64 H56Z" tone="brass" />
        <Face d="M56 60.4 H120.8 A4 4 0 0 1 117 64 H56Z" tone="brass-deep" />
        <Ring cx={36} cy={60} r={16} tone="brass" width={7} />
        <Edge d="M50.6 66.6 A16 16 0 0 1 21.4 66.6" tone="brass-deep" width={7} />
        <Edge d="M24 51 A15 15 0 0 1 40 45.6" tone="paper-bright" width={1.6} opacity="0.6" />
        <Face d="M53 53 H59 V67 H53Z M63 54.4 H66 V65.6 H63Z" tone="brass-deep" />
        <Face d="M53 53 H59 V60 H53Z M63 54.4 H66 V60 H63Z" tone="brass" />
      </g>
      <Edge d="M52 82 C58 92 64 86 72 90" tone="brick" width={1.8} />
      <Face d="M68 90 L76 81 H112 V100 H76Z" tone="paper" />
      <Face d="M68 90 L76 100 H112 V94 H71.6Z" tone="paper-shade" />
      <Disc cx={75} cy={90.4} rx={2} tone="ink" />
      <Edge d="M83 87 H104" tone="ink" width={2} />
      <Edge d="M83 92 H96" tone="ink" width={1.4} opacity="0.5" />
    </>
  )
}
