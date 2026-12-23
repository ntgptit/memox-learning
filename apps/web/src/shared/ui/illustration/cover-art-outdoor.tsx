import { Contact, Disc, Edge, Face } from './still-life-parts'

export function SpotCactus() {
  return (
    <>
      <Contact rx={30} />
      <Edge d="M62 60 H52 C46 60 43 57 43 51 V42" tone="teal" width={10} />
      <Edge d="M78 51 H90 C96 51 99 48 99 42 V34" tone="teal-deep" width={10} />
      <Face d="M57 74 V32 C57 15 83 15 83 32 V74Z" tone="teal" />
      <Face d="M72 19.4 C78.6 20 83 24.4 83 32 V74 H72Z" tone="teal-deep" />
      <Edge d="M64 28 V70 M70 25 V70 M76.6 28 V70" tone="paper" width={1} opacity="0.4" />
      <Edge d="M60.6 36 h1.6 M66.4 44 h1.6 M60.6 54 h1.6 M73 36 h1.6 M79 46 h1.6 M73 56 h1.6 M66.4 63 h1.6 M42.4 45 h1.6 M98 39 h1.6" tone="paper-bright" width={1.5} opacity="0.8" />
      <Face d="M46 80 H94 L88 105.5 H52Z" tone="brick" />
      <Face d="M78 80 H94 L88 105.5 H76Z" tone="brick-deep" />
      <Face d="M46 80 H94 L93.2 83.4 H46.8Z" tone="brick-deep" opacity="0.7" />
      <Face d="M42 71 H98 V80.6 H42Z" tone="brick" />
      <Face d="M80 71 H98 V80.6 H80Z" tone="brick-deep" />
      <Edge d="M50 91 H90" tone="paper" width={1.6} opacity="0.5" />
    </>
  )
}

export function SpotMountain() {
  return (
    <>
      <Disc cx={104} cy={34} rx={9} tone="brass" />
      <Face d="M96 50 L68 104 H128Z" tone="teal" />
      <Face d="M96 50 L99 70 L94 82 L102 104 H128Z" tone="teal-deep" />
      <Face d="M60 20 L12 104 H72 L58 78 L66 54Z" tone="ink-soft" />
      <Face d="M60 20 L66 54 L58 78 L72 104 H110Z" tone="ink" />
      <Face d="M60 20 L43 49.8 L50 46.6 L54.6 55 L61.6 46 L64.8 47.4Z" tone="paper-bright" />
      <Face d="M60 20 L64.8 47.4 L70 45 L74.6 54 L80.2 54Z" tone="paper-shade" />
      <Edge d="M40 72 L32 86 M48 82 L43 92" tone="ink" width={1.4} opacity="0.6" />
      <Edge d="M78 72 L86 88" tone="ink-deep" width={1.4} opacity="0.6" />
      <Face d="M8 106 C26 93 54 96 74 99 C96 94 120 96 132 106Z" tone="teal-deep" />
      <Face d="M24 100 L29 86 L34 100Z M34 100 L38 89 L42 100Z M102 101 L107 87 L112 101Z" tone="teal" />
    </>
  )
}

export function SpotLeaf() {
  return (
    <>
      <g transform="translate(4 7)">
        <Face d="M32 94 C26 54 62 23 112 20 C116 68 80 102 32 94Z" tone="shadow" opacity="0.13" />
      </g>
      <Edge d="M20 105 L35 91" tone="teal-deep" width={3.6} />
      <Face d="M32 94 C26 54 62 23 112 20 C90 44 60 70 32 94Z" tone="teal" />
      <Face d="M32 94 C60 70 90 44 112 20 C116 68 80 102 32 94Z" tone="teal-deep" />
      <Edge d="M32 94 C60 70 90 44 112 20" tone="paper" width={1.8} opacity="0.85" />
      <Edge d="M46 82 C43 76 41 68 41.6 62 M58 71.6 C54 63 53 54 54 47 M70.6 60.6 C67 52 67 43 69 35.6 M83.6 48 C81.6 41 83 33 86 26.6" tone="paper" width={1.1} opacity="0.5" />
      <Edge d="M46 82 C54 87 62 90 70 90.4 M58 71.6 C67 77 77 79 86 78 M70.6 60.6 C80 65 90 66 99 63 M83.6 48 C92 51 100 50.6 107.6 47" tone="paper" width={1.1} opacity="0.5" />
    </>
  )
}

export function SpotRain() {
  return (
    <>
      <Face d="M58 60 C48 58 48 44 58 42 C60 26 82 20 91 32 C102 24 118 34 114 48 C126 52 124 66 112 66Z" tone="ink-soft" />
      <Face d="M34 80 C16 80 14 58 31 55 C31 38 54 31 63 44 C73 31 97 37 97 55 C113 56 113 80 96 80Z" tone="glass" />
      <Face d="M97 55 C113 56 113 80 96 80 H34 C26.6 80 22 76.6 20 72 C44 78 82 74 90 44.6 C94.6 47 97 50.6 97 55Z" tone="glass-deep" />
      <Edge d="M42 86 L38 97 M58 86 L51 105 M74 86 L70 97 M90 86 L83 105" tone="ink" width={2.4} />
      <Edge d="M34 101 L32.6 105 M66 101.6 L64.8 105 M98 91 L95 99" tone="glass-deep" width={2.4} />
    </>
  )
}

export function SpotUmbrella() {
  return (
    <>
      <Contact rx={16} />
      <g transform="rotate(9 70 60)">
        <Edge d="M70 12 V22" tone="ink-deep" width={3} />
        <Edge d="M70 56 V94" tone="ink-deep" width={2.8} />
        <Edge d="M70 92 C70 105 54 105 54 94" tone="brass-deep" width={4.6} />
        <Face d="M14 64 C16 36 42 20 70 20 C98 20 124 36 126 64 C119 57 105 57 98 64 C91 57 77 57 70 64 C63 57 49 57 42 64 C35 57 21 57 14 64Z" tone="brick" />
        <Face d="M70 20 C98 20 124 36 126 64 C119 57 105 57 98 64 C91 57 77 57 70 64Z" tone="brick-deep" />
        <Face d="M70 20 C56 28 44 44 42 64 C49 57 63 57 70 64Z" tone="paper" opacity="0.14" />
        <Edge d="M70 20 C56 28 44 44 42 64" tone="brick-deep" width={1.2} />
        <Edge d="M70 20 V63 M70 20 C84 28 96 44 98 64" tone="paper" width={1} opacity="0.35" />
        <Edge d="M22 52 C25 44 31 37.5 38 33" tone="paper" width={1.8} opacity="0.5" />
        <Disc cx={14.6} cy={64} rx={1.5} tone="brass" />
        <Disc cx={42} cy={64} rx={1.5} tone="brass" />
        <Disc cx={70} cy={64} rx={1.5} tone="brass" />
        <Disc cx={98} cy={64} rx={1.5} tone="brass" />
        <Disc cx={125.4} cy={64} rx={1.5} tone="brass" />
      </g>
    </>
  )
}

export function SpotBus() {
  return (
    <>
      <Contact rx={58} />
      <Face d="M34 35 H76 L79 41 H31Z" tone="paper-deep" />
      <Face d="M19 40 H113 C118 40 121 43 122 48 L126 76 V96 H14 V45 A5 5 0 0 1 19 40Z" tone="paper" />
      <Face d="M19 40 H113 C116.4 40 118.8 41.4 120.2 44 H14.1 A5 5 0 0 1 19 40Z" tone="paper-shade" />
      <Face d="M14 73 H125.6 L126 76 V96 H14Z" tone="teal" />
      <Face d="M14 89 H126 V96 H14Z" tone="teal-deep" />
      <Edge d="M14 73 H125.4" tone="brass" width={2} />
      <Face d="M20 49 H37 V68 H20Z M40 49 H57 V68 H40Z M60 49 H77 V68 H60Z" tone="glass-deep" />
      <Face d="M20 49 H31 L22 68 H20Z M40 49 H51 L42 68 H40Z M60 49 H71 L62 68 H60Z" tone="glass" />
      <Face d="M91 48 H106 V92 H91Z" tone="ink-deep" />
      <Face d="M93 50 H97.6 V90 H93Z M99.4 50 H104 V90 H99.4Z" tone="glass" />
      <Face d="M109.6 49 H117 C118 49 118.8 49.8 119 51 L121.8 69 H109.6Z" tone="glass-deep" />
      <Face d="M109.6 49 H116 L111 69 H109.6Z" tone="glass" />
      <Face d="M121.6 80 H126 V85 H120.6Z" tone="brass" />
      <Face d="M14 79 H17.4 V86 H14Z" tone="brick" />
      <Face d="M25 96 A13 13 0 0 1 51 96Z M68 96 A12 12 0 0 1 90 96Z" tone="ink-deep" />
      <Disc cx={38} cy={95.5} rx={10} tone="ink" />
      <Disc cx={38} cy={95.5} rx={5.6} tone="paper-shade" />
      <Disc cx={38} cy={95.5} rx={2} tone="ink-deep" />
      <Disc cx={79} cy={95.5} rx={10} tone="ink" />
      <Disc cx={79} cy={95.5} rx={5.6} tone="paper-shade" />
      <Disc cx={79} cy={95.5} rx={2} tone="ink-deep" />
    </>
  )
}
